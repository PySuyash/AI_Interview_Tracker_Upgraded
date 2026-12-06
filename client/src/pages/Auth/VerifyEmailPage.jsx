import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, MailCheck, RefreshCw, ShieldCheck, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { FRONTEND_ENV } from '../../config/env.js';
import { useOtpCooldown } from '../../hooks/useOtpCooldown.js';
import { Button } from '../../components/ui/UiKit.jsx';

const PENDING_EMAIL_KEY = 'ai_it_pending_verify_email';

function getStoredPendingEmail() {
  try {
    return window.sessionStorage.getItem(PENDING_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

function storePendingEmail(email) {
  try {
    if (email) window.sessionStorage.setItem(PENDING_EMAIL_KEY, email);
    else window.sessionStorage.removeItem(PENDING_EMAIL_KEY);
  } catch {
    // ignore storage errors
  }
}

export default function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { verifyEmailOtp, resendVerificationOtp, serverStatus } = useAuth();

  const otpLength = FRONTEND_ENV.otpLength || 6;
  const initialEmail =
    location.state?.email ||
    new URLSearchParams(location.search).get('email') ||
    getStoredPendingEmail();

  const [email, setEmail] = useState(initialEmail);
  const [editingEmail, setEditingEmail] = useState(!initialEmail);
  const [digits, setDigits] = useState(() => Array(otpLength).fill(''));
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [resendMessage, setResendMessage] = useState('');
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);

  const inputRefs = useRef([]);
  const resendLockRef = useRef(false);

  const { secondsLeft, isCoolingDown, formattedTime, startCooldown, clearCooldown } = useOtpCooldown(email, 30);

  useEffect(() => {
    if (email && email.includes('@')) {
      storePendingEmail(email.trim().toLowerCase());
    }
  }, [email]);

  useEffect(() => {
    if (!editingEmail && inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, [editingEmail]);

  const otpValue = digits.join('');
  const isOtpComplete = otpValue.length === otpLength && /^\d+$/.test(otpValue);
  const supabaseReady = Boolean(serverStatus.supabaseConfigured || serverStatus.frontendSupabaseConfigured);

  const handleDigitChange = (index, rawValue) => {
    const cleaned = rawValue.replace(/\D/g, '');
    setError('');
    setErrorCode('');

    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    // Handle multi-character paste/autofill into a single input box
    if (cleaned.length > 1) {
      const next = [...digits];
      for (let i = 0; i < cleaned.length && index + i < otpLength; i += 1) {
        next[index + i] = cleaned[i];
      }
      setDigits(next);
      const nextFocus = Math.min(index + cleaned.length, otpLength - 1);
      inputRefs.current[nextFocus]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned[0];
    setDigits(next);

    if (index < otpLength - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        setDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
      e.preventDefault();
    } else if (e.key === 'ArrowRight' && index < otpLength - 1) {
      inputRefs.current[index + 1]?.focus();
      e.preventDefault();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, otpLength);
    if (!pasted) return;
    const next = Array(otpLength).fill('');
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setDigits(next);
    setError('');
    setErrorCode('');
    const focusIdx = Math.min(pasted.length, otpLength - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    setError('');
    setErrorCode('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setError('Please enter the email address you registered with.');
      setEditingEmail(true);
      return;
    }

    if (!isOtpComplete) {
      setError(`Please enter all ${otpLength} digits of your verification code.`);
      return;
    }

    setVerifying(true);
    try {
      const res = await verifyEmailOtp({ email: normalizedEmail, token: otpValue });
      setVerifiedSuccess(true);
      clearCooldown();
      storePendingEmail('');
      toast.success('Email verified successfully! Redirecting to your workspace...');
      const nextRoute = res?.user?.onboarding_completed ? '/dashboard' : '/onboarding';
      window.setTimeout(() => {
        navigate(nextRoute, { replace: true });
      }, 650);
    } catch (err) {
      setError(err.message || 'Verification failed. Please check the code and try again.');
      setErrorCode(err.code || '');
      if (err.code === 'OTP_RATE_LIMITED' && err.retryAfterSeconds) {
        startCooldown(err.retryAfterSeconds);
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleResendCode = async () => {
    if (resending || isCoolingDown || resendLockRef.current) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setError('Please enter a valid email address before requesting a new verification code.');
      setEditingEmail(true);
      return;
    }

    resendLockRef.current = true;
    setResending(true);
    setError('');
    setErrorCode('');
    setResendMessage('');

    try {
      const res = await resendVerificationOtp(normalizedEmail);
      const cooldown = Number(res?.cooldownSeconds) || 30;
      startCooldown(cooldown);
      setDigits(Array(otpLength).fill(''));
      setResendMessage(res?.message || 'A new verification code has been sent to your email address.');
      toast.success('Verification code resent! Please check your inbox and spam folder.');
      inputRefs.current[0]?.focus();
    } catch (err) {
      const message = err.message || 'Could not resend verification code. Please try again.';
      setError(message);
      setErrorCode(err.code || '');
      if (err.retryAfterSeconds) {
        startCooldown(err.retryAfterSeconds);
      }
      toast.error(message);
    } finally {
      setResending(false);
      resendLockRef.current = false;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-12 px-4 sm:px-6 transition-colors">
      <div className="max-w-md w-full mx-auto">
        <Link
          to="/register"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Sign Up
        </Link>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs">
          <div className="flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/80 dark:border-indigo-800/60 flex items-center justify-center mb-4">
              {verifiedSuccess ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <MailCheck className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
              )}
            </div>

            <h1 className="font-display font-bold text-xl text-slate-900 dark:text-slate-50">
              Verify Your Email Address
            </h1>

            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              We&apos;ve sent a verification code to your email address. Please check your inbox and enter the code below.
            </p>

            {!editingEmail && email ? (
              <div className="mt-4 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {email}
                </span>
                <button
                  type="button"
                  onClick={() => setEditingEmail(true)}
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="mt-4 w-full text-left">
                <label htmlFor="verify-email-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Registration email address
                </label>
                <div className="flex gap-2">
                  <input
                    id="verify-email-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@example.com"
                    className="flex-1 px-3.5 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {email.includes('@') && (
                    <Button type="button" variant="secondary" size="sm" onClick={() => setEditingEmail(false)}>
                      Done
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>

          {!supabaseReady && (
            <div className="mt-5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              <strong>Supabase configuration required for email OTP:</strong> Configure{' '}
              <code className="font-mono">VITE_SUPABASE_URL</code> / <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
              <code className="font-mono">client/.env</code> and <code className="font-mono">SUPABASE_URL</code> /{' '}
              <code className="font-mono">SUPABASE_PUBLISHABLE_KEY</code> in <code className="font-mono">server/.env</code> to send and verify live OTP emails.
            </div>
          )}

          {verifiedSuccess ? (
            <div className="mt-6 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-center">
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                Email verified! Taking you to your workspace...
              </p>
            </div>
          ) : (
            <form onSubmit={handleVerifySubmit} className="mt-6 space-y-5" noValidate>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 text-center mb-3">
                  Enter the {otpLength}-digit verification code below
                </label>

                <div
                  className="flex items-center justify-center gap-2 sm:gap-2.5"
                  onPaste={handlePaste}
                  role="group"
                  aria-label="Email verification code digits"
                >
                  {digits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      maxLength={otpLength}
                      aria-label={`Verification code digit ${idx + 1}`}
                      value={digit}
                      disabled={verifying}
                      onChange={(e) => handleDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                      className={`w-11 h-12 sm:w-12 sm:h-13 text-center font-mono text-lg font-bold rounded-xl border transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        error
                          ? 'border-red-300 dark:border-red-700 bg-red-50/40 dark:bg-red-950/30 text-slate-900 dark:text-slate-100'
                          : digit
                            ? 'border-indigo-400 dark:border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30 text-slate-900 dark:text-slate-50'
                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs text-red-800 dark:text-red-200 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                  <div>
                    <p>{error}</p>
                    {errorCode === 'OTP_EXPIRED' && !isCoolingDown && (
                      <p className="mt-1 font-medium">Use the Resend Code button below to get a fresh OTP.</p>
                    )}
                  </div>
                </div>
              )}

              {resendMessage && !error && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{resendMessage}</span>
                </div>
              )}

              <Button type="submit" disabled={verifying || !isOtpComplete} className="w-full">
                {verifying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying Email...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Verify Email
                  </>
                )}
              </Button>
            </form>
          )}

          {/* Resend Verification Code section */}
          {!verifiedSuccess && (
            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 text-center space-y-2.5">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Didn&apos;t receive the code? Check your spam folder or request a new one.
              </p>

              {isCoolingDown ? (
                <div className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    Resend available in <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{formattedTime}</span>
                  </span>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={resending || isCoolingDown || verifying}
                  onClick={handleResendCode}
                  className="mx-auto"
                >
                  {resending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Sending New Code...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-3.5 h-3.5" />
                      Resend Code
                    </>
                  )}
                </Button>
              )}

              {secondsLeft > 0 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Rate limits protect your inbox from duplicate verification emails.
                </p>
              )}
            </div>
          )}

          <p className="mt-6 text-center text-xs text-slate-600 dark:text-slate-400">
            Already verified your email?{' '}
            <Link to="/login" className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
