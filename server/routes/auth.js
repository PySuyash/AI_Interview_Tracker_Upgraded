import express from 'express';
import { z } from 'zod';
import { getDb, persist, newId, addNotification, deleteUserAccountData } from '../database/store.js';
import { DEMO_USER_ID, DEMO_ADMIN_ID } from '../database/seedData.js';
import { hashPassword, verifyPassword, verifyConstantTimeSecret, signSessionToken, sanitizePublicUser } from '../utils/security.js';
import { requireAuth } from '../middleware/auth.js';
import { getIntegrationStatus, isPlaceholderValue } from '../config/runtimeMode.js';
import { generateStudyPlan } from '../services/gemini/studyPlanGenerator.js';
import { resendVerificationCode, verifyEmailOtp } from '../controllers/authVerificationController.js';

const router = express.Router();

const registerSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  full_name: z.string().min(2, 'Full name is required').max(100),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const profileUpdateSchema = z.object({
  full_name: z.string().min(2).max(100).optional(),
  education: z.string().max(160).optional(),
  experience_level: z.string().max(60).optional(),
  target_job_role: z.string().min(2).max(100).optional(),
  technical_skills: z.array(z.string().max(60)).max(30).optional(),
  preferred_interview_category: z.string().max(80).optional(),
  target_interview_date: z.string().max(30).optional(),
  preferred_language: z.string().max(60).optional(),
  daily_prep_minutes: z.number().int().min(10).max(480).optional(),
  onboarding_completed: z.boolean().optional(),
  generate_initial_plan: z.boolean().optional(),
});

router.get('/status', (_req, res) => {
  const db = getDb();
  const integration = getIntegrationStatus();
  const adminEnvConfigured = !isPlaceholderValue(process.env.ADMIN_BOOTSTRAP_PASSCODE);
  res.json({
    ...integration,
    adminEnvConfigured,
    adminClaimed: Boolean(adminEnvConfigured || db.admin_config?.claimed_passcode_hash),
  });
});

router.post('/register', (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const db = getDb();
    const email = data.email.trim().toLowerCase();

    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const user = {
      id: newId(),
      email,
      password_hash: hashPassword(data.password),
      full_name: data.full_name.trim(),
      role: 'user',
      education: '',
      experience_level: 'Fresher',
      target_job_role: 'Full Stack Developer',
      technical_skills: [],
      preferred_interview_category: 'Technical Interview',
      target_interview_date: '',
      preferred_language: 'English',
      daily_prep_minutes: 45,
      onboarding_completed: false,
      is_demo: false,
      email_verified: true,
      created_at: new Date().toISOString(),
    };

    db.users.push(user);
    addNotification(
      user.id,
      'Welcome to AI Interview Tracker',
      'Complete your profile onboarding, upload a resume, or launch your first AI mock interview to begin tracking readiness.',
      'system'
    );
    persist();

    const token = signSessionToken({ sub: user.id, role: user.role, demo: false });
    return res.status(201).json({
      token,
      user: sanitizePublicUser(user),
      mode: 'live',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const db = getDb();
    const email = data.email.trim().toLowerCase();

    const user = db.users.find((u) => u.email.toLowerCase() === email && !u.is_demo);
    if (!user || !verifyPassword(data.password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signSessionToken({ sub: user.id, role: user.role, demo: false });
    return res.json({
      token,
      user: sanitizePublicUser(user),
      mode: 'live',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/resend-verification', resendVerificationCode);
router.post('/verify-email-otp', verifyEmailOtp);

/**
 * Direct Administrator Sign-In using server-side ADMIN_BOOTSTRAP_PASSCODE
 * (or first-run claimed admin passcode when ADMIN_BOOTSTRAP_PASSCODE is unset).
 */
router.post('/admin-login', (req, res, next) => {
  try {
    const schema = z.object({
      email: z.string().trim().email('Please enter a valid email address.').max(160).optional().or(z.literal('')),
      passcode: z.string().min(1, 'Administrator passcode is required.').max(128),
    });
    const data = schema.parse(req.body);
    const db = getDb();
    const submittedPasscode = data.passcode.trim();
    const envPasscode = !isPlaceholderValue(process.env.ADMIN_BOOTSTRAP_PASSCODE)
      ? String(process.env.ADMIN_BOOTSTRAP_PASSCODE).trim()
      : null;

    if (envPasscode) {
      if (!verifyConstantTimeSecret(submittedPasscode, envPasscode)) {
        return res.status(403).json({
          error:
            'Invalid administrator passcode. Verify ADMIN_BOOTSTRAP_PASSCODE in your .env or server/.env file and restart the server after editing .env.',
        });
      }
    } else if (!db.admin_config?.claimed_passcode_hash) {
      if (submittedPasscode.length < 8) {
        return res.status(400).json({ error: 'First-run administrator passcode must be at least 8 characters.' });
      }
      db.admin_config = { claimed_passcode_hash: hashPassword(submittedPasscode) };
    } else if (!verifyPassword(submittedPasscode, db.admin_config.claimed_passcode_hash)) {
      return res.status(403).json({ error: 'Invalid administrator passcode.' });
    }

    const email = (data.email && data.email.trim().toLowerCase()) || 'admin@interviewtracker.local';
    let user = db.users.find((u) => u.email.toLowerCase() === email && !u.is_demo);

    if (!user) {
      const nameFromEmail = email.split('@')[0].replace(/[._-]+/g, ' ');
      const formattedName =
        nameFromEmail.charAt(0).toUpperCase() + nameFromEmail.slice(1) || 'Administrator';
      user = {
        id: newId(),
        email,
        password_hash: hashPassword(submittedPasscode),
        full_name: email === 'admin@interviewtracker.local' ? 'Platform Administrator' : formattedName,
        role: 'admin',
        education: '',
        experience_level: 'Senior (5+ yrs)',
        target_job_role: 'Platform Administrator',
        technical_skills: [],
        preferred_interview_category: 'Technical Interview',
        target_interview_date: '',
        preferred_language: 'English',
        daily_prep_minutes: 45,
        onboarding_completed: true,
        is_demo: false,
        email_verified: true,
        created_at: new Date().toISOString(),
      };
      db.users.push(user);
    } else {
      user.role = 'admin';
      user.onboarding_completed = true;
    }

    persist();
    const token = signSessionToken({ sub: user.id, role: 'admin', demo: false });
    return res.json({
      token,
      user: sanitizePublicUser(user),
      mode: 'live',
      message: 'Signed in as Administrator.',
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * Clearly separated Demo Mode session entry (isolated from real user authentication).
 */
router.post('/demo', (req, res) => {
  const requestedRole = req.body?.role === 'admin' ? 'admin' : 'user';
  const db = getDb();
  const targetId = requestedRole === 'admin' ? DEMO_ADMIN_ID : DEMO_USER_ID;
  const demoUser = db.users.find((u) => u.id === targetId);
  if (!demoUser) {
    return res.status(500).json({ error: 'Demo profile unavailable.' });
  }

  const token = signSessionToken({ sub: demoUser.id, role: demoUser.role, demo: true }, 60 * 60 * 24);
  return res.json({
    token,
    user: sanitizePublicUser(demoUser),
    mode: 'demo',
    notice: 'Demo Mode active using clearly labeled sample records and deterministic evaluation.',
  });
});

router.post('/forgot-password', (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    // Avoid user enumeration; always return consistent confirmation
    return res.json({
      message: `If an account exists for ${email.trim().toLowerCase()}, password reset instructions have been issued.`,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/reset-password', requireAuth, (req, res, next) => {
  try {
    if (req.user.is_demo) {
      return res.status(400).json({ error: 'Password changes are disabled in Demo Mode.' });
    }
    const { currentPassword, newPassword } = z
      .object({
        currentPassword: z.string().min(1),
        newPassword: z.string().min(8).max(128),
      })
      .parse(req.body);

    if (!verifyPassword(currentPassword, req.user.password_hash)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    req.user.password_hash = hashPassword(newPassword);
    persist();
    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    return next(err);
  }
});

router.post('/claim-admin', requireAuth, (req, res, next) => {
  try {
    const { passcode } = z.object({ passcode: z.string().min(8, 'Passcode must be at least 8 characters').max(128) }).parse(req.body);
    const db = getDb();
    const envPasscode = !isPlaceholderValue(process.env.ADMIN_BOOTSTRAP_PASSCODE)
      ? String(process.env.ADMIN_BOOTSTRAP_PASSCODE).trim()
      : null;

    if (envPasscode) {
      if (!verifyConstantTimeSecret(passcode.trim(), envPasscode)) {
        return res.status(403).json({ error: 'Invalid administrator passcode.' });
      }
      req.user.role = 'admin';
      persist();
      const token = signSessionToken({ sub: req.user.id, role: 'admin', demo: req.isDemoMode });
      return res.json({ user: sanitizePublicUser(req.user), token, message: 'Admin privileges verified.' });
    }

    // First-run admin claim when env secret is unset
    if (!db.admin_config?.claimed_passcode_hash) {
      db.admin_config = { claimed_passcode_hash: hashPassword(passcode) };
      req.user.role = 'admin';
      persist();
      const token = signSessionToken({ sub: req.user.id, role: 'admin', demo: req.isDemoMode });
      return res.json({
        user: sanitizePublicUser(req.user),
        token,
        message: 'First-run admin passcode claimed and stored securely.',
      });
    }

    if (!verifyPassword(passcode, db.admin_config.claimed_passcode_hash)) {
      return res.status(403).json({ error: 'Invalid administrator passcode.' });
    }

    req.user.role = 'admin';
    persist();
    const token = signSessionToken({ sub: req.user.id, role: 'admin', demo: req.isDemoMode });
    return res.json({ user: sanitizePublicUser(req.user), token, message: 'Admin access granted.' });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  const integration = getIntegrationStatus();
  return res.json({
    user: sanitizePublicUser(req.user),
    mode: req.isDemoMode ? 'demo' : 'live',
    isDemoUser: req.isDemoUser,
    useDemoAi: req.useDemoAi,
    ...integration,
  });
});

router.put('/profile', requireAuth, async (req, res, next) => {
  try {
    const parsed = profileUpdateSchema.parse(req.body);
    const { generate_initial_plan, ...updates } = parsed;
    Object.assign(req.user, updates, { updated_at: new Date().toISOString() });

    let generatedPlan = null;
    const integration = getIntegrationStatus();
    if (generate_initial_plan && (req.useDemoAi || integration.geminiConfigured)) {
      try {
        const db = getDb();
        const planData = await generateStudyPlan({
          targetRole: req.user.target_job_role || 'Full Stack Developer',
          dailyMinutes: req.user.daily_prep_minutes || 45,
          interviewDate: req.user.target_interview_date || '',
          weakTopics: req.user.preferred_interview_category ? [req.user.preferred_interview_category] : [],
          skills: req.user.technical_skills || [],
          demoMode: req.useDemoAi,
        });
        const plan = {
          id: newId(),
          user_id: req.user.id,
          title: planData.title,
          target_role: req.user.target_job_role || 'Full Stack Developer',
          daily_minutes: req.user.daily_prep_minutes || 45,
          interview_date: req.user.target_interview_date || '',
          focus_topics: planData.focus_topics || [],
          plan_source: planData.plan_source,
          created_at: new Date().toISOString(),
        };
        const tasks = (planData.tasks || []).map((t) => ({
          id: newId(),
          study_plan_id: plan.id,
          user_id: req.user.id,
          title: t.title,
          description: t.description || '',
          topic: t.topic || 'General',
          estimated_minutes: t.estimated_minutes || 30,
          scheduled_date: t.scheduled_date || new Date().toISOString().slice(0, 10),
          completed: false,
          completed_at: null,
        }));
        db.study_plans.unshift(plan);
        db.study_tasks = [...tasks, ...db.study_tasks];
        generatedPlan = plan;
      } catch {
        // Non-blocking: onboarding still succeeds even if Gemini call fails
      }
    }

    persist();
    return res.json({ user: sanitizePublicUser(req.user), generatedPlan });
  } catch (err) {
    return next(err);
  }
});

router.delete('/account', requireAuth, (req, res) => {
  if (req.user.is_demo) {
    return res.status(400).json({ error: 'Demo Mode sample account cannot be deleted. Register a personal account to test full data deletion.' });
  }
  deleteUserAccountData(req.user.id);
  return res.json({ message: 'Your account and all associated preparation records have been permanently deleted.' });
});

export default router;
