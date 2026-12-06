import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, FileText, Trash2, RefreshCw, Mic, AlertCircle, CheckCircle2, Briefcase } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Button,
  Surface,
  PageHeader,
  LoadingSkeleton,
  EmptyState,
  ConfirmDialog,
  ScoreBar,
} from '../../components/ui/UiKit.jsx';

export default function ResumeAnalyzerPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [resumes, setResumes] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [analyzingId, setAnalyzingId] = useState(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [pastedFileName, setPastedFileName] = useState('My_Resume.pdf');
  const [jobDescription, setJobDescription] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [ocrOverrideText, setOcrOverrideText] = useState('');

  const loadResumes = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/resumes');
      setResumes(res.resumes || []);
      if (res.resumes?.length && !selectedId) {
        setSelectedId(res.resumes[0].id);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load resumes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResumes();
  }, []);

  const selectedResume = resumes.find((r) => r.id === selectedId) || resumes[0] || null;

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      toast.error('Only PDF files (.pdf) are supported.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File exceeds the 5 MB size limit.');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('resume', file);
      const res = await apiRequest('/api/resumes/upload', {
        method: 'POST',
        body: formData,
        isFormData: true,
      });
      setResumes((prev) => [res.resume, ...prev]);
      setSelectedId(res.resume.id);
      toast.success(res.message || 'Resume uploaded.');

      if (res.resume.extraction_status === 'extracted') {
        await handleAnalyze(res.resume.id);
      }
    } catch (err) {
      toast.error(err.message || 'Resume upload failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePasteSubmit = async (e) => {
    e.preventDefault();
    if (pastedText.trim().length < 40) {
      toast.error('Please paste at least 40 characters of resume text.');
      return;
    }
    setUploading(true);
    try {
      const res = await apiRequest('/api/resumes/upload', {
        method: 'POST',
        body: { fileName: pastedFileName.trim() || 'Pasted_Resume.pdf', resumeText: pastedText.trim() },
      });
      setResumes((prev) => [res.resume, ...prev]);
      setSelectedId(res.resume.id);
      setPastedText('');
      setPasteMode(false);
      toast.success('Resume text saved. Running AI analysis...');
      await handleAnalyze(res.resume.id);
    } catch (err) {
      toast.error(err.message || 'Could not save resume text.');
    } finally {
      setUploading(false);
    }
  };

  const handleAnalyze = async (id, overrideText = '') => {
    setAnalyzingId(id);
    try {
      const res = await apiRequest(`/api/resumes/${id}/analyze`, {
        method: 'POST',
        body: {
          targetRole: user?.target_job_role || 'Full Stack Developer',
          jobDescription: jobDescription.trim() || undefined,
          overrideText: overrideText || undefined,
        },
      });
      setResumes((prev) => prev.map((r) => (r.id === id ? res.resume : r)));
      setOcrOverrideText('');
      toast.success('Resume analysis report generated.');
    } catch (err) {
      toast.error(err.message || 'Resume analysis failed.');
    } finally {
      setAnalyzingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/resumes/${deleteTarget.id}`, { method: 'DELETE' });
      const nextList = resumes.filter((r) => r.id !== deleteTarget.id);
      setResumes(nextList);
      if (selectedId === deleteTarget.id) {
        setSelectedId(nextList[0]?.id || null);
      }
      toast.success('Resume and analysis deleted permanently.');
    } catch (err) {
      toast.error(err.message || 'Delete failed.');
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resume Analyzer & Job Description Matcher"
        subtitle="Upload PDF resumes to extract skills, compare against a target job description, and generate interview questions grounded strictly in your real experience."
        actions={
          <>
            <Button variant="secondary" onClick={() => setPasteMode((v) => !v)}>
              {pasteMode ? 'Cancel Paste' : 'Paste Resume Text'}
            </Button>
            <Button onClick={() => fileInputRef.current?.click()} disabled={uploading}>
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Upload PDF Resume'}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload PDF resume file"
            />
          </>
        }
      />

      {pasteMode && (
        <Surface className="p-6">
          <h2 className="text-base font-semibold text-slate-900">Paste Resume Text (Optional Fallback)</h2>
          <p className="text-xs text-slate-600 mt-1">
            Useful if your resume is a scanned PDF without selectable text or if you want to quickly test a draft.
          </p>
          <form onSubmit={handlePasteSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="paste-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Resume Label
              </label>
              <input
                id="paste-name"
                type="text"
                value={pastedFileName}
                onChange={(e) => setPastedFileName(e.target.value)}
                className="w-full max-w-sm px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="paste-text" className="block text-xs font-semibold text-slate-700 mb-1">
                Resume Content
              </label>
              <textarea
                id="paste-text"
                rows={6}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste your skills, education, internships, and project bullet points here..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex items-center gap-2.5">
              <Button type="submit" disabled={uploading}>
                {uploading ? 'Saving & Analyzing...' : 'Save & Analyze Resume'}
              </Button>
              <Button variant="secondary" onClick={() => setPasteMode(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Surface>
      )}

      {loading ? (
        <Surface className="p-6"><LoadingSkeleton rows={6} /></Surface>
      ) : resumes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No resumes uploaded yet"
          description="Upload a PDF resume (up to 5 MB) to extract skills, compare against a job description, and generate resume-grounded mock interviews."
          action={
            <div className="flex items-center gap-2.5">
              <Button onClick={() => fileInputRef.current?.click()}>Upload PDF Resume</Button>
              <Button variant="secondary" onClick={() => setPasteMode(true)}>Paste Text</Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Uploaded Resume List */}
          <Surface className="lg:col-span-4 p-4">
            <h2 className="text-sm font-semibold text-slate-900 px-2 pb-3 border-b border-slate-200">
              Uploaded Resumes ({resumes.length})
            </h2>
            <div className="mt-2 divide-y divide-slate-100">
              {resumes.map((r) => {
                const isSelected = selectedResume?.id === r.id;
                return (
                  <div
                    key={r.id}
                    className={`p-3 rounded-lg transition-colors flex items-start justify-between gap-2 ${
                      isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(r.id)}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="text-sm font-semibold text-slate-900 truncate">{r.file_name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {Math.max(1, Math.round((r.file_size_bytes || 0) / 1024))} KB · {(r.created_at || '').slice(0, 10)}
                      </div>
                      <div className="mt-1 text-[11px] font-medium text-indigo-700">
                        {r.analysis ? `Analyzed (${r.analysis.analysis_source === 'demo' ? 'Demo' : 'Gemini AI'})` : r.extraction_status === 'ocr_unavailable' ? 'Scanned PDF · Needs Text' : 'Ready to Analyze'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(r)}
                      aria-label={`Delete ${r.file_name}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </Surface>

          {/* Analysis Report Detail */}
          <div className="lg:col-span-8 space-y-6">
            {selectedResume && (
              <Surface className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{selectedResume.file_name}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Uploaded {(selectedResume.created_at || '').slice(0, 10)} · Target Role: {user?.target_job_role || 'Full Stack Developer'} · Storage: {selectedResume.storage_provider === 'supabase' ? 'Supabase Storage' : 'Local Dev Storage'}
                      {selectedResume.analysis && ` · Source: ${selectedResume.analysis.analysis_source === 'demo' ? 'Demo Parser' : 'Google Gemini AI'}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleAnalyze(selectedResume.id)}
                      disabled={analyzingId === selectedResume.id}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${analyzingId === selectedResume.id ? 'animate-spin' : ''}`} />
                      {analyzingId === selectedResume.id ? 'Analyzing...' : 'Analyze / Match JD'}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => navigate(`/interview?type=Resume-Based+Interview&resumeId=${selectedResume.id}`)}
                    >
                      <Mic className="w-3.5 h-3.5" />
                      Start Resume Interview
                    </Button>
                  </div>
                </div>

                {/* Optional Job Description Comparison Input */}
                <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <label htmlFor="resume-jd-input" className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-indigo-600" />
                    Compare Against a Target Job Description (optional)
                  </label>
                  <textarea
                    id="resume-jd-input"
                    rows={3}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Paste a job description here, then click 'Analyze / Match JD' to inspect alignment score, matched requirements, and missing skills..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {selectedResume.extraction_status === 'ocr_unavailable' && !selectedResume.analysis && (
                  <div className="mt-5 p-4 rounded-lg bg-amber-50 border border-amber-200 space-y-3">
                    <div className="flex items-start gap-2.5 text-sm text-amber-900">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        This PDF appears to be scanned/image-only and OCR is currently unavailable. Paste your resume text below to analyze it immediately.
                      </span>
                    </div>
                    <textarea
                      rows={5}
                      value={ocrOverrideText}
                      onChange={(e) => setOcrOverrideText(e.target.value)}
                      placeholder="Paste extracted resume text here..."
                      className="w-full px-3 py-2 text-sm bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <Button
                      size="sm"
                      onClick={() => handleAnalyze(selectedResume.id, ocrOverrideText)}
                      disabled={analyzingId === selectedResume.id || ocrOverrideText.trim().length < 30}
                    >
                      Analyze Pasted Text
                    </Button>
                  </div>
                )}

                {selectedResume.analysis ? (
                  <div className="mt-6 space-y-6">
                    {/* Job Description Match Section (when analyzed with a JD) */}
                    {selectedResume.analysis.jd_alignment_score !== null &&
                      selectedResume.analysis.jd_alignment_score !== undefined && (
                        <div className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-3">
                          <ScoreBar
                            label="Job Description Alignment Score"
                            score={selectedResume.analysis.jd_alignment_score}
                          />
                          {selectedResume.analysis.jd_match_summary && (
                            <p className="text-xs text-slate-700 leading-relaxed">
                              {selectedResume.analysis.jd_match_summary}
                            </p>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                            <div>
                              <div className="font-semibold text-emerald-800">Matching JD Skills</div>
                              <p className="mt-1 text-slate-700">
                                {(selectedResume.analysis.jd_matching_skills || []).join(' · ') || 'None detected'}
                              </p>
                            </div>
                            <div>
                              <div className="font-semibold text-amber-800">Missing JD Requirements</div>
                              <p className="mt-1 text-slate-700">
                                {(selectedResume.analysis.jd_missing_skills || []).join(' · ') || 'Strong coverage'}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Resume Overview</h3>
                      <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                        {selectedResume.analysis.overview}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
                      <div>
                        <div className="text-xs font-semibold text-slate-500">Extracted Technical Skills</div>
                        <p className="mt-1.5 text-sm text-slate-800 leading-relaxed">
                          {(selectedResume.analysis.technical_skills || []).join(' · ') || 'None detected'}
                        </p>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-500">Languages</div>
                        <p className="mt-1.5 text-sm text-slate-800 leading-relaxed">
                          {(selectedResume.analysis.languages || []).join(' · ') || 'None detected'}
                        </p>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-500">Frameworks & Tools</div>
                        <p className="mt-1.5 text-sm text-slate-800 leading-relaxed">
                          {(selectedResume.analysis.frameworks || []).join(' · ') || 'None detected'}
                        </p>
                      </div>
                    </div>

                    {/* Projects & Experience */}
                    {selectedResume.analysis.projects?.length > 0 && (
                      <div className="pt-4 border-t border-slate-100">
                        <h3 className="text-sm font-semibold text-slate-900">Project Analysis</h3>
                        <div className="mt-3 divide-y divide-slate-100">
                          {selectedResume.analysis.projects.map((p, idx) => (
                            <div key={idx} className="py-3 first:pt-0">
                              <div className="text-sm font-semibold text-slate-900">{p.name}</div>
                              <p className="text-xs text-slate-600 mt-0.5">{p.summary}</p>
                              <p className="text-xs text-indigo-700 mt-1">Interview prep focus: {p.reviewNotes}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Strengths & Gaps */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
                      <div>
                        <h3 className="text-sm font-semibold text-emerald-800">Key Strengths</h3>
                        <ul className="mt-2 space-y-2 text-xs text-slate-700">
                          {(selectedResume.analysis.strengths || []).map((s, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-amber-800">Missing or Underrepresented Skills</h3>
                        <ul className="mt-2 space-y-2 text-xs text-slate-700">
                          {(selectedResume.analysis.missing_skills || []).map((m, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <span>{m}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Improvement Suggestions & Recommended Topics */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">Improvement Suggestions</h3>
                        <ul className="mt-2 space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                          {(selectedResume.analysis.improvement_suggestions || []).map((imp, i) => (
                            <li key={i}>{imp}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">Recommended Technical Topics</h3>
                        <ul className="mt-2 space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                          {(selectedResume.analysis.recommended_topics || []).map((topic, i) => (
                            <li key={i}>{topic}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Suggested Resume-Grounded Interview Questions */}
                    <div className="pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">
                          Suggested Resume-Based Interview Questions
                        </h3>
                        <span className="text-xs text-slate-500">Grounded in uploaded resume text</span>
                      </div>
                      <ol className="mt-3 space-y-2.5 text-sm text-slate-800 list-decimal pl-5">
                        {(selectedResume.analysis.suggested_questions || []).map((q, i) => (
                          <li key={i} className="leading-relaxed">{q}</li>
                        ))}
                      </ol>
                    </div>
                  </div>
                ) : (
                  selectedResume.extraction_status === 'extracted' && (
                    <div className="mt-6 text-center py-8">
                      <p className="text-sm text-slate-600">Text extracted successfully. Generate your full AI analysis report now.</p>
                      <Button className="mt-4" onClick={() => handleAnalyze(selectedResume.id)} disabled={analyzingId === selectedResume.id}>
                        {analyzingId === selectedResume.id ? 'Analyzing...' : 'Run AI Resume Analysis'}
                      </Button>
                    </div>
                  )
                )}
              </Surface>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Resume?"
        message={`Delete "${deleteTarget?.file_name}" and all extracted analysis data permanently? This cannot be undone.`}
        confirmLabel="Delete Resume"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
