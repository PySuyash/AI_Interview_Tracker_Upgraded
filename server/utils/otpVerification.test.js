import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createOtpResendRateLimiter,
  classifySupabaseAuthError,
  isValidOtpCode,
  OTP_RESEND_COOLDOWN_SECONDS,
} from './otpVerification.js';

test('OTP resend rate limiter enforces 30-second cooldown and 15-minute window cap', () => {
  const limiter = createOtpResendRateLimiter({
    cooldownSeconds: 30,
    maxAttempts: 3,
    windowMs: 15 * 60 * 1000,
  });

  const t0 = 1_700_000_000_000;
  const first = limiter.checkAndRecord('Student@Example.com', t0);
  assert.equal(first.allowed, true);
  assert.equal(first.cooldownSeconds, OTP_RESEND_COOLDOWN_SECONDS);

  // Immediately retrying within 30s must be blocked
  const tooSoon = limiter.checkAndRecord('student@example.com', t0 + 10_000);
  assert.equal(tooSoon.allowed, false);
  assert.equal(tooSoon.reason, 'cooldown');
  assert.equal(tooSoon.retryAfterSeconds, 20);

  // After 31s, second resend succeeds
  const second = limiter.checkAndRecord('student@example.com', t0 + 31_000);
  assert.equal(second.allowed, true);

  // Third resend after another 31s succeeds
  const third = limiter.checkAndRecord('student@example.com', t0 + 62_000);
  assert.equal(third.allowed, true);

  // Fourth resend inside 15m window hits window_limit
  const capped = limiter.checkAndRecord('student@example.com', t0 + 95_000);
  assert.equal(capped.allowed, false);
  assert.equal(capped.reason, 'window_limit');
  assert.ok(capped.retryAfterSeconds > 0);
});

test('classifySupabaseAuthError distinguishes expired OTP, invalid OTP, rate limits, and network failures', () => {
  const expired = classifySupabaseAuthError({ message: 'Token has expired', code: 'otp_expired', status: 403 });
  assert.equal(expired.code, 'OTP_EXPIRED');
  assert.equal(expired.status, 400);

  const invalid = classifySupabaseAuthError({ message: 'Invalid OTP token', status: 400 });
  assert.equal(invalid.code, 'OTP_INVALID');

  const rateLimited = classifySupabaseAuthError({
    message: 'For security purposes, you can only request this after 42 seconds.',
    status: 429,
  });
  assert.equal(rateLimited.code, 'OTP_RATE_LIMITED');
  assert.equal(rateLimited.status, 429);
  assert.equal(rateLimited.retryAfterSeconds, 42);

  const network = classifySupabaseAuthError({ message: 'TypeError: fetch failed' });
  assert.equal(network.code, 'AUTH_NETWORK_ERROR');
  assert.equal(network.status, 503);
});

test('isValidOtpCode validates 6-to-8-digit numeric codes only', () => {
  assert.equal(isValidOtpCode('123456', 6), true);
  assert.equal(isValidOtpCode('12345678', 8), true);
  assert.equal(isValidOtpCode('12345', 6), false);
  assert.equal(isValidOtpCode('12ab56', 6), false);
});
