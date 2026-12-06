import { z } from 'zod';
import { getSupabaseAnon } from '../config/supabase.js';
import { getDb, persist } from '../database/store.js';
import { sanitizePublicUser } from '../utils/security.js';
import {
  createOtpResendRateLimiter,
  classifySupabaseAuthError,
  normalizeEmail,
  OTP_RESEND_COOLDOWN_SECONDS,
} from '../utils/otpVerification.js';

const resendRateLimiter = createOtpResendRateLimiter();

const resendSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
});

const verifyOtpSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  token: z
    .string()
    .trim()
    .regex(/^\d{6,8}$/, 'Verification code must be 6 to 8 digits.'),
});

/**
 * POST /api/auth/resend-verification
 * Enforces server-side cooldown + burst limits and invokes the real Supabase
 * email OTP resend API (`supabase.auth.resend({ type: 'signup', email })`).
 */
export async function resendVerificationCode(req, res, next) {
  try {
    const { email: rawEmail } = resendSchema.parse(req.body);
    const email = normalizeEmail(rawEmail);

    const supabase = getSupabaseAnon();
    if (!supabase) {
      return res.status(503).json({
        code: 'SUPABASE_NOT_CONFIGURED',
        error:
          'Supabase email authentication is not configured on the backend. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to server/.env to send real verification codes.',
      });
    }

    const rateCheck = resendRateLimiter.checkAndRecord(email);
    if (!rateCheck.allowed) {
      const waitMsg =
        rateCheck.reason === 'cooldown'
          ? `Please wait ${rateCheck.retryAfterSeconds} seconds before requesting another verification code.`
          : `You have reached the verification email limit. Please wait ${Math.ceil(rateCheck.retryAfterSeconds / 60)} minute(s) before trying again.`;
      return res.status(429).json({
        code: 'OTP_RATE_LIMITED',
        retryAfterSeconds: rateCheck.retryAfterSeconds,
        error: waitMsg,
      });
    }

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
    });

    if (error) {
      const classified = classifySupabaseAuthError(error);
      if (classified.code === 'AUTH_NETWORK_ERROR') {
        resendRateLimiter.rollback(email, rateCheck.recordedAt);
      }
      return res.status(classified.status).json({
        code: classified.code,
        retryAfterSeconds: classified.retryAfterSeconds,
        error: classified.message,
      });
    }

    return res.json({
      message: 'A new verification code has been sent to your email address.',
      email,
      cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      remainingInWindow: rateCheck.remainingInWindow,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/verify-email-otp
 * Verifies a signup email OTP directly against Supabase Auth and syncs the
 * verified user profile so the authenticated session can access protected routes.
 */
export async function verifyEmailOtp(req, res, next) {
  try {
    const { email: rawEmail, token: otpCode } = verifyOtpSchema.parse(req.body);
    const email = normalizeEmail(rawEmail);

    const supabase = getSupabaseAnon();
    if (!supabase) {
      return res.status(503).json({
        code: 'SUPABASE_NOT_CONFIGURED',
        error:
          'Supabase email authentication is not configured on the backend. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to server/.env to verify OTP codes.',
      });
    }

    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: otpCode,
      type: 'signup',
    });

    if (error) {
      const classified = classifySupabaseAuthError(error);
      return res.status(classified.status).json({
        code: classified.code,
        retryAfterSeconds: classified.retryAfterSeconds,
        error: classified.message,
      });
    }

    const supaUser = data?.user;
    const accessToken = data?.session?.access_token;
    if (!supaUser || !accessToken) {
      return res.status(400).json({
        code: 'OTP_VERIFICATION_INCOMPLETE',
        error: 'Email verification did not return an active session. Please sign in with your email and password.',
      });
    }

    const db = getDb();
    let profile = db.users.find((u) => u.id === supaUser.id || (u.email.toLowerCase() === email && !u.is_demo));
    if (!profile) {
      profile = {
        id: supaUser.id,
        email,
        password_hash: null,
        full_name: supaUser.user_metadata?.full_name || email.split('@')[0] || 'Candidate',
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
      db.users.push(profile);
    } else {
      profile.email_verified = true;
    }
    persist();

    return res.json({
      token: accessToken,
      refresh_token: data.session?.refresh_token || null,
      user: sanitizePublicUser(profile),
      mode: 'live',
      message: 'Email verified successfully! Welcome to AI Interview Tracker.',
    });
  } catch (err) {
    return next(err);
  }
}
