import express from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { getDb, persist, newId, addNotification } from '../database/store.js';
import {
  generateInterviewQuestions,
  generateNextAdaptiveQuestion,
} from '../services/gemini/questionGenerator.js';
import {
  evaluateAnswer,
  evaluateCodingSubmission,
  AI_SCORE_DISCLAIMER,
} from '../services/gemini/answerEvaluator.js';
import { generateFollowUp } from '../services/gemini/followUpGenerator.js';
import { generateInterviewReport } from '../services/gemini/interviewReportGenerator.js';
import { classifySkillStatus, analyzeSpeechTranscript, clampScore } from '../utils/scoring.js';

const router = express.Router();
router.use(requireAuth);

const createInterviewSchema = z.object({
  job_role: z.string().min(2).max(100),
  experience_level: z.string().max(60).optional(),
  technical_skills: z.array(z.string().max(60)).max(30).optional(),
  job_description: z.string().max(5000).optional().default(''),
  interview_type: z.enum([
    'Technical Interview',
    'HR Interview',
    'Behavioral Interview',
    'Coding Interview',
    'Resume-Based Interview',
    'Company-Specific Practice',
  ]),
  company_name: z.string().max(80).optional().default(''),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  mode: z.enum(['learning', 'mock']).default('learning'),
  answer_mode: z.enum(['text', 'voice']).default('text'),
  adaptive_mode: z.boolean().optional().default(true),
  question_count: z.number().int().min(3).max(20).default(5),
  duration_minutes: z.number().int().min(10).max(90).default(30),
  resume_id: z.string().optional().nullable(),
});

function updateSkillProgressFromEval(userId, topic, evaluation) {
  const db = getDb();
  const normalizedTopic = String(topic || 'General').trim();
  let record = db.skill_progress.find(
    (s) => s.user_id === userId && s.topic.toLowerCase() === normalizedTopic.toLowerCase()
  );

  const today = new Date().toISOString().slice(0, 10);
  const newScore = clampScore(evaluation.total_score);
  const mistake =
    evaluation.incorrect_statements?.[0] ||
    evaluation.missing_concepts?.[0] ||
    evaluation.what_was_missing?.[0] ||
    null;
  const exercise = evaluation.suggested_improvements?.[0] || null;

  if (!record) {
    record = {
      id: newId(),
      user_id: userId,
      topic: normalizedTopic,
      attempts: 1,
      previous_score: null,
      latest_score: newScore,
      average_score: newScore,
      status: classifySkillStatus({ attempts: 1, previousScore: null, latestScore: newScore, averageScore: newScore }),
      recurring_mistakes: mistake ? [mistake] : [],
      recommended_exercises: exercise ? [exercise] : [],
      history: [{ date: today, score: newScore }],
      last_practiced_at: new Date().toISOString(),
    };
    db.skill_progress.push(record);
  } else {
    const prevScore = record.latest_score;
    const nextAttempts = (record.attempts || 0) + 1;
    const nextHistory = [...(record.history || []), { date: today, score: newScore }].slice(-12);
    const avg = Math.round(nextHistory.reduce((acc, h) => acc + clampScore(h.score), 0) / nextHistory.length);

    record.previous_score = prevScore;
    record.latest_score = newScore;
    record.attempts = nextAttempts;
    record.average_score = avg;
    record.history = nextHistory;
    record.last_practiced_at = new Date().toISOString();
    record.status = classifySkillStatus({
      attempts: nextAttempts,
      previousScore: prevScore,
      latestScore: newScore,
      averageScore: avg,
    });

    if (mistake && !record.recurring_mistakes.includes(mistake)) {
      record.recurring_mistakes = [mistake, ...record.recurring_mistakes].slice(0, 4);
    }
    if (exercise && !record.recommended_exercises.includes(exercise)) {
      record.recommended_exercises = [exercise, ...record.recommended_exercises].slice(0, 4);
    }
  }
}

router.get('/', (req, res) => {
  const db = getDb();
  const list = db.interviews
    .filter((i) => i.user_id === req.user.id)
    .sort((a, b) => new Date(b.started_at) - new Date(a.started_at));
  res.json({ interviews: list });
});

router.get('/:id', (req, res) => {
  const db = getDb();
  const interview = db.interviews.find((i) => i.id === req.params.id && i.user_id === req.user.id);
  if (!interview) {
    return res.status(404).json({ error: 'Interview session not found.' });
  }
  return res.json({ interview });
});

router.post('/', async (req, res, next) => {
  try {
    const config = createInterviewSchema.parse(req.body);
    const db = getDb();

    const userInterviews = db.interviews.filter((i) => i.user_id === req.user.id);
    const previousQuestionTexts = userInterviews.flatMap((i) => (i.questions || []).map((q) => q.question_text));
    const weakTopics = db.skill_progress
      .filter((s) => s.user_id === req.user.id && (s.status === 'Needs Attention' || s.latest_score < 70))
      .map((s) => s.topic);

    let resumeText = '';
    let resumeSkills = [];
    if (config.resume_id) {
      const resume = db.resumes.find((r) => r.id === config.resume_id && r.user_id === req.user.id);
      if (resume) {
        resumeText = resume.extracted_text || '';
        resumeSkills = resume.analysis?.technical_skills || [];
      }
    } else if (config.interview_type === 'Resume-Based Interview') {
      const latestResume = db.resumes.find((r) => r.user_id === req.user.id);
      if (latestResume) {
        resumeText = latestResume.extracted_text || '';
        resumeSkills = latestResume.analysis?.technical_skills || [];
      }
    }

    const technicalSkills = config.technical_skills?.length
      ? config.technical_skills
      : req.user.technical_skills?.length
        ? req.user.technical_skills
        : resumeSkills;

    // Interactive adaptive mode generates initial question(s) while adapting subsequent turns dynamically
    const initialBatchCount = config.adaptive_mode ? 1 : config.question_count;

    const generated = await generateInterviewQuestions({
      jobRole: config.job_role,
      experienceLevel: config.experience_level || req.user.experience_level || 'Fresher',
      technicalSkills,
      interviewType: config.interview_type,
      companyName: config.company_name,
      difficulty: config.difficulty,
      questionCount: initialBatchCount,
      resumeText,
      resumeSkills,
      jobDescription: config.job_description || '',
      weakTopics,
      previousQuestionTexts,
      demoMode: req.useDemoAi,
    });

    const interview = {
      id: newId(),
      user_id: req.user.id,
      resume_id: config.resume_id || null,
      job_role: config.job_role,
      experience_level: config.experience_level || req.user.experience_level || 'Fresher',
      technical_skills: technicalSkills,
      job_description: config.job_description || '',
      interview_type: config.interview_type,
      company_name: config.company_name,
      difficulty: config.difficulty,
      current_difficulty: config.difficulty,
      mode: config.mode,
      answer_mode: config.answer_mode,
      adaptive_mode: config.adaptive_mode,
      target_question_count: config.question_count,
      question_count: config.question_count,
      duration_minutes: config.duration_minutes,
      status: 'in_progress',
      current_question_index: 0,
      overall_score: null,
      generation_source: generated.source,
      conversation_history: [],
      started_at: new Date().toISOString(),
      completed_at: null,
      summary_report: null,
      questions: generated.questions.map((q, idx) => ({
        id: newId(),
        sequence_order: idx + 1,
        question_text: q.question_text,
        topic: q.topic,
        difficulty: q.difficulty || config.difficulty,
        question_type: q.question_type || config.interview_type,
        expected_points: q.expected_points || [],
        hints: q.hints || [],
        interviewer_intro: q.interviewer_intro || '',
        coding_problem: q.coding_problem || null,
        is_follow_up: false,
        user_answer: null,
        submitted_code: null,
        test_results: null,
        voice_metrics: null,
        skipped: false,
        answered_at: null,
        evaluation: null,
      })),
    };

    db.interviews.unshift(interview);
    persist();

    return res.status(201).json({ interview });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/answer', async (req, res, next) => {
  try {
    const payload = z
      .object({
        question_id: z.string().min(1),
        answer: z.string().max(12000).optional().default(''),
        code: z.string().max(12000).optional(),
        language: z.string().max(40).optional().default('javascript'),
        test_results: z
          .array(
            z.object({
              label: z.string(),
              input_json: z.string(),
              expected_json: z.string(),
              actual_json: z.string().optional().nullable(),
              passed: z.boolean(),
              error: z.string().optional().nullable(),
              durationMs: z.number().optional(),
            })
          )
          .optional(),
        skipped: z.boolean().optional().default(false),
        duration_seconds: z.number().min(0).max(3600).optional().default(0),
        used_voice: z.boolean().optional().default(false),
      })
      .parse(req.body);

    const db = getDb();
    const interview = db.interviews.find((i) => i.id === req.params.id && i.user_id === req.user.id);
    if (!interview) {
      return res.status(404).json({ error: 'Interview session not found.' });
    }

    const qIdx = interview.questions.findIndex((q) => q.id === payload.question_id);
    if (qIdx === -1) {
      return res.status(404).json({ error: 'Question not found in this interview.' });
    }

    const question = interview.questions[qIdx];
    const targetCount = interview.target_question_count || interview.question_count || 5;

    if (payload.skipped) {
      question.skipped = true;
      question.user_answer = '';
      question.answered_at = new Date().toISOString();
      question.evaluation = {
        technical_accuracy: 0,
        conceptual_understanding: 0,
        completeness: 0,
        relevance: 0,
        communication_clarity: 0,
        clarity_structure: 0,
        problem_solving: 0,
        overall_score: 0,
        total_score: 0,
        evaluation_source: req.useDemoAi ? 'demo' : 'gemini',
        score_disclaimer: AI_SCORE_DISCLAIMER,
        correct_concepts: [],
        missing_concepts: question.expected_points || ['Question was skipped by the candidate.'],
        incorrect_statements: [],
        incorrect_concepts: [],
        strengths: [],
        what_did_well: [],
        weaknesses: question.expected_points || ['Question was skipped by the candidate.'],
        what_was_missing: question.expected_points || ['Question was skipped by the candidate.'],
        suggested_improvements: [`Review ${question.topic} before retrying this question.`],
        detailed_feedback: `This question on ${question.topic} was skipped.`,
        suggested_improved_answer: `Key points to cover for ${question.topic}: ${(question.expected_points || []).join('; ')}.`,
        improved_sample_answer: `Key points to cover for ${question.topic}: ${(question.expected_points || []).join('; ')}.`,
        follow_up_question: '',
        should_follow_up: false,
        recommended_next_difficulty: interview.current_difficulty || interview.difficulty,
      };
      interview.current_question_index = qIdx + 1;
    } else {
      const isCodingSubmission = Boolean(question.coding_problem && (payload.code || payload.answer));
      const submittedText = isCodingSubmission ? (payload.code || payload.answer).trim() : payload.answer.trim();

      if (!submittedText) {
        return res.status(400).json({ error: 'Please write or dictate your answer before submitting, or click Skip Question.' });
      }

      // Preserve answer before calling Gemini so errors never discard candidate work
      question.user_answer = submittedText;
      if (isCodingSubmission) {
        question.submitted_code = submittedText;
        question.test_results = payload.test_results || [];
      }
      question.skipped = false;
      question.voice_metrics = payload.used_voice
        ? analyzeSpeechTranscript(submittedText, payload.duration_seconds)
        : null;
      persist();

      const evaluation = isCodingSubmission
        ? await evaluateCodingSubmission({
            question,
            code: submittedText,
            language: payload.language,
            testResults: payload.test_results || [],
            jobRole: interview.job_role,
            difficulty: question.difficulty || interview.current_difficulty || interview.difficulty,
            demoMode: req.useDemoAi,
          })
        : await evaluateAnswer({
            question,
            answer: submittedText,
            jobRole: interview.job_role,
            difficulty: question.difficulty || interview.current_difficulty || interview.difficulty,
            conversationHistory: interview.conversation_history || [],
            demoMode: req.useDemoAi,
          });

      question.evaluation = evaluation;
      question.answered_at = new Date().toISOString();
      interview.current_question_index = qIdx + 1;

      const previousDiff = interview.current_difficulty || interview.difficulty;
      const nextDiff = evaluation.recommended_next_difficulty || previousDiff;
      interview.current_difficulty = nextDiff;

      interview.conversation_history = [
        ...(interview.conversation_history || []),
        {
          question_id: question.id,
          topic: question.topic,
          difficulty: question.difficulty,
          question: question.question_text,
          answer: submittedText.slice(0, 600),
          score: evaluation.total_score,
          missing_concepts: evaluation.missing_concepts || [],
          adapted_difficulty: nextDiff,
        },
      ];

      updateSkillProgressFromEval(req.user.id, question.topic, evaluation);
    }

    // In mock mode (or when skipping), pre-generate the next adaptive question immediately so flow stays seamless.
    // In learning mode, return the evaluation right away (1 Gemini call) and let POST /:id/next-question generate the next turn when the user continues.
    const answeredSoFar = interview.questions.filter((q) => Boolean(q.answered_at)).length;
    const hasUnansweredQueued = interview.questions.some((q) => !q.answered_at);
    const shouldGenerateNextInline = interview.mode === 'mock' || payload.skipped;
    if (interview.adaptive_mode && shouldGenerateNextInline && !hasUnansweredQueued && answeredSoFar < targetCount) {
      let resumeText = '';
      if (interview.resume_id) {
        const resume = db.resumes.find((r) => r.id === interview.resume_id && r.user_id === req.user.id);
        resumeText = resume?.extracted_text || '';
      }

      const allAsked = db.interviews
        .filter((i) => i.user_id === req.user.id)
        .flatMap((i) => (i.questions || []).map((q) => q.question_text));

      const nextAdaptive = await generateNextAdaptiveQuestion({
        conversationHistory: interview.conversation_history || [],
        jobRole: interview.job_role,
        experienceLevel: interview.experience_level || req.user.experience_level || 'Fresher',
        technicalSkills: interview.technical_skills || req.user.technical_skills || [],
        interviewType: interview.interview_type,
        companyName: interview.company_name,
        currentDifficulty: interview.current_difficulty || interview.difficulty,
        resumeText,
        jobDescription: interview.job_description || '',
        previousQuestionTexts: allAsked,
        demoMode: req.useDemoAi,
      });

      if (nextAdaptive?.question) {
        const nq = nextAdaptive.question;
        interview.questions.push({
          id: newId(),
          sequence_order: interview.questions.length + 1,
          question_text: nq.question_text,
          topic: nq.topic || question.topic,
          difficulty: nq.difficulty || interview.current_difficulty || interview.difficulty,
          question_type: nq.question_type || interview.interview_type,
          expected_points: nq.expected_points || [],
          hints: nq.hints || [],
          interviewer_intro: nq.interviewer_intro || '',
          coding_problem: nq.coding_problem || null,
          is_follow_up: false,
          user_answer: null,
          submitted_code: null,
          test_results: null,
          voice_metrics: null,
          skipped: false,
          answered_at: null,
          evaluation: null,
        });
      }
    }

    persist();

    return res.json({
      interview,
      question,
      evaluation: interview.mode === 'learning' ? question.evaluation : null,
      adaptedDifficulty: interview.current_difficulty,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/next-question', async (req, res, next) => {
  try {
    const db = getDb();
    const interview = db.interviews.find((i) => i.id === req.params.id && i.user_id === req.user.id);
    if (!interview) {
      return res.status(404).json({ error: 'Interview session not found.' });
    }

    const { requestFollowUp, previousQuestionId } = z
      .object({
        requestFollowUp: z.boolean().optional().default(false),
        previousQuestionId: z.string().optional(),
      })
      .parse(req.body || {});

    if (requestFollowUp && previousQuestionId && interview.questions.length < 22) {
      const prevQ = interview.questions.find((q) => q.id === previousQuestionId);
      if (prevQ && prevQ.user_answer) {
        const followUp = await generateFollowUp({
          question: prevQ,
          answer: prevQ.user_answer,
          evaluation: prevQ.evaluation,
          demoMode: req.useDemoAi,
        });
        const newQ = {
          id: newId(),
          sequence_order: interview.questions.length + 1,
          question_text: followUp.question_text,
          topic: followUp.topic || prevQ.topic,
          difficulty: interview.current_difficulty || prevQ.difficulty,
          question_type: 'Follow-Up',
          expected_points: followUp.expected_points || [],
          hints: [followUp.rationale || 'Address the edge case directly.'],
          interviewer_intro: 'Let me follow up on what you just mentioned.',
          coding_problem: null,
          is_follow_up: true,
          user_answer: null,
          submitted_code: null,
          test_results: null,
          voice_metrics: null,
          skipped: false,
          answered_at: null,
          evaluation: null,
        };
        const insertAt = Math.min(interview.current_question_index, interview.questions.length);
        interview.questions.splice(insertAt, 0, newQ);
        interview.questions.forEach((q, idx) => {
          q.sequence_order = idx + 1;
        });
        interview.question_count = Math.max(interview.question_count || 0, interview.questions.length);
        interview.target_question_count = Math.max(interview.target_question_count || 0, interview.questions.length);
        persist();
        return res.json({ interview, nextQuestion: newQ });
      }
    }

    let nextQ = interview.questions.find((q) => !q.answered_at) || null;
    const answeredSoFar = interview.questions.filter((q) => Boolean(q.answered_at)).length;
    const targetCount = interview.target_question_count || interview.question_count || 5;

    if (!nextQ && interview.adaptive_mode && answeredSoFar < targetCount) {
      let resumeText = '';
      if (interview.resume_id) {
        const resume = db.resumes.find((r) => r.id === interview.resume_id && r.user_id === req.user.id);
        resumeText = resume?.extracted_text || '';
      }

      const allAsked = db.interviews
        .filter((i) => i.user_id === req.user.id)
        .flatMap((i) => (i.questions || []).map((q) => q.question_text));

      const nextAdaptive = await generateNextAdaptiveQuestion({
        conversationHistory: interview.conversation_history || [],
        jobRole: interview.job_role,
        experienceLevel: interview.experience_level || req.user.experience_level || 'Fresher',
        technicalSkills: interview.technical_skills || req.user.technical_skills || [],
        interviewType: interview.interview_type,
        companyName: interview.company_name,
        currentDifficulty: interview.current_difficulty || interview.difficulty,
        resumeText,
        jobDescription: interview.job_description || '',
        previousQuestionTexts: allAsked,
        demoMode: req.useDemoAi,
      });

      if (nextAdaptive?.question) {
        const nq = nextAdaptive.question;
        nextQ = {
          id: newId(),
          sequence_order: interview.questions.length + 1,
          question_text: nq.question_text,
          topic: nq.topic || interview.job_role,
          difficulty: nq.difficulty || interview.current_difficulty || interview.difficulty,
          question_type: nq.question_type || interview.interview_type,
          expected_points: nq.expected_points || [],
          hints: nq.hints || [],
          interviewer_intro: nq.interviewer_intro || '',
          coding_problem: nq.coding_problem || null,
          is_follow_up: false,
          user_answer: null,
          submitted_code: null,
          test_results: null,
          voice_metrics: null,
          skipped: false,
          answered_at: null,
          evaluation: null,
        };
        interview.questions.push(nextQ);
        persist();
      }
    }

    return res.json({ interview, nextQuestion: nextQ });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/complete', async (req, res, next) => {
  try {
    const db = getDb();
    const interview = db.interviews.find((i) => i.id === req.params.id && i.user_id === req.user.id);
    if (!interview) {
      return res.status(404).json({ error: 'Interview session not found.' });
    }

    const report = await generateInterviewReport({
      interview,
      demoMode: req.useDemoAi,
    });

    interview.status = 'completed';
    interview.overall_score = report.total_score;
    interview.completed_at = new Date().toISOString();
    interview.summary_report = report;

    addNotification(
      req.user.id,
      `Interview Completed · ${report.total_score}%`,
      `${interview.job_role} (${interview.interview_type}) report is ready with question-by-question feedback.`,
      'interview'
    );
    persist();

    return res.json({ interview, report });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/report', (req, res) => {
  const db = getDb();
  const interview = db.interviews.find((i) => i.id === req.params.id && i.user_id === req.user.id);
  if (!interview) {
    return res.status(404).json({ error: 'Interview report not found.' });
  }
  return res.json({
    report: {
      id: interview.id,
      job_role: interview.job_role,
      interview_type: interview.interview_type,
      company_name: interview.company_name,
      difficulty: interview.difficulty,
      current_difficulty: interview.current_difficulty || interview.difficulty,
      mode: interview.mode,
      status: interview.status,
      overall_score: interview.overall_score ?? 0,
      started_at: interview.started_at,
      completed_at: interview.completed_at,
      summary: interview.summary_report,
      questions: interview.questions,
    },
  });
});

export default router;
