import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, setApiCredentials } from '../services/api.js';
import { isFrontendSupabaseConfigured, getSupabaseBrowserClient } from '../config/supabase.js';

const AuthContext = createContext(null);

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
    if (supa && serverStatus.supabaseConfigured) {
      const { data, error } = await supa.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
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
  }, [serverStatus.supabaseConfigured]);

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
    const supa = getSupabaseBrowserClient();
    if (supa && serverStatus.supabaseConfigured) {
      const { data, error } = await supa.auth.signUp({
        email,
        password,
        options: { data: { full_name } },
      });
      if (error) throw new Error(error.message);
      const accessToken = data.session?.access_token;
      if (!accessToken) {
        throw new Error('Account created! Please check your email to confirm your address before signing in.');
      }
      setApiCredentials({ token: accessToken, mode: 'live' });
      const me = await apiRequest('/api/auth/me');
      setToken(accessToken);
      setUser(me.user);
      setMode('live');
      return { token: accessToken, user: me.user, mode: 'live' };
    }

    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { full_name, email, password },
    });
    setApiCredentials({ token: res.token, mode: 'live' });
    setToken(res.token);
    setUser(res.user);
    setMode('live');
    return res;
  }, [serverStatus.supabaseConfigured]);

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
