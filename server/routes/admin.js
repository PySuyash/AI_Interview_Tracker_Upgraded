import express from 'express';
import { z } from 'zod';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { getDb, persist, newId } from '../database/store.js';
import { sanitizePublicUser } from '../utils/security.js';
import { clampScore } from '../utils/scoring.js';

const router = express.Router();
router.use(requireAuth, requireAdmin);

const questionSchema = z.object({
  question_text: z.string().min(10).max(1000),
  topic: z.string().min(2).max(100),
  category: z.enum(['Technical', 'HR', 'Behavioral', 'Coding', 'Aptitude', 'System Design']),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  target_role: z.string().min(2).max(100),
  company_tag: z.string().max(80).optional().nullable(),
  source_label: z.enum(['Verified Community', 'Sourced Reference', 'Curated Practice', 'AI-Generated Practice']).default('Curated Practice'),
  expected_points: z.array(z.string().max(300)).min(1).max(8),
});

router.get('/stats', (_req, res) => {
  const db = getDb();
  const completedInterviews = db.interviews.filter((i) => i.status === 'completed');
  const avgScore = completedInterviews.length
    ? Math.round(completedInterviews.reduce((s, i) => s + clampScore(i.overall_score), 0) / completedInterviews.length)
    : 0;

  const topicCounts = {};
  for (const q of db.question_bank) {
    topicCounts[q.category] = (topicCounts[q.category] || 0) + 1;
  }

  res.json({
    stats: {
      totalUsers: db.users.length,
      totalInterviews: db.interviews.length,
      completedInterviews: completedInterviews.length,
      averagePlatformScore: avgScore,
      totalResumesAnalyzed: db.resumes.filter((r) => Boolean(r.analysis)).length,
      questionBankCount: db.question_bank.length,
      categoryBreakdown: Object.entries(topicCounts).map(([category, count]) => ({ category, count })),
    },
    users: db.users.map(sanitizePublicUser),
    questions: db.question_bank,
  });
});

router.put('/users/:id/role', (req, res, next) => {
  try {
    const { role } = z.object({ role: z.enum(['user', 'admin']) }).parse(req.body);
    const db = getDb();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    user.role = role;
    persist();
    return res.json({ user: sanitizePublicUser(user) });
  } catch (err) {
    return next(err);
  }
});

router.post('/questions', (req, res, next) => {
  try {
    const data = questionSchema.parse(req.body);
    const db = getDb();
    const q = {
      id: newId(),
      ...data,
      company_tag: data.company_tag || null,
      created_by: req.user.id,
      created_at: new Date().toISOString(),
    };
    db.question_bank.unshift(q);
    persist();
    res.status(201).json({ question: q });
  } catch (err) {
    next(err);
  }
});

router.delete('/questions/:id', (req, res) => {
  const db = getDb();
  const idx = db.question_bank.findIndex((q) => q.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Question not found.' });
  db.question_bank.splice(idx, 1);
  persist();
  return res.json({ message: 'Question deleted from bank.' });
});

export default router;
