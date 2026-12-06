/**
 * Pure utilities for email OTP resend cooldown/rate-limiting and
 * Supabase Auth OTP error classification.
 */

export const OTP_RESEND_COOLDOWN_SECONDS = 30;
export const OTP_MAX_RESENDS_PER_WINDOW = 5;
export const OTP_RATE_WINDOW_MS = 15 * 60 * 1000;

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidOtpCode(code, expectedLength = 6) {
  const cleaned = String(code || '').trim();
  const minLen = Math.min(6, expectedLength);
  const maxLen = Math.max(8, expectedLength);
  return new RegExp(`^\\d{${minLen},${maxLen}}$`).test(cleaned);
}

/**
 * In-memory per-email resend rate limiter to backstop Supabase's own
 * email send limits and enforce a 30-second cooldown + 15-minute burst cap.
 */
export function createOtpResendRateLimiter({
  cooldownSeconds = OTP_RESEND_COOLDOWN_SECONDS,
  maxAttempts = OTP_MAX_RESENDS_PER_WINDOW,
  windowMs = OTP_RATE_WINDOW_MS,
} = {}) {
  const history = new Map();
  const cooldownMs = cooldownSeconds * 1000;

  function prune(emailKey, now) {
    const timestamps = history.get(emailKey) || [];
    const active = timestamps.filter((ts) => now - ts < windowMs);
    if (active.length === 0) {
      history.delete(emailKey);
    } else {
      history.set(emailKey, active);
    }
    return active;
  }

  return {
    checkAndRecord(email, now = Date.now()) {
      const key = normalizeEmail(email);
      if (!key) {
        return { allowed: false, reason: 'invalid_email', retryAfterSeconds: 0 };
      }

      const active = prune(key, now);
      if (active.length > 0) {
        const lastSent = active[active.length - 1];
        const elapsed = now - lastSent;
        if (elapsed < cooldownMs) {
          return {
            allowed: false,
            reason: 'cooldown',
            retryAfterSeconds: Math.max(1, Math.ceil((cooldownMs - elapsed) / 1000)),
          };
        }
      }

      if (active.length >= maxAttempts) {
        const oldest = active[0];
        return {
          allowed: false,
          reason: 'window_limit',
          retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
        };
      }

      active.push(now);
      history.set(key, active);
      return {
        allowed: true,
        cooldownSeconds,
        remainingInWindow: Math.max(0, maxAttempts - active.length),
        recordedAt: now,
      };
    },

    rollback(email, recordedAt) {
      const key = normalizeEmail(email);
      const existing = history.get(key);
      if (!existing) return;
      const filtered = existing.filter((ts) => ts !== recordedAt);
      if (filtered.length === 0) history.delete(key);
      else history.set(key, filtered);
    },

    reset() {
      history.clear();
    },
  };
}

/**
 * Classifies real Supabase Auth / OTP errors into clear HTTP statuses and messages.
 */
export function classifySupabaseAuthError(error) {
  const rawMessage = String(error?.message || error || '').trim();
  const lower = rawMessage.toLowerCase();
  const code = String(error?.code || '').toLowerCase();
  const status = Number(error?.status || 0);

  if (
    status === 429 ||
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    lower.includes('rate limit') ||
    lower.includes('for security purposes') ||
    lower.includes('too many requests')
  ) {
    const match = rawMessage.match(/(\d+)\s*second/i);
    const retryAfterSeconds = match ? Math.max(1, Number(match[1])) : OTP_RESEND_COOLDOWN_SECONDS;
    return {
      status: 429,
      code: 'OTP_RATE_LIMITED',
      retryAfterSeconds,
      message: `Too many verification requests. Please wait ${retryAfterSeconds} seconds before requesting another code.`,
    };
  }

  if (
    code === 'otp_expired' ||
    (lower.includes('expired') && (lower.includes('token') || lower.includes('otp') || lower.includes('code')))
  ) {
    return {
      status: 400,
      code: 'OTP_EXPIRED',
      message: 'This verification code has expired. Please click "Resend Code" to receive a fresh code.',
    };
  }

  if (
    lower.includes('invalid') &&
    (lower.includes('token') || lower.includes('otp') || lower.includes('code') || lower.includes('verify'))
  ) {
    return {
      status: 400,
      code: 'OTP_INVALID',
      message: 'The verification code you entered is incorrect or expired. Please check your email and try again.',
    };
  }

  if (lower.includes('already confirmed') || lower.includes('already verified')) {
    return {
      status: 400,
      code: 'EMAIL_ALREADY_VERIFIED',
      message: 'This email address is already verified. You can sign in directly.',
    };
  }

  if (lower.includes('already registered') || lower.includes('already exists') || code === 'user_already_exists') {
    return {
      status: 409,
      code: 'EMAIL_ALREADY_REGISTERED',
      message: 'An account with this email address already exists. Please sign in instead.',
    };
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('network') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound') ||
    lower.includes('timeout')
  ) {
    return {
      status: 503,
      code: 'AUTH_NETWORK_ERROR',
      message: 'Unable to reach Supabase authentication right now. Please check your internet connection and try again.',
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 400,
    code: 'OTP_VERIFICATION_ERROR',
    message: rawMessage || 'Email verification request failed. Please try again.',
  };
}
