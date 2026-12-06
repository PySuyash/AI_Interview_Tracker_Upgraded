import { createClient } from '@supabase/supabase-js';
import { FRONTEND_ENV } from './env.js';

let browserSupabaseClient = null;

/**
 * Modular frontend Supabase client.
 * Reads VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.
 * Returns null cleanly when omitted so Public & Demo Mode work without credentials.
 */
export function getSupabaseFrontendConfig() {
  return {
    url: FRONTEND_ENV.supabaseUrl || null,
    publishableKey: FRONTEND_ENV.supabasePublishableKey || null,
    configured: Boolean(FRONTEND_ENV.supabaseUrl && FRONTEND_ENV.supabasePublishableKey),
  };
}

export function isFrontendSupabaseConfigured() {
  return getSupabaseFrontendConfig().configured;
}

export function getSupabaseBrowserClient() {
  const config = getSupabaseFrontendConfig();
  if (!config.configured) return null;

  if (!browserSupabaseClient) {
    browserSupabaseClient = createClient(config.url, config.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return browserSupabaseClient;
}
