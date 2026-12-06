import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, setApiCredentials } from '../services/api.js';
import { isFrontendSupabaseConfigured, getSupabaseBrowserClient } from '../config/supabase.js';

const AuthContext = createContext(null);

function mapSupabaseClientError(error) {
  const raw = String(error?.message || error || '').trim();
  const lower = raw.toLowerCase();
  const code = String(error?.code || '').toLowerCase();
  const status = Number(error?.status || 0);

  const err = new Error(raw || 'Authentication request failed. Please try again.');
  if (
    status === 429 ||
    code === 'over_email_send_rate_limit' ||
    lower.includes('rate limit') ||
    lower.includes('for security purposes') ||
    lower.includes('too many requests')
  ) {
    const match = raw.match(/(\d+)\s*second/i);
    err.retryAfterSeconds = match ? Math.max(1, Number(match[1])) : 30;
    err.code = 'OTP_RATE_LIMITED';
    err.message = `Too many verification requests. Please wait ${err.retryAfterSeconds} seconds before trying again.`;
    return err;
  }
  if (code === 'otp_expired' || (lower.includes('expired') && (lower.includes('token') || lower.includes('otp')))) {
    err.code = 'OTP_EXPIRED';
    err.message = 'This verification code has expired. Please click "Resend Code" to receive a fresh code.';
    return err;
  }
  if (lower.includes('invalid') && (lower.includes('token') || lower.includes('otp') || lower.includes('code'))) {
    err.code = 'OTP_INVALID';
    err.message = 'The verification code you entered is incorrect or expired. Please check your email and try again.';
    return err;
  }
  if (lower.includes('email not confirmed') || code === 'email_not_confirmed') {
    err.code = 'EMAIL_NOT_VERIFIED';
    err.message = 'Your email address is not verified yet. Please enter your verification code or request a new one.';
    return err;
  }
  if (lower.includes('already registered') || lower.includes('already exists') || code === 'user_already_exists') {
    err.code = 'EMAIL_ALREADY_REGISTERED';
    err.message = 'An account with this email address already exists. Please sign in instead.';
    return err;
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    err.code = 'AUTH_NETWORK_ERROR';
    err.message = 'Network error while reaching the authentication service. Please check your connection and try again.';
    return err;
  }
  return err;
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState('live');
  const [serverStatus, setServerStatus] = useState({
    geminiConfigured: false,
    supabaseConfigured: false,
    frontendSupabaseConfigured: isFrontendSupabaseConfigured(),
    geminiModel: 'gemini-4-hydrogen',
    liveReady: false,
    missingServices: [],
    adminClaimed: false,
  });
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    setApiCredentials({ token, mode });
  }, [token, mode]);

  const enterDemoMode = useCallback(async (role = 'user') => {
    const res = await apiRequest('/api/auth/demo', {
      method: 'POST',
      body: { role },
    });
    setApiCredentials({ token: res.token, mode: 'demo' });
    setToken(res.token);
    setUser(res.user);
    setMode('demo');
    return res;
  }, []);

  const exitDemoMode = useCallback(() => {
    setApiCredentials({ token: null, mode: 'live' });
    setToken(null);
    setUser(null);
    setMode('live');
  }, []);

  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        const status = await apiRequest('/api/auth/status');
        if (active) {
          setServerStatus({
            ...status,
            frontendSupabaseConfigured: isFrontendSupabaseConfigured(),
          });
        }

        // Only start Demo Mode if explicitly requested via ?demo=1 or ?autostart=1
        const params = new URLSearchParams(window.location.search);
        if (params.get('demo') === '1' || params.get('autostart') === '1') {
          await enterDemoMode(params.get('role') === 'admin' ? 'admin' : 'user');
          return;
        }

        // If Supabase browser auth is configured, restore any active Supabase session cleanly
        const supa = getSupabaseBrowserClient();
        if (supa) {
          const { data } = await supa.auth.getSession();
          const accessToken = data?.session?.access_token;
          if (accessToken && active) {
            setApiCredentials({ token: accessToken, mode: 'live' });
            const me = await apiRequest('/api/auth/me');
            if (active && me?.user) {
              setToken(accessToken);
              setUser(me.user);
              setMode('live');
            }
          }
        }
      } catch {
        // Public landing page remains functional even if status check fails
      } finally {
        if (active) setInitializing(false);
      }
    }
    boot();
    return () => {
      active = false;
    };
  }, [enterDemoMode]);

  const login = useCallback(async ({ email, password }) => {
    const supa = getSupabaseBrowserClient();
    if (supa) {
      const { data, error } = await supa.auth.signInWithPassword({ email, password });
      if (error) {
        const mapped = mapSupabaseClientError(error);
        if (mapped.code === 'EMAIL_NOT_VERIFIED') {
          try {
            window.sessionStorage.setItem('ai_it_pending_verify_email', email.trim().toLowerCase());
          } catch {
            // ignore
          }
        }
        throw mapped;
      }
      if (!data?.user?.email_confirmed_at) {
        const unverifiedErr = new Error(
          'Your email address is not verified yet. Please verify your email before signing in.'
        );
        unverifiedErr.code = 'EMAIL_NOT_VERIFIED';
        try {
          window.sessionStorage.setItem('ai_it_pending_verify_email', email.trim().toLowerCase());
        } catch {
          // ignore
        }
        throw unverifiedErr;
      }
      const accessToken = data.session?.access_token;
      setApiCredentials({ token: accessToken, mode: 'live' });
      const me = await apiRequest('/api/auth/me');
      setToken(accessToken);
      setUser(me.user);
      setMode('live');
      return { token: accessToken, user: me.user, mode: 'live' };
    }

    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setApiCredentials({ token: res.token, mode: 'live' });
    setToken(res.token);
    setUser(res.user);
    setMode('live');
    return res;
  }, []);

  const adminLogin = useCallback(async ({ email, passcode }) => {
    const res = await apiRequest('/api/auth/admin-login', {
      method: 'POST',
      body: { email: email?.trim() || '', passcode },
    });
    setApiCredentials({ token: res.token, mode: 'live' });
    setToken(res.token);
    setUser(res.user);
    setMode('live');
    return res;
  }, []);

  const register = useCallback(async ({ full_name, email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const supa = getSupabaseBrowserClient();
    if (supa) {
      let signUpResult;
      try {
        signUpResult = await supa.auth.signUp({
          email: normalizedEmail,
          password,
          options: { data: { full_name } },
        });
      } catch (networkErr) {
        throw mapSupabaseClientError(networkErr);
      }

      const { data, error } = signUpResult;
      if (error) {
        throw mapSupabaseClientError(error);
      }

      // Supabase returns empty identities when email confirmation is enabled and the email is already registered
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        const dupErr = new Error('An account with this email address already exists. Please sign in instead.');
        dupErr.code = 'EMAIL_ALREADY_REGISTERED';
        throw dupErr;
      }

      const accessToken = data?.session?.access_token;
      const isConfirmed = Boolean(data?.user?.email_confirmed_at);
      if (!accessToken || !isConfirmed) {
        try {
          window.sessionStorage.setItem('ai_it_pending_verify_email', normalizedEmail);
        } catch {
          // ignore
        }
        return {
          requiresEmailVerification: true,
          email: normalizedEmail,
          mode: 'live',
        };
      }

      setApiCredentials({ token: accessToken, mode: 'live' });
      const me = await apiRequest('/api/auth/me');
      setToken(accessToken);
      setUser(me.user);
      setMode('live');
      return { token: accessToken, user: me.user, mode: 'live', requiresEmailVerification: false };
    }

    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { full_name, email: normalizedEmail, password },
    });
    setApiCredentials({ token: res.token, mode: 'live' });
    setToken(res.token);
    setUser(res.user);
    setMode('live');
    return { ...res, requiresEmailVerification: false };
  }, []);

  const verifyEmailOtp = useCallback(async ({ email, token: otpToken }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const supa = getSupabaseBrowserClient();

    if (supa) {
      let verifyResult;
      try {
        verifyResult = await supa.auth.verifyOtp({
          email: normalizedEmail,
          token: otpToken.trim(),
          type: 'signup',
        });
      } catch (networkErr) {
        throw mapSupabaseClientError(networkErr);
      }

      const { data, error } = verifyResult;
      if (error) {
        throw mapSupabaseClientError(error);
      }

      const accessToken = data?.session?.access_token;
      if (!accessToken) {
        const err = new Error('Verification succeeded, but no session was returned. Please sign in with your email and password.');
        err.code = 'OTP_SESSION_MISSING';
        throw err;
      }

      setApiCredentials({ token: accessToken, mode: 'live' });
      let profileUser = null;
      try {
        const me = await apiRequest('/api/auth/me');
        profileUser = me?.user || null;
      } catch {
        profileUser = {
          id: data.user?.id,
          email: data.user?.email || normalizedEmail,
          full_name: data.user?.user_metadata?.full_name || normalizedEmail.split('@')[0],
          role: 'user',
          onboarding_completed: false,
          email_verified: true,
          is_demo: false,
        };
      }

      setToken(accessToken);
      setUser(profileUser);
      setMode('live');
      return { token: accessToken, user: profileUser, mode: 'live' };
    }

    // Fallback to backend Supabase verification route when browser client is not configured
    try {
      const res = await apiRequest('/api/auth/verify-email-otp', {
        method: 'POST',
        body: { email: normalizedEmail, token: otpToken.trim() },
      });
      setApiCredentials({ token: res.token, mode: 'live' });
      setToken(res.token);
      setUser(res.user);
      setMode('live');
      return res;
    } catch (err) {
      if (err?.data?.code) err.code = err.data.code;
      if (err?.data?.retryAfterSeconds) err.retryAfterSeconds = err.data.retryAfterSeconds;
      throw err;
    }
  }, []);

  const resendVerificationOtp = useCallback(
    async (email) => {
      const normalizedEmail = email.trim().toLowerCase();
      const supa = getSupabaseBrowserClient();

      // Prefer backend endpoint when server Supabase is configured so server-side rate limits always run
      if (serverStatus.supabaseConfigured) {
        try {
          return await apiRequest('/api/auth/resend-verification', {
            method: 'POST',
            body: { email: normalizedEmail },
          });
        } catch (err) {
          if (err?.data?.code) err.code = err.data.code;
          if (err?.data?.retryAfterSeconds) err.retryAfterSeconds = err.data.retryAfterSeconds;
          throw err;
        }
      }

      // If only frontend Supabase client is configured, invoke real Supabase resend API directly
      if (supa) {
        let resendResult;
        try {
          resendResult = await supa.auth.resend({
            type: 'signup',
            email: normalizedEmail,
          });
        } catch (networkErr) {
          throw mapSupabaseClientError(networkErr);
        }
        if (resendResult.error) {
          throw mapSupabaseClientError(resendResult.error);
        }
        return {
          message: 'A new verification code has been sent to your email address.',
          email: normalizedEmail,
          cooldownSeconds: 30,
        };
      }

      // Neither backend nor frontend Supabase is configured — call backend so it returns honest 503 error
      try {
        return await apiRequest('/api/auth/resend-verification', {
          method: 'POST',
          body: { email: normalizedEmail },
        });
      } catch (err) {
        if (err?.data?.code) err.code = err.data.code;
        if (err?.data?.retryAfterSeconds) err.retryAfterSeconds = err.data.retryAfterSeconds;
        throw err;
      }
    },
    [serverStatus.supabaseConfigured]
  );

  const refreshUser = useCallback(async () => {
    if (!token) return null;
    const res = await apiRequest('/api/auth/me');
    setUser(res.user);
    return res.user;
  }, [token]);

  const updateProfile = useCallback(async (updates) => {
    const res = await apiRequest('/api/auth/profile', {
      method: 'PUT',
      body: updates,
    });
    setUser(res.user);
    return res;
  }, []);

  const switchMode = useCallback(
    async (targetMode) => {
      if (targetMode === 'demo') {
        await enterDemoMode('user');
        return;
      }
      exitDemoMode();
    },
    [enterDemoMode, exitDemoMode]
  );

  const logout = useCallback(async () => {
    const supa = getSupabaseBrowserClient();
    if (supa) {
      try {
        await supa.auth.signOut();
      } catch {
        // ignore
      }
    }
    setApiCredentials({ token: null, mode: 'live' });
    setToken(null);
    setUser(null);
    setMode('live');
  }, []);

  const isDemoUser = Boolean(user?.is_demo);
  const isDemoMode = mode === 'demo' || isDemoUser;
  const visitorState = !token || !user ? 'unauthenticated' : isDemoUser ? 'demo' : 'authenticated';

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        mode,
        visitorState,
        isAuthenticated: Boolean(token && user),
        isDemoUser,
        isDemoMode,
        serverStatus,
        initializing,
        login,
        adminLogin,
        register,
        verifyEmailOtp,
        resendVerificationOtp,
        enterDemoMode,
        exitDemoMode,
        logout,
        refreshUser,
        updateProfile,
        switchMode,
        setToken,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
