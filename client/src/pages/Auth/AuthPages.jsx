import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Shield, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { apiRequest } from '../../services/api.js';
import { Button } from '../../components/ui/UiKit.jsx';

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to AI Interview Tracker
        </Link>
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <div className="font-display font-bold text-lg text-slate-900">{title}</div>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login, adminLogin, enterDemoMode, serverStatus } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [loginTab, setLoginTab] = useState('candidate');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [error, setError] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setUnverifiedEmail('');
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await login({ email, password });
      toast.success(`Welcome back, ${res.user.full_name}.`);
      navigate(res.user.role === 'admin' ? '/admin' : res.user.onboarding_completed ? '/dashboard' : '/onboarding');
    } catch (err) {
      setError(err.message || 'Sign in failed.');
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(email.trim().toLowerCase());
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!adminPasscode.trim()) {
      setError('Please enter your administrator passcode.');
      return;
    }
    setLoading(true);
    try {
      const res = await adminLogin({ email: adminEmail, passcode: adminPasscode });
      toast.success(`Signed in as Admin (${res.user.email}).`);
      navigate('/admin');
    } catch (err) {
      setError(err.message || 'Administrator sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async (role = 'user') => {
    setLoading(true);
    try {
      await enterDemoMode(role);
      toast.success(role === 'admin' ? 'Entered Demo Admin session.' : 'Entered Demo Mode workspace.');
      navigate(role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.message || 'Unable to launch Demo Mode.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={loginTab === 'admin' ? 'Administrator Sign In' : 'Sign in to your account'}
      subtitle={
        loginTab === 'admin'
          ? 'Sign in directly to the Admin Console using your server ADMIN_BOOTSTRAP_PASSCODE.'
          : 'Access your private mock interviews, resume analyses, and job applications.'
      }
    >
      <div className="mb-5 grid grid-cols-2 p-1 rounded-lg bg-slate-100 border border-slate-200" role="tablist" aria-label="Sign in role">
        <button
          type="button"
          role="tab"
          aria-selected={loginTab === 'candidate'}
          onClick={() => {
            setLoginTab('candidate');
            setError('');
          }}
          className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
            loginTab === 'candidate'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Candidate Login
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={loginTab === 'admin'}
          onClick={() => {
            setLoginTab('admin');
            setError('');
          }}
          className={`py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 ${
            loginTab === 'admin'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          Admin Login
        </button>
      </div>

      {!serverStatus.liveReady && loginTab === 'candidate' && (
        <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
          <strong>Configuration notice:</strong>{' '}
          {serverStatus.missingServices?.length
            ? `${serverStatus.missingServices.join(' and ')} credentials are not configured yet in server/.env.`
            : 'External credentials are not fully configured.'}{' '}
          You can click <strong>Try Demo</strong> below to explore sample data, or sign in to a local personal account.
        </div>
      )}

      {loginTab === 'candidate' ? (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 space-y-2">
              <p>{error}</p>
              {unverifiedEmail && (
                <button
                  type="button"
                  onClick={() => navigate('/verify-email', { state: { email: unverifiedEmail } })}
                  className="inline-flex items-center font-semibold text-indigo-700 hover:underline"
                >
                  Verify Email &amp; Resend Code →
                </button>
              )}
            </div>
          )}
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleAdminSubmit} className="space-y-4" noValidate>
          <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 leading-relaxed">
            {serverStatus.adminEnvConfigured
              ? 'Enter the ADMIN_BOOTSTRAP_PASSCODE from your .env or server/.env file. No separate pre-registered admin email is required.'
              : serverStatus.adminClaimed
                ? 'Enter your claimed administrator passcode to open the Admin Console.'
                : 'First-run setup: enter a new passcode (min 8 characters) to create your administrator login.'}
          </div>
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="admin-login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Admin Email <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="admin-login-email"
              type="email"
              autoComplete="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@yourdomain.com (optional)"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="admin-login-passcode" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Admin Passcode
            </label>
            <input
              id="admin-login-passcode"
              type="password"
              required
              autoComplete="current-password"
              value={adminPasscode}
              onChange={(e) => setAdminPasscode(e.target.value)}
              placeholder="Enter ADMIN_BOOTSTRAP_PASSCODE"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <Button type="submit" disabled={loading} className="w-full">
            <Shield className="w-4 h-4" />
            {loading ? 'Verifying...' : 'Sign In as Admin'}
          </Button>
        </form>
      )}

      <div className="mt-6 pt-5 border-t border-slate-200 space-y-2.5">
        <div className="text-xs font-medium text-slate-500">
          Or explore with clearly separated Demo Mode (no credentials required):
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => handleDemo('user')} disabled={loading}>
            Demo Candidate
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleDemo('admin')} disabled={loading}>
            <Shield className="w-3.5 h-3.5" />
            Demo Admin
          </Button>
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-slate-600">
        New to AI Interview Tracker?{' '}
        <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-800">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register, enterDemoMode } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const trimmedEmail = email.trim().toLowerCase();
    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please confirm your password.');
      return;
    }

    setLoading(true);
    try {
      const res = await register({ full_name: fullName.trim(), email: trimmedEmail, password });
      if (res?.requiresEmailVerification) {
        toast.success('Verification code sent! Please check your email inbox.');
        navigate('/verify-email', { state: { email: trimmedEmail } });
        return;
      }
      toast.success('Account created! Complete your profile setup.');
      navigate('/onboarding');
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your preparation account"
      subtitle="Start tracking mock interviews, weaknesses, study plans, and job applications."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}
        <div>
          <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Full name
          </label>
          <input
            id="reg-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ananya Deshmukh"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Password (min 8 characters)
          </label>
          <input
            id="reg-password"
            type="password"
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a strong password"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label htmlFor="reg-confirm-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Confirm password
          </label>
          <input
            id="reg-confirm-password"
            type="password"
            required
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <Button type="submit" disabled={loading} className="w-full">
          {loading ? 'Creating account...' : 'Create Account'}
        </Button>
      </form>

      <div className="mt-5 pt-5 border-t border-slate-200">
        <Button
          variant="secondary"
          className="w-full"
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            try {
              await enterDemoMode('user');
              toast.success('Demo Mode started.');
              navigate('/dashboard');
            } finally {
              setLoading(false);
            }
          }}
        >
          Try Interactive Demo Mode First
        </Button>
      </div>

      <p className="mt-6 text-center text-xs text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-800">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setSubmittedMsg(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email address linked to your account to receive reset instructions."
    >
      {submittedMsg ? (
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{submittedMsg}</span>
          </div>
          <Link to="/login" className="block text-center text-sm font-semibold text-indigo-600 hover:text-indigo-800">
            Return to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="fp-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email address
            </label>
            <input
              id="fp-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Sending...' : 'Send Reset Instructions'}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function OnboardingPage() {
  const { user, updateProfile, serverStatus } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    education: user?.education || '',
    experience_level: user?.experience_level || 'Fresher',
    target_job_role: user?.target_job_role || 'Full Stack Developer',
    preferred_interview_category: user?.preferred_interview_category || 'Technical Interview',
    target_interview_date: user?.target_interview_date || '',
    skillsText: (user?.technical_skills || []).join(', '),
    preferred_language: user?.preferred_language || 'English',
    daily_prep_minutes: user?.daily_prep_minutes || 45,
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const technical_skills = form.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await updateProfile({
        full_name: form.full_name.trim() || user?.full_name,
        education: form.education.trim(),
        experience_level: form.experience_level,
        target_job_role: form.target_job_role,
        preferred_interview_category: form.preferred_interview_category,
        target_interview_date: form.target_interview_date,
        technical_skills,
        preferred_language: form.preferred_language,
        daily_prep_minutes: Number(form.daily_prep_minutes) || 45,
        onboarding_completed: true,
        generate_initial_plan: true,
      });
      toast.success(
        res?.generatedPlan
          ? 'Profile saved and personalized 7-day preparation plan generated.'
          : 'Profile preferences saved. Your clean workspace is ready.'
      );
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Complete Your Candidate Profile</h1>
        <p className="mt-1 text-sm text-slate-600">
          Personalize your mock interview questions, difficulty calibration, and daily preparation plan. Your interview history starts completely clean.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ob-name" className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
              <input
                id="ob-name"
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="ob-edu" className="block text-xs font-semibold text-slate-700 mb-1.5">Education</label>
              <input
                id="ob-edu"
                type="text"
                placeholder="e.g., B.Tech Computer Science"
                value={form.education}
                onChange={(e) => setForm({ ...form, education: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ob-exp" className="block text-xs font-semibold text-slate-700 mb-1.5">Experience Level</label>
              <select
                id="ob-exp"
                value={form.experience_level}
                onChange={(e) => setForm({ ...form, experience_level: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option>Student</option>
                <option>Fresher</option>
                <option>Junior (1-2 yrs)</option>
                <option>Mid-Level (3-5 yrs)</option>
                <option>Senior (5+ yrs)</option>
              </select>
            </div>
            <div>
              <label htmlFor="ob-role" className="block text-xs font-semibold text-slate-700 mb-1.5">Target Job Role</label>
              <select
                id="ob-role"
                value={form.target_job_role}
                onChange={(e) => setForm({ ...form, target_job_role: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option>Frontend Developer</option>
                <option>Backend Developer</option>
                <option>Full Stack Developer</option>
                <option>Java Developer</option>
                <option>Python Developer</option>
                <option>Data Analyst</option>
                <option>Software Engineer</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ob-cat" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Preferred Interview Category
              </label>
              <select
                id="ob-cat"
                value={form.preferred_interview_category}
                onChange={(e) => setForm({ ...form, preferred_interview_category: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option>Technical Interview</option>
                <option>Coding Interview</option>
                <option>Behavioral Interview</option>
                <option>HR Interview</option>
                <option>Resume-Based Interview</option>
                <option>Company-Specific Practice</option>
              </select>
            </div>
            <div>
              <label htmlFor="ob-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Target Interview Date (optional)
              </label>
              <input
                id="ob-date"
                type="date"
                value={form.target_interview_date}
                onChange={(e) => setForm({ ...form, target_interview_date: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ob-skills" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Technical Skills (comma-separated)
            </label>
            <input
              id="ob-skills"
              type="text"
              placeholder="JavaScript, React, TypeScript, HTML, CSS, Data Structures"
              value={form.skillsText}
              onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ob-lang" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Preferred Interview Language
              </label>
              <input
                id="ob-lang"
                type="text"
                value={form.preferred_language}
                onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="ob-time" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Daily Preparation Time (minutes)
              </label>
              <input
                id="ob-time"
                type="number"
                min={15}
                max={360}
                value={form.daily_prep_minutes}
                onChange={(e) => setForm({ ...form, daily_prep_minutes: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              {serverStatus.geminiConfigured
                ? 'Gemini AI will generate your initial 7-day study plan upon saving.'
                : 'You can generate a Gemini AI study plan anytime after configuring GEMINI_API_KEY.'}
            </span>
            <div className="flex items-center gap-3">
              <Button variant="secondary" onClick={() => navigate('/dashboard')}>
                Skip for Now
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Personalizing Workspace...' : 'Save & Enter Dashboard'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
