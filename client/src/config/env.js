/**
 * Frontend environment reader (Vite VITE_* public variables only).
 * Matches client/.env.example:
 *   VITE_SUPABASE_URL
 *   VITE_SUPABASE_PUBLISHABLE_KEY
 *   VITE_API_BASE_URL
 *
 * SECURITY: Never expose GEMINI_API_KEY, SUPABASE_SECRET_KEY, or ADMIN_BOOTSTRAP_PASSCODE here.
 */

const PLACEHOLDER_PATTERNS = [
  /^my_/i,
  /^your[_-]/i,
  /your-project\.supabase\.co/i,
  /^replace[_-]?me/i,
  /^placeholder/i,
];

function cleanEnvValue(value) {
  if (value === undefined || value === null) return '';
  const trimmed = String(value).trim();
  if (!trimmed || PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return '';
  }
  return trimmed;
}

const parsedOtpLength = Number(import.meta.env.VITE_SUPABASE_OTP_LENGTH);
const otpLength =
  Number.isInteger(parsedOtpLength) && parsedOtpLength >= 6 && parsedOtpLength <= 8
    ? parsedOtpLength
    : 6;

export const FRONTEND_ENV = {
  apiBaseUrl: cleanEnvValue(import.meta.env.VITE_API_BASE_URL),
  supabaseUrl: cleanEnvValue(import.meta.env.VITE_SUPABASE_URL),
  supabasePublishableKey: cleanEnvValue(
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
  ),
  otpLength,
};
