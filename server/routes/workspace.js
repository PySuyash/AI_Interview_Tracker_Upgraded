import express from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { getDb, persist, newId, getDailyChallenges, getOrCreateStreak, addNotification } from '../database/store.js';
import { COMPANY_PROFILES } from '../database/seedData.js';
import { calculateInterviewReadiness, analyzeReflection } from '../services/gemini/readinessCalculator.js';
import { generateStudyPlan } from '../services/gemini/studyPlanGenerator.js';
import { coachStarAnswer } from '../services/gemini/starAnswerCoach.js';
import { evaluateAnswer } from '../services/gemini/answerEvaluator.js';
import { applyDailyChallengeCompletion, clampScore } from '../utils/scoring.js';
import { isSafeHttpUrl } from '../utils/security.js';

const router = express.Router();
router.use(requireAuth);

// ==========================================
// ANALYTICS & DASHBOARD
// ==========================================
function buildWeeklyActivity(interviews, studyTasks) {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });

    const dayQuestions = interviews
      .flatMap((intv) => intv.questions || [])
      .filter((q) => q.answered_at && q.answered_at.slice(0, 10) === iso).length;
    const dayTasks = studyTasks.filter((t) => t.completed && t.completed_at?.slice(0, 10) === iso).length;
    const daySessions = interviews.filter((intv) => intv.started_at?.slice(0, 10) === iso).length;

    days.push({
      date: iso,
      day: label,
      questionsPracticed: dayQuestions,
      tasksCompleted: dayTasks,
      minutes: dayQuestions * 6 + dayTasks * 25 + daySessions * 10,
    });
  }
  return days;
}

router.get('/analytics/dashboard', (req, res) => {
  const db = getDb();
  const uid = req.user.id;
  const interviews = db.interviews.filter((i) => i.user_id === uid);
  const completedInterviews = interviews.filter((i) => i.status === 'completed');
  const skills = db.skill_progress.filter((s) => s.user_id === uid);
  const resumes = db.resumes.filter((r) => r.user_id === uid);
  const tasks = db.study_tasks.filter((t) => t.user_id === uid);
  const applications = db.job_applications.filter((a) => a.user_id === uid);
  const streak = getOrCreateStreak(uid);
  const today = new Date().toISOString().slice(0, 10);
  const dailyChallenges = getDailyChallenges(today).map((c) => ({
    ...c,
    completed: (streak.completed_challenge_keys || []).includes(`${today}:${c.slot}`),
  }));

  const questionsPracticed = interviews.reduce(
    (sum, i) => sum + (i.questions || []).filter((q) => Boolean(q.answered_at)).length,
    0
  );
  const avgScore = completedInterviews.length
    ? Math.round(
        completedInterviews.reduce((sum, i) => sum + clampScore(i.overall_score), 0) / completedInterviews.length
      )
    : 0;

  const readiness = calculateInterviewReadiness({
    interviews,
    skillProgress: skills,
    resumes,
    studyTasks: tasks,
    streakDays: streak.current_streak || 0,
  });

  const sortedSkills = [...skills].sort((a, b) => a.latest_score - b.latest_score);
  const weakestSkills = sortedSkills.slice(0, 3);
  const strongestSkills = [...skills].sort((a, b) => b.latest_score - a.latest_score).slice(0, 3);

  const upcomingInterviews = applications
    .filter((a) => a.interview_date && a.interview_date >= today && a.status !== 'Rejected')
    .sort((a, b) => a.interview_date.localeCompare(b.interview_date))
    .slice(0, 4);

  const categoryMap = new Map();
  completedInterviews.forEach((intv) => {
    const cat = intv.interview_type || 'Technical Interview';
    if (!categoryMap.has(cat)) categoryMap.set(cat, []);
    categoryMap.get(cat).push(clampScore(intv.overall_score));
  });
  const categoryPerformance = Array.from(categoryMap.entries()).map(([category, scores]) => ({
    category: category.replace(' Interview', '').replace(' Practice', ''),
    sessions: scores.length,
    averageScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
  }));

  const upcomingStudyTasks = tasks
    .filter((t) => !t.completed)
    .sort((a, b) => String(a.scheduled_date).localeCompare(String(b.scheduled_date)))
    .slice(0, 4);

  const achievements = [];
  if (completedInterviews.length >= 1) {
    achievements.push({ id: 'first-mock', title: 'First Interview Completed', description: 'Finished your first full mock interview session.' });
  }
  if (completedInterviews.some((i) => clampScore(i.overall_score) >= 80)) {
    achievements.push({ id: 'high-scorer', title: 'High Rubric Precision (80%+)', description: 'Achieved 80% or higher overall score in a session.' });
  }
  if (resumes.some((r) => Boolean(r.analysis))) {
    achievements.push({ id: 'resume-ready', title: 'Resume Audited', description: 'Uploaded and analyzed a resume against your target role.' });
  }
  if ((streak.current_streak || 0) >= 3) {
    achievements.push({ id: 'streak-3', title: '3-Day Practice Streak', description: 'Maintained consistent daily interview preparation.' });
  }
  if (skills.some((s) => s.status === 'Improving')) {
    achievements.push({ id: 'growth-trend', title: 'Measurable Skill Growth', description: 'Improved performance across multiple attempts on a skill.' });
  }

  res.json({
    isDemoData: req.isDemoUser,
    summary: {
      totalInterviews: completedInterviews.length,
      inProgressInterviews: interviews.filter((i) => i.status === 'in_progress').length,
      averageScore: avgScore,
      currentStreak: streak.current_streak || 0,
      questionsPracticed,
      readinessScore: readiness.overall,
      totalPoints: streak.total_points || 0,
    },
    weeklyActivity: buildWeeklyActivity(interviews, tasks),
    skillPerformance: skills.map((s) => ({
      topic: s.topic,
      latestScore: s.latest_score,
      previousScore: s.previous_score,
      averageScore: s.average_score,
      status: s.status,
      attempts: s.attempts,
    })),
    categoryPerformance,
    upcomingStudyTasks,
    achievements,
    recentInterviews: interviews.slice(0, 5),
    weakestSkills,
    strongestSkills,
    upcomingInterviews,
    dailyChallenge: dailyChallenges[0] || null,
    dailyCompletedCount: dailyChallenges.filter((c) => c.completed).length,
    recommendations: readiness.recommendedNextSteps,
    recentApplications: applications.slice(0, 4),
    readiness,
  });
});

router.get('/analytics/performance', (req, res) => {
  const db = getDb();
  const uid = req.user.id;
  const interviews = db.interviews
    .filter((i) => i.user_id === uid)
    .sort((a, b) => new Date(a.started_at) - new Date(b.started_at));
  const completed = interviews.filter((i) => i.status === 'completed');
  const skills = db.skill_progress.filter((s) => s.user_id === uid);
  const tasks = db.study_tasks.filter((t) => t.user_id === uid);
  const resumes = db.resumes.filter((r) => r.user_id === uid);
  const streak = getOrCreateStreak(uid);

  const readiness = calculateInterviewReadiness({
    interviews,
    skillProgress: skills,
    resumes,
    studyTasks: tasks,
    streakDays: streak.current_streak || 0,
  });

  const scoreProgression = completed.map((i, idx) => ({
    label: `Session ${idx + 1}`,
    date: (i.completed_at || i.started_at).slice(0, 10),
    role: i.job_role,
    score: clampScore(i.overall_score),
  }));

  const completedTasksCount = tasks.filter((t) => t.completed).length;
  const studyCompletionRate = tasks.length ? Math.round((completedTasksCount / tasks.length) * 100) : 0;

  res.json({
    isDemoData: req.isDemoUser,
    usingDemoAiFallback: !req.isDemoUser && req.useDemoAi,
    totalInterviews: completed.length,
    averageScore: completed.length
      ? Math.round(completed.reduce((s, i) => s + clampScore(i.overall_score), 0) / completed.length)
      : 0,
    questionsPracticed: interviews.reduce(
      (sum, i) => sum + (i.questions || []).filter((q) => Boolean(q.answered_at)).length,
      0
    ),
    studyCompletionRate,
    scoreProgression,
    weeklyActivity: buildWeeklyActivity(interviews, tasks),
    topicPerformance: skills,
    readiness,
    interviews: [...interviews].reverse(),
  });
});

router.get('/analytics/skills', (req, res) => {
  const db = getDb();
  const skills = db.skill_progress.filter((s) => s.user_id === req.user.id);
  const interviews = db.interviews.filter((i) => i.user_id === req.user.id);
  const memoryLog = interviews.flatMap((intv) =>
    (intv.questions || [])
      .filter((q) => q.answered_at)
      .map((q) => ({
        interviewId: intv.id,
        date: q.answered_at,
        topic: q.topic,
        question: q.question_text,
        score: q.evaluation?.total_score ?? 0,
        missing: q.evaluation?.what_was_missing || [],
      }))
  );
  res.json({ skills, memoryLog: memoryLog.slice(0, 30) });
});

router.get('/analytics/readiness', (req, res) => {
  const db = getDb();
  const uid = req.user.id;
  const streak = getOrCreateStreak(uid);
  const readiness = calculateInterviewReadiness({
    interviews: db.interviews.filter((i) => i.user_id === uid),
    skillProgress: db.skill_progress.filter((s) => s.user_id === uid),
    resumes: db.resumes.filter((r) => r.user_id === uid),
    studyTasks: db.study_tasks.filter((t) => t.user_id === uid),
    streakDays: streak.current_streak || 0,
  });
  res.json({ readiness });
});

// ==========================================
// JOB APPLICATIONS CRUD
// ==========================================
const applicationSchema = z.object({
  company_name: z.string().min(1, 'Company name is required').max(120),
  job_role: z.string().min(1, 'Job role is required').max(120),
  job_description: z.string().max(4000).optional().default(''),
  job_link: z
    .string()
    .max(500)
    .optional()
    .default('')
    .refine((val) => isSafeHttpUrl(val), 'Job link must be a valid http:// or https:// URL'),
  applied_date: z.string().max(30).optional().default(''),
  interview_date: z.string().max(30).optional().default(''),
  follow_up_date: z.string().max(30).optional().default(''),
  status: z.enum(['Wishlist', 'Applied', 'Assessment', 'Interview', 'Selected', 'Rejected']).default('Applied'),
  recruiter_notes: z.string().max(2000).optional().default(''),
});

router.get('/applications', (req, res) => {
  const db = getDb();
  const apps = db.job_applications
    .filter((a) => a.user_id === req.user.id)
    .sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at));
  res.json({ applications: apps });
});

router.post('/applications', (req, res, next) => {
  try {
    const data = applicationSchema.parse(req.body);
    const db = getDb();
    const record = {
      id: newId(),
      user_id: req.user.id,
      ...data,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    db.job_applications.unshift(record);
    persist();
    res.status(201).json({ application: record });
  } catch (err) {
    next(err);
  }
});

router.put('/applications/:id', (req, res, next) => {
  try {
    const updates = applicationSchema.partial().parse(req.body);
    const db = getDb();
    const record = db.job_applications.find((a) => a.id === req.params.id && a.user_id === req.user.id);
    if (!record) return res.status(404).json({ error: 'Application not found.' });

    Object.assign(record, updates, { updated_at: new Date().toISOString() });
    persist();
    return res.json({ application: record });
  } catch (err) {
    return next(err);
  }
});

router.delete('/applications/:id', (req, res) => {
  const db = getDb();
  const idx = db.job_applications.findIndex((a) => a.id === req.params.id && a.user_id === req.user.id);
  if (idx === -1) return res.status(404).json({ error: 'Application not found.' });
  db.job_applications.splice(idx, 1);
  persist();
  return res.json({ message: 'Application deleted.' });
});

// ==========================================
// STUDY PLANS & TASKS
// ==========================================
router.get('/study-plans', (req, res) => {
  const db = getDb();
  const plans = db.study_plans
    .filter((p) => p.user_id === req.user.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const tasks = db.study_tasks
    .filter((t) => t.user_id === req.user.id)
    .sort((a, b) => String(a.scheduled_date).localeCompare(String(b.scheduled_date)));
  res.json({ plans, tasks });
});

router.post('/study-plans', async (req, res, next) => {
  try {
    const body = z
      .object({
        target_role: z.string().min(2).max(100).optional(),
        daily_minutes: z.number().int().min(15).max(360).optional(),
        interview_date: z.string().max(30).optional().default(''),
      })
      .parse(req.body || {});

    const db = getDb();
    const uid = req.user.id;
    const weakTopics = db.skill_progress
      .filter((s) => s.user_id === uid && (s.status === 'Needs Attention' || s.latest_score < 70))
      .map((s) => s.topic);

    const generated = await generateStudyPlan({
      targetRole: body.target_role || req.user.target_job_role || 'Full Stack Developer',
      dailyMinutes: body.daily_minutes || req.user.daily_prep_minutes || 45,
      interviewDate: body.interview_date,
      weakTopics,
      skills: req.user.technical_skills || [],
      demoMode: req.useDemoAi,
    });

    const plan = {
      id: newId(),
      user_id: uid,
      title: generated.title,
      target_role: body.target_role || req.user.target_job_role || 'Full Stack Developer',
      daily_minutes: body.daily_minutes || req.user.daily_prep_minutes || 45,
      interview_date: body.interview_date || '',
      focus_topics: generated.focus_topics || [],
      plan_source: generated.plan_source,
      created_at: new Date().toISOString(),
    };

    const newTasks = (generated.tasks || []).map((t) => ({
      id: newId(),
      study_plan_id: plan.id,
      user_id: uid,
      title: t.title,
      description: t.description || '',
      topic: t.topic || 'General',
      estimated_minutes: t.estimated_minutes || 30,
      scheduled_date: t.scheduled_date || new Date().toISOString().slice(0, 10),
      completed: false,
      completed_at: null,
    }));

    // Replace previous plan's incomplete tasks when regenerating cleanly, keep history of completed
    db.study_plans.unshift(plan);
    db.study_tasks = [...newTasks, ...db.study_tasks.filter((t) => t.user_id !== uid || t.completed)];
    persist();

    res.status(201).json({ plan, tasks: newTasks });
  } catch (err) {
    next(err);
  }
});

router.post('/study-tasks', (req, res, next) => {
  try {
    const body = z
      .object({
        study_plan_id: z.string().optional(),
        title: z.string().min(2).max(160),
        description: z.string().max(1000).optional().default(''),
        topic: z.string().min(1).max(80).default('General'),
        estimated_minutes: z.number().int().min(5).max(300).default(30),
        scheduled_date: z.string().min(4).max(30),
      })
      .parse(req.body);

    const db = getDb();
    const latestPlan = db.study_plans.find((p) => p.user_id === req.user.id);
    const task = {
      id: newId(),
      study_plan_id: body.study_plan_id || latestPlan?.id || 'custom',
      user_id: req.user.id,
      title: body.title,
      description: body.description,
      topic: body.topic,
      estimated_minutes: body.estimated_minutes,
      scheduled_date: body.scheduled_date,
      completed: false,
      completed_at: null,
    };
    db.study_tasks.unshift(task);
    persist();
    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
});

router.put('/study-tasks/:id', (req, res, next) => {
  try {
    const updates = z
      .object({
        title: z.string().min(2).max(160).optional(),
        description: z.string().max(1000).optional(),
        topic: z.string().max(80).optional(),
        estimated_minutes: z.number().int().min(5).max(300).optional(),
        scheduled_date: z.string().max(30).optional(),
        completed: z.boolean().optional(),
      })
      .parse(req.body);

    const db = getDb();
    const task = db.study_tasks.find((t) => t.id === req.params.id && t.user_id === req.user.id);
    if (!task) return res.status(404).json({ error: 'Study task not found.' });

    Object.assign(task, updates);
    if (updates.completed !== undefined) {
      task.completed_at = updates.completed ? new Date().toISOString() : null;
    }
    persist();
    return res.json({ task });
  } catch (err) {
    return next(err);
  }
});

router.delete('/study-tasks/:id', (req, res) => {
  const db = getDb();
  const idx = db.study_tasks.findIndex((t) => t.id === req.params.id && t.user_id === req.user.id);
  if (idx === -1) return res.status(404).json({ error: 'Study task not found.' });
  db.study_tasks.splice(idx, 1);
  persist();
  return res.json({ message: 'Task removed.' });
});

// ==========================================
// STAR ANSWER BUILDER
// ==========================================
router.get('/star', (req, res) => {
  const db = getDb();
  const answers = db.star_answers
    .filter((a) => a.user_id === req.user.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  res.json({ answers });
});

router.post('/star', async (req, res, next) => {
  try {
    const payload = z
      .object({
        question: z.string().min(5).max(400),
        situation: z.string().min(10, 'Please describe the Situation').max(2500),
        task: z.string().min(10, 'Please describe your Task').max(2500),
        action: z.string().min(15, 'Please describe your Action').max(3500),
        result: z.string().min(10, 'Please describe the Result').max(2500),
      })
      .parse(req.body);

    const feedback = await coachStarAnswer({ ...payload, demoMode: req.useDemoAi });

    const db = getDb();
    const entry = {
      id: newId(),
      user_id: req.user.id,
      ...payload,
      ai_feedback: feedback,
      created_at: new Date().toISOString(),
    };
    db.star_answers.unshift(entry);
    persist();

    res.status(201).json({ answer: entry });
  } catch (err) {
    next(err);
  }
});

router.delete('/star/:id', (req, res) => {
  const db = getDb();
  const idx = db.star_answers.findIndex((a) => a.id === req.params.id && a.user_id === req.user.id);
  if (idx === -1) return res.status(404).json({ error: 'STAR answer not found.' });
  db.star_answers.splice(idx, 1);
  persist();
  return res.json({ message: 'STAR answer deleted.' });
});

// ==========================================
// DAILY INTERVIEW CHALLENGE
// ==========================================
router.get('/challenges/today', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const streak = getOrCreateStreak(req.user.id);
  const challenges = getDailyChallenges(today).map((c) => ({
    ...c,
    completed: (streak.completed_challenge_keys || []).includes(`${today}:${c.slot}`),
  }));

  const db = getDb();
  const leaderboard = db.user_streaks
    .map((s) => {
      const u = db.users.find((usr) => usr.id === s.user_id);
      return {
        name: u?.full_name || 'Candidate',
        streak: s.current_streak,
        points: s.total_points,
        isCurrentUser: s.user_id === req.user.id,
      };
    })
    .sort((a, b) => b.points - a.points)
    .slice(0, 5);

  res.json({
    date: today,
    challenges,
    streak,
    leaderboard,
  });
});

router.post('/challenges/submit', async (req, res, next) => {
  try {
    const payload = z
      .object({
        slot: z.enum(['technical', 'coding', 'hr', 'aptitude']),
        answer: z.string().min(15, 'Please write a thoughtful answer (at least 15 characters)').max(5000),
      })
      .parse(req.body);

    const today = new Date().toISOString().slice(0, 10);
    const challenge = getDailyChallenges(today).find((c) => c.slot === payload.slot);
    if (!challenge) return res.status(404).json({ error: 'Challenge slot not found.' });

    const evaluation = await evaluateAnswer({
      question: {
        question_text: challenge.prompt,
        topic: challenge.topic,
        expected_points: challenge.expected_points,
      },
      answer: payload.answer,
      jobRole: req.user.target_job_role || 'Software Engineer',
      difficulty: 'Intermediate',
      demoMode: req.useDemoAi,
    });

    const db = getDb();
    const currentStreak = getOrCreateStreak(req.user.id);
    const { alreadyCompleted, streak: updatedStreak } = applyDailyChallengeCompletion(currentStreak, {
      dateStr: today,
      slot: payload.slot,
      points: challenge.points,
    });

    const idx = db.user_streaks.findIndex((s) => s.user_id === req.user.id);
    if (idx !== -1) db.user_streaks[idx] = updatedStreak;
    persist();

    res.json({
      evaluation,
      alreadyCompleted,
      pointsAwarded: alreadyCompleted ? 0 : challenge.points,
      streak: updatedStreak,
    });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// COMPANY-SPECIFIC PREPARATION
// ==========================================
router.get('/companies', (req, res) => {
  const db = getDb();
  const bank = db.question_bank || [];
  const enriched = COMPANY_PROFILES.map((c) => ({
    ...c,
    bankQuestions: bank.filter((q) => q.company_tag?.toLowerCase() === c.name.toLowerCase()),
  }));
  res.json({ companies: enriched });
});

// ==========================================
// POST-INTERVIEW REFLECTIONS
// ==========================================
router.get('/reflections', (req, res) => {
  const db = getDb();
  const list = db.reflections
    .filter((r) => r.user_id === req.user.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  res.json({ reflections: list });
});

router.post('/reflections', async (req, res, next) => {
  try {
    const payload = z
      .object({
        company_name: z.string().min(1).max(120),
        interview_date: z.string().min(4).max(30),
        interview_round: z.string().min(2).max(120),
        questions_asked: z.array(z.string().max(400)).max(30).default([]),
        unanswered_questions: z.array(z.string().max(400)).max(30).default([]),
        struggled_topics: z.array(z.string().max(100)).max(20).default([]),
        personal_experience: z.string().min(10).max(4000),
        outcome: z.enum(['Pending', 'Passed Round', 'Offer Received', 'Rejected', 'Withdrew']).default('Pending'),
        is_shared: z.boolean().default(false),
      })
      .parse(req.body);

    const aiAnalysis = await analyzeReflection({
      companyName: payload.company_name,
      interviewRound: payload.interview_round,
      questionsAsked: payload.questions_asked,
      unansweredQuestions: payload.unanswered_questions,
      struggledTopics: payload.struggled_topics,
      personalExperience: payload.personal_experience,
      outcome: payload.outcome,
      demoMode: req.useDemoAi,
    });

    const db = getDb();
    const record = {
      id: newId(),
      user_id: req.user.id,
      ...payload,
      ai_analysis: aiAnalysis,
      created_at: new Date().toISOString(),
    };
    db.reflections.unshift(record);
    addNotification(
      req.user.id,
      `Reflection Logged · ${payload.company_name}`,
      `Generated revision topics and next-round preparation plan for ${payload.interview_round}.`,
      'reflection'
    );
    persist();

    res.status(201).json({ reflection: record });
  } catch (err) {
    next(err);
  }
});

router.delete('/reflections/:id', (req, res) => {
  const db = getDb();
  const idx = db.reflections.findIndex((r) => r.id === req.params.id && r.user_id === req.user.id);
  if (idx === -1) return res.status(404).json({ error: 'Reflection not found.' });
  db.reflections.splice(idx, 1);
  persist();
  return res.json({ message: 'Reflection deleted.' });
});

// ==========================================
// NOTIFICATIONS & QUESTION BANK BOOKMARKS
// ==========================================
router.get('/notifications', (req, res) => {
  const db = getDb();
  const list = db.notifications
    .filter((n) => n.user_id === req.user.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 20);
  res.json({ notifications: list });
});

router.post('/notifications/mark-read', (req, res) => {
  const db = getDb();
  db.notifications.forEach((n) => {
    if (n.user_id === req.user.id) n.is_read = true;
  });
  persist();
  res.json({ message: 'Notifications marked as read.' });
});

router.get('/questions/bank', (req, res) => {
  const db = getDb();
  const bookmarks = new Set(
    db.bookmarked_questions.filter((b) => b.user_id === req.user.id).map((b) => b.question_id)
  );
  const questions = (db.question_bank || []).map((q) => ({
    ...q,
    bookmarked: bookmarks.has(q.id),
  }));
  res.json({ questions });
});

router.post('/questions/bookmark', (req, res, next) => {
  try {
    const { question_id } = z.object({ question_id: z.string().min(1) }).parse(req.body);
    const db = getDb();
    const existingIdx = db.bookmarked_questions.findIndex(
      (b) => b.user_id === req.user.id && b.question_id === question_id
    );
    if (existingIdx !== -1) {
      db.bookmarked_questions.splice(existingIdx, 1);
      persist();
      return res.json({ bookmarked: false });
    }
    db.bookmarked_questions.push({
      id: newId(),
      user_id: req.user.id,
      question_id,
      created_at: new Date().toISOString(),
    });
    persist();
    return res.json({ bookmarked: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
