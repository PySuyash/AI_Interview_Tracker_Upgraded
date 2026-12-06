import express from 'express';
import multer from 'multer';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { getDb, persist, newId, addNotification } from '../database/store.js';
import { extractPdfResumeText } from '../utils/pdfExtractor.js';
import { analyzeResume } from '../services/gemini/resumeAnalyzer.js';
import {
  uploadResumeToSupabaseStorage,
  deleteResumeFromSupabaseStorage,
} from '../config/supabase.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (_req, file, cb) => {
    const isPdfMime = file.mimetype === 'application/pdf';
    const isPdfName = file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdfMime && !isPdfName) {
      const err = new Error('Only PDF files (.pdf) up to 5 MB are accepted.');
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

router.use(requireAuth);

router.get('/', (req, res) => {
  const db = getDb();
  const list = db.resumes
    .filter((r) => r.user_id === req.user.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  res.json({ resumes: list });
});

router.get('/:id', (req, res) => {
  const db = getDb();
  const resume = db.resumes.find((r) => r.id === req.params.id && r.user_id === req.user.id);
  if (!resume) {
    return res.status(404).json({ error: 'Resume not found.' });
  }
  return res.json({ resume });
});

router.post('/upload', upload.single('resume'), async (req, res, next) => {
  try {
    const db = getDb();
    let fileName = 'Pasted_Resume.pdf';
    let fileSize = 0;
    let extractedText = '';
    let extractionStatus = 'extracted';
    let extractionMessage = 'Resume uploaded successfully.';

    if (req.file) {
      fileName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      fileSize = req.file.size;
      const extraction = await extractPdfResumeText(req.file.buffer);
      extractedText = extraction.text;
      extractionStatus = extraction.status;
      extractionMessage = extraction.message;
    } else if (req.body?.resumeText && String(req.body.resumeText).trim().length >= 30) {
      const parsed = z.object({
        fileName: z.string().max(120).optional(),
        resumeText: z.string().min(30).max(20000),
      }).parse(req.body);
      fileName = (parsed.fileName || 'Resume_Text_Submission.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
      extractedText = parsed.resumeText.trim();
      fileSize = Buffer.byteLength(extractedText, 'utf8');
    } else {
      return res.status(400).json({
        error: 'Please upload a PDF file (max 5 MB) or submit at least 30 characters of resume text.',
      });
    }

    let storagePath = `local/${req.user.id}/${Date.now()}_${fileName}`;
    let storageProvider = 'local';
    if (req.file && !req.isDemoUser) {
      const uploaded = await uploadResumeToSupabaseStorage({
        userId: req.user.id,
        fileName,
        buffer: req.file.buffer,
      });
      if (uploaded) {
        storagePath = uploaded.storagePath;
        storageProvider = 'supabase';
      }
    }

    const resumeRecord = {
      id: newId(),
      user_id: req.user.id,
      file_name: fileName,
      file_size_bytes: fileSize,
      storage_path: storagePath,
      storage_provider: storageProvider,
      extraction_status: extractionStatus,
      extracted_text: extractedText,
      created_at: new Date().toISOString(),
      analysis: null,
    };

    db.resumes.unshift(resumeRecord);
    persist();

    return res.status(201).json({
      resume: resumeRecord,
      message: extractionMessage,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/analyze', async (req, res, next) => {
  try {
    const db = getDb();
    const resume = db.resumes.find((r) => r.id === req.params.id && r.user_id === req.user.id);
    if (!resume) {
      return res.status(404).json({ error: 'Resume not found.' });
    }

    const textToAnalyze =
      (req.body?.overrideText && String(req.body.overrideText).trim()) || resume.extracted_text;

    if (!textToAnalyze || textToAnalyze.length < 30) {
      return res.status(422).json({
        error:
          'Unable to analyze because no selectable text was found (scanned PDF / OCR unavailable). Paste your resume text to continue.',
      });
    }

    if (req.body?.overrideText) {
      resume.extracted_text = textToAnalyze.slice(0, 20000);
      resume.extraction_status = 'extracted';
    }

    const targetRole = req.body?.targetRole || req.user.target_job_role || 'Software Engineer';
    const jobDescription = typeof req.body?.jobDescription === 'string' ? req.body.jobDescription.trim() : '';
    const analysis = await analyzeResume({
      resumeText: resume.extracted_text,
      targetRole,
      jobDescription,
      demoMode: req.useDemoAi,
    });

    resume.analysis = {
      id: newId(),
      ...analysis,
      analyzed_at: new Date().toISOString(),
    };

    addNotification(
      req.user.id,
      'Resume Analysis Complete',
      `Extracted ${(analysis.technical_skills || []).length} skills and ${(analysis.suggested_questions || []).length} tailored interview questions from ${resume.file_name}.`,
      'resume'
    );
    persist();

    return res.json({ resume });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res) => {
  const db = getDb();
  const idx = db.resumes.findIndex((r) => r.id === req.params.id && r.user_id === req.user.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Resume not found.' });
  }
  const [removed] = db.resumes.splice(idx, 1);
  if (removed?.storage_path) {
    await deleteResumeFromSupabaseStorage(removed.storage_path);
  }
  persist();
  return res.json({ message: 'Resume and associated analysis deleted permanently.' });
});

export default router;
