import express from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { getDb } from '../database/store.js';
import { generateInterviewQuestions } from '../services/gemini/questionGenerator.js';
import { evaluateAnswer, evaluateCodingSubmission } from '../services/gemini/answerEvaluator.js';
import { generateFollowUp } from '../services/gemini/followUpGenerator.js';
import { generateStudyPlan } from '../services/gemini/studyPlanGenerator.js';
import { analyzeWeaknesses } from '../services/gemini/weaknessDetector.js';
import { generatePersonalizedRecommendations } from '../services/gemini/recommendationsGenerator.js';

const router = express.Router();
router.use(requireAuth);

router.post('/generate-questions', async (req, res, next) => {
  try {
    const body = z
      .object({
        jobRole: z.string().min(2).max(100),
        interviewType: z.string().default('Technical Interview'),
        companyName: z.string().optional().default(''),
        difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Intermediate'),
        questionCount: z.number().int().min(1).max(20).default(5),
      })
      .parse(req.body);

    const result = await generateInterviewQuestions({
      ...body,
      demoMode: req.useDemoAi,
    });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/evaluate-answer', async (req, res, next) => {
  try {
    const body = z
      .object({
        question: z.object({
          question_text: z.string().min(5),
          topic: z.string().optional().default('General'),
          expected_points: z.array(z.string()).optional().default([]),
        }),
        answer: z.string().min(1).max(10000),
        jobRole: z.string().optional().default('Software Engineer'),
        difficulty: z.string().optional().default('Intermediate'),
      })
      .parse(req.body);

    const evaluation = await evaluateAnswer({
      ...body,
      demoMode: req.useDemoAi,
    });
    return res.json({ evaluation });
  } catch (err) {
    return next(err);
  }
});

router.post('/follow-up', async (req, res, next) => {
  try {
    const body = z
      .object({
        question: z.object({ question_text: z.string(), topic: z.string().optional() }),
        answer: z.string().min(1),
        evaluation: z.any().optional(),
      })
      .parse(req.body);

    const followUp = await generateFollowUp({ ...body, demoMode: req.useDemoAi });
    return res.json({ followUp });
  } catch (err) {
    return next(err);
  }
});

router.post('/study-plan', async (req, res, next) => {
  try {
    const body = z
      .object({
        targetRole: z.string().optional(),
        dailyMinutes: z.number().int().min(15).max(360).optional(),
        interviewDate: z.string().optional(),
      })
      .parse(req.body || {});

    const db = getDb();
    const weakTopics = db.skill_progress
      .filter((s) => s.user_id === req.user.id && (s.status === 'Needs Attention' || s.latest_score < 70))
      .map((s) => s.topic);

    const plan = await generateStudyPlan({
      targetRole: body.targetRole || req.user.target_job_role || 'Full Stack Developer',
      dailyMinutes: body.dailyMinutes || req.user.daily_prep_minutes || 45,
      interviewDate: body.interviewDate || '',
      weakTopics,
      skills: req.user.technical_skills || [],
      demoMode: req.useDemoAi,
    });
    return res.json({ plan });
  } catch (err) {
    return next(err);
  }
});

router.post('/analyze-weakness', async (req, res, next) => {
  try {
    const db = getDb();
    const userSkills = db.skill_progress.filter((s) => s.user_id === req.user.id);
    const analysis = await analyzeWeaknesses({
      skillProgress: userSkills,
      targetRole: req.user.target_job_role || 'Full Stack Developer',
      demoMode: req.useDemoAi,
    });
    return res.json({ analysis, skills: userSkills });
  } catch (err) {
    return next(err);
  }
});

router.get('/recommendations', async (req, res, next) => {
  try {
    const db = getDb();
    const interviews = db.interviews.filter((i) => i.user_id === req.user.id);
    const skillProgress = db.skill_progress.filter((s) => s.user_id === req.user.id);
    const recommendations = await generatePersonalizedRecommendations({
      user: req.user,
      interviews,
      skillProgress,
      demoMode: req.useDemoAi,
    });
    return res.json({ recommendations });
  } catch (err) {
    return next(err);
  }
});

router.post('/evaluate-code', async (req, res, next) => {
  try {
    const body = z
      .object({
        question: z.object({
          question_text: z.string().min(5),
          topic: z.string().optional().default('Coding'),
          expected_points: z.array(z.string()).optional().default([]),
        }),
        code: z.string().min(1).max(12000),
        language: z.string().optional().default('javascript'),
        testResults: z.array(z.any()).optional().default([]),
        jobRole: z.string().optional().default('Software Engineer'),
        difficulty: z.string().optional().default('Intermediate'),
      })
      .parse(req.body);

    const evaluation = await evaluateCodingSubmission({
      ...body,
      demoMode: req.useDemoAi,
    });
    return res.json({ evaluation });
  } catch (err) {
    return next(err);
  }
});

export default router;
