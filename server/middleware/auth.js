import { verifySessionToken } from '../utils/security.js';
import { verifySupabaseToken, isSupabaseConfigured } from '../config/supabase.js';
import { shouldUseDemoAi } from '../config/runtimeMode.js';
import { getDb, persist } from '../database/store.js';

/**
 * Authenticates requests via Authorization: Bearer <token>.
 * Never trusts user IDs supplied in request body or query params.
 */
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please sign in or enter Demo Mode.' });
    }

    const db = getDb();

    // 1. Try local server-signed HMAC token
    const decoded = verifySessionToken(token);
    if (decoded?.sub) {
      const user = db.users.find((u) => u.id === decoded.sub);
      if (!user) {
        return res.status(401).json({ error: 'Session account no longer exists.' });
      }
      req.user = user;
      req.isDemoUser = Boolean(user.is_demo);
      req.isDemoMode = Boolean(decoded.demo || user.is_demo || req.headers['x-app-mode'] === 'demo');
      req.useDemoAi = shouldUseDemoAi(req.isDemoMode);
      return next();
    }

    // 2. If Supabase Live Mode is configured, verify Supabase JWT
    if (isSupabaseConfigured()) {
      const supaUser = await verifySupabaseToken(token);
      if (supaUser) {
        if (!supaUser.email_confirmed_at) {
          return res.status(403).json({
            code: 'EMAIL_NOT_VERIFIED',
            error: 'Please verify your email address before accessing your workspace.',
          });
        }
        let profile = db.users.find((u) => u.id === supaUser.id);
        if (!profile) {
          profile = {
            id: supaUser.id,
            email: supaUser.email || '',
            password_hash: null,
            full_name: supaUser.user_metadata?.full_name || supaUser.email?.split('@')[0] || 'Candidate',
            role: 'user',
            education: '',
            experience_level: 'Fresher',
            target_job_role: 'Full Stack Developer',
            technical_skills: [],
            preferred_language: 'English',
            daily_prep_minutes: 45,
            onboarding_completed: false,
            is_demo: false,
            email_verified: true,
            created_at: new Date().toISOString(),
          };
          db.users.push(profile);
          persist();
        } else if (!profile.email_verified) {
          profile.email_verified = true;
          persist();
        }
        req.user = profile;
        req.isDemoUser = false;
        req.isDemoMode = req.headers['x-app-mode'] === 'demo';
        req.useDemoAi = shouldUseDemoAi(req.isDemoMode);
        return next();
      }
    }

    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  } catch (err) {
    return next(err);
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator privileges are required for this action.' });
  }
  return next();
}
