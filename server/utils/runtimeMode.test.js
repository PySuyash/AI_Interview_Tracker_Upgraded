import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPlaceholderValue,
  isSupabaseEnvConfigured,
  isGeminiEnvConfigured,
  getConfiguredGeminiModel,
  DEFAULT_GEMINI_MODEL,
  getIntegrationStatus,
  shouldUseDemoAi,
} from '../config/runtimeMode.js';
import { getSupabaseConfig, isSupabaseConfigured } from '../config/supabase.js';

test('missing environment variables report unconfigured status without silently substituting mock AI in Live Mode', () => {
  const emptyEnv = {};
  const status = getIntegrationStatus(emptyEnv);

  assert.equal(status.supabaseConfigured, false);
  assert.equal(status.geminiConfigured, false);
  assert.equal(status.liveReady, false);
  assert.equal(status.storageDriver, 'local-dev-store');
  assert.equal(status.aiDriver, 'unconfigured');
  assert.equal(status.geminiModel, DEFAULT_GEMINI_MODEL);
  assert.deepEqual(status.missingServices, ['Supabase', 'Gemini AI']);

  // Strict 3-state separation: Live Mode NEVER silently substitutes mock AI
  assert.equal(shouldUseDemoAi(false), false);
  assert.equal(shouldUseDemoAi(true), true);
});

test('placeholder example credentials are treated as unconfigured', () => {
  const placeholderEnv = {
    GEMINI_API_KEY: 'MY_GEMINI_API_KEY',
    GEMINI_MODEL: 'your_gemini_model',
    SUPABASE_URL: 'https://your-project.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'your_supabase_publishable_key',
    SUPABASE_SECRET_KEY: 'your_supabase_secret_key',
  };

  assert.equal(isPlaceholderValue('MY_GEMINI_API_KEY'), true);
  assert.equal(isPlaceholderValue('https://your-project.supabase.co'), true);
  assert.equal(isGeminiEnvConfigured(placeholderEnv), false);
  assert.equal(isSupabaseEnvConfigured(placeholderEnv), false);
  assert.equal(isSupabaseConfigured(placeholderEnv), false);
  assert.equal(getConfiguredGeminiModel(placeholderEnv), DEFAULT_GEMINI_MODEL);

  const supaCfg = getSupabaseConfig(placeholderEnv);
  assert.equal(supaCfg.configured, false);
  assert.equal(supaCfg.url, null);
  assert.equal(supaCfg.publishableKey, null);
});

test('valid credentials with SUPABASE_PUBLISHABLE_KEY and GEMINI_MODEL enable Live Mode while keeping Demo isolated', () => {
  const liveEnv = {
    GEMINI_API_KEY: 'AIzaSyRealKeyExample123456',
    GEMINI_MODEL: 'gemini-2.5-flash',
    SUPABASE_URL: 'https://abc123prod.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_valid_token_123',
    SUPABASE_SECRET_KEY: 'sb_secret_valid_token_456',
  };

  const status = getIntegrationStatus(liveEnv);
  assert.equal(status.supabaseConfigured, true);
  assert.equal(status.geminiConfigured, true);
  assert.equal(status.liveReady, true);
  assert.equal(status.geminiModel, 'gemini-2.5-flash');
  assert.equal(status.storageDriver, 'supabase');
  assert.equal(status.aiDriver, 'gemini');
  assert.deepEqual(status.missingServices, []);
  assert.equal(shouldUseDemoAi(false), false);
  assert.equal(shouldUseDemoAi(true), true);
});
