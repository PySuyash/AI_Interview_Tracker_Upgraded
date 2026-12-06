/**
 * Centralized runtime environment resolver.
 * Uses the exact environment variable names from server/.env.example
 * (with graceful fallback to legacy aliases for backward compatibility).
 * Never hardcodes secrets or silently substitutes mock AI for Live Mode.
 */

const PLACEHOLDER_PATTERNS = [
  /^my_/i,
  /^your[_-]/i,
  /your-project\.supabase\.co/i,
  /example\.com/i,
  /^replace[_-]?me/i,
  /^changeme/i,
  /^placeholder/i,
];

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

export function isPlaceholderValue(value) {
  if (value === undefined || value === null) return true;
  const trimmed = String(value).trim();
  if (!trimmed) return true;
  return PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function getSupabasePublishableKey(env = process.env) {
  const raw = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY;
  return isPlaceholderValue(raw) ? null : String(raw).trim();
}

export function getSupabaseSecretKey(env = process.env) {
  const raw = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  return isPlaceholderValue(raw) ? null : String(raw).trim();
}

export function isSupabaseEnvConfigured(env = process.env) {
  return !isPlaceholderValue(env.SUPABASE_URL) && Boolean(getSupabasePublishableKey(env));
}

export function isGeminiEnvConfigured(env = process.env) {
  return !isPlaceholderValue(env.GEMINI_API_KEY);
}

export function getConfiguredGeminiModel(env = process.env) {
  const custom = env.GEMINI_MODEL;
  if (!isPlaceholderValue(custom)) {
    return String(custom).trim();
  }
  return DEFAULT_GEMINI_MODEL;
}

export function getIntegrationStatus(env = process.env) {
  const supabaseConfigured = isSupabaseEnvConfigured(env);
  const geminiConfigured = isGeminiEnvConfigured(env);
  const missingServices = [];
  if (!supabaseConfigured) missingServices.push('Supabase');
  if (!geminiConfigured) missingServices.push('Gemini AI');

  return {
    supabaseConfigured,
    geminiConfigured,
    geminiModel: getConfiguredGeminiModel(env),
    liveReady: supabaseConfigured && geminiConfigured,
    missingServices,
    storageDriver: supabaseConfigured ? 'supabase' : 'local-dev-store',
    aiDriver: geminiConfigured ? 'gemini' : 'unconfigured',
  };
}

/**
 * Only explicit Demo Mode sessions may use mock AI services.
 * Live Mode NEVER silently substitutes mock AI evaluations for real Gemini evaluations.
 */
export function shouldUseDemoAi(isExplicitDemoSession = false) {
  return Boolean(isExplicitDemoSession);
}
