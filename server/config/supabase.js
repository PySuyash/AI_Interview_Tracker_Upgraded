import { createClient } from '@supabase/supabase-js';
import {
  isPlaceholderValue,
  isSupabaseEnvConfigured,
  getSupabasePublishableKey,
  getSupabaseSecretKey,
} from './runtimeMode.js';

let supabaseAdmin = null;
let supabasePublic = null;

/**
 * Reads Supabase credentials strictly from server environment variables:
 * SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY.
 * Returns null clients safely when unconfigured so public & Demo Mode never crash.
 */
export function getSupabaseConfig(env = process.env) {
  const url = !isPlaceholderValue(env.SUPABASE_URL) ? String(env.SUPABASE_URL).trim() : null;
  const publishableKey = getSupabasePublishableKey(env);
  const secretKey = getSupabaseSecretKey(env);

  return {
    url,
    publishableKey,
    secretKey,
    configured: Boolean(url && publishableKey),
  };
}

export function isSupabaseConfigured(env = process.env) {
  return isSupabaseEnvConfigured(env);
}

/**
 * Privileged backend-only Supabase client (uses SUPABASE_SECRET_KEY).
 * Never exposed to frontend code.
 */
export function getSupabaseAdmin() {
  const config = getSupabaseConfig();
  if (!config.configured) return null;

  if (!supabaseAdmin) {
    const key = config.secretKey || config.publishableKey;
    supabaseAdmin = createClient(config.url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return supabaseAdmin;
}

/**
 * Public/publishable Supabase client for verifying user JWTs.
 */
export function getSupabaseAnon() {
  const config = getSupabaseConfig();
  if (!config.configured) return null;

  if (!supabasePublic) {
    supabasePublic = createClient(config.url, config.publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return supabasePublic;
}

export async function verifySupabaseToken(token) {
  const client = getSupabaseAnon();
  if (!client || !token) return null;
  try {
    const { data, error } = await client.auth.getUser(token);
    if (error || !data?.user) return null;
    return data.user;
  } catch {
    return null;
  }
}

/**
 * Uploads a candidate's PDF resume into the private Supabase Storage `resumes` bucket
 * when Supabase credentials are configured. Returns storage metadata or null if local mode.
 */
export async function uploadResumeToSupabaseStorage({ userId, fileName, buffer }) {
  const admin = getSupabaseAdmin();
  if (!admin || !buffer) return null;
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${userId}/${Date.now()}_${safeName}`;
  const { error } = await admin.storage.from('resumes').upload(storagePath, buffer, {
    contentType: 'application/pdf',
    upsert: false,
  });
  if (error) {
    throw new Error(`Supabase Storage upload failed: ${error.message}`);
  }
  return { storagePath, bucket: 'resumes' };
}

export async function deleteResumeFromSupabaseStorage(storagePath) {
  const admin = getSupabaseAdmin();
  if (!admin || !storagePath || storagePath.startsWith('local/')) return;
  try {
    await admin.storage.from('resumes').remove([storagePath]);
  } catch {
    // Non-fatal cleanup
  }
}

export function resetSupabaseClientsForTests() {
  supabaseAdmin = null;
  supabasePublic = null;
}
