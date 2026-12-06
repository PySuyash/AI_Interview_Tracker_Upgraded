import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Trash2, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { apiRequest } from '../../services/api.js';
import { Button, Surface, PageHeader, ConfirmDialog } from '../../components/ui/UiKit.jsx';

export default function SettingsPage() {
  const { user, isDemoMode, serverStatus, updateProfile, logout, setUser, setToken } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    education: user?.education || '',
    experience_level: user?.experience_level || 'Fresher',
    target_job_role: user?.target_job_role || 'Full Stack Developer',
    skillsText: (user?.technical_skills || []).join(', '),
    preferred_language: user?.preferred_language || 'English',
    daily_prep_minutes: user?.daily_prep_minutes || 45,
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [savingPw, setSavingPw] = useState(false);

  const [adminPasscode, setAdminPasscode] = useState('');
  const [claimingAdmin, setClaimingAdmin] = useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({
        full_name: profileForm.full_name.trim(),
        education: profileForm.education.trim(),
        experience_level: profileForm.experience_level,
        target_job_role: profileForm.target_job_role.trim(),
        technical_skills: profileForm.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        preferred_language: profileForm.preferred_language.trim(),
        daily_prep_minutes: Number(profileForm.daily_prep_minutes) || 45,
        onboarding_completed: true,
      });
      toast.success('Profile settings updated.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: pwForm,
      });
      setPwForm({ currentPassword: '', newPassword: '' });
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPw(false);
    }
  };

  const handleClaimAdmin = async (e) => {
    e.preventDefault();
    if (adminPasscode.length < 8) {
      toast.error('Enter an administrator passcode of at least 8 characters.');
      return;
    }
    setClaimingAdmin(true);
    try {
      const res = await apiRequest('/api/auth/claim-admin', {
        method: 'POST',
        body: { passcode: adminPasscode },
      });
      if (res.token) setToken(res.token);
      if (res.user) setUser(res.user);
      setAdminPasscode('');
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setClaimingAdmin(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await apiRequest('/api/auth/account', { method: 'DELETE' });
      toast.success('Your account and all preparation data have been deleted.');
      logout();
      navigate('/');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
      setDeleteDialogOpen(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Profile & Workspace Settings"
        subtitle="Manage your candidate preferences, authentication security, administrator verification, and account data controls."
      />

      <Surface className="p-6">
        <h2 className="text-base font-semibold text-slate-900 pb-4 border-b border-slate-200">
          Candidate Profile & Preferences
        </h2>
        <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-name" className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                id="set-name"
                type="text"
                required
                value={profileForm.full_name}
                onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="set-edu" className="block text-xs font-semibold text-slate-700 mb-1">Education</label>
              <input
                id="set-edu"
                type="text"
                value={profileForm.education}
                onChange={(e) => setProfileForm({ ...profileForm, education: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-exp" className="block text-xs font-semibold text-slate-700 mb-1">Experience Level</label>
              <select
                id="set-exp"
                value={profileForm.experience_level}
                onChange={(e) => setProfileForm({ ...profileForm, experience_level: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option>Student</option>
                <option>Fresher</option>
                <option>Junior (1-2 yrs)</option>
                <option>Mid-Level (3-5 yrs)</option>
                <option>Senior (5+ yrs)</option>
              </select>
            </div>
            <div>
              <label htmlFor="set-role" className="block text-xs font-semibold text-slate-700 mb-1">Target Job Role</label>
              <input
                id="set-role"
                type="text"
                required
                value={profileForm.target_job_role}
                onChange={(e) => setProfileForm({ ...profileForm, target_job_role: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="set-skills" className="block text-xs font-semibold text-slate-700 mb-1">
              Technical Skills (comma-separated)
            </label>
            <input
              id="set-skills"
              type="text"
              value={profileForm.skillsText}
              onChange={(e) => setProfileForm({ ...profileForm, skillsText: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-lang" className="block text-xs font-semibold text-slate-700 mb-1">Preferred Language</label>
              <input
                id="set-lang"
                type="text"
                value={profileForm.preferred_language}
                onChange={(e) => setProfileForm({ ...profileForm, preferred_language: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="set-mins" className="block text-xs font-semibold text-slate-700 mb-1">Daily Prep Time (minutes)</label>
              <input
                id="set-mins"
                type="number"
                min={15}
                max={360}
                value={profileForm.daily_prep_minutes}
                onChange={(e) => setProfileForm({ ...profileForm, daily_prep_minutes: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="submit" disabled={savingProfile}>
              <Save className="w-4 h-4" />
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </Button>
          </div>
        </form>
      </Surface>

      {/* Security & Password */}
      {!isDemoMode && (
        <Surface className="p-6">
          <h2 className="text-base font-semibold text-slate-900 pb-4 border-b border-slate-200">
            Update Password
          </h2>
          <form onSubmit={handleChangePassword} className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pw-curr" className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
              <input
                id="pw-curr"
                type="password"
                required
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="pw-new" className="block text-xs font-semibold text-slate-700 mb-1">New Password (min 8 chars)</label>
              <input
                id="pw-new"
                type="password"
                required
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" variant="secondary" disabled={savingPw}>
                {savingPw ? 'Updating...' : 'Change Password'}
              </Button>
            </div>
          </form>
        </Surface>
      )}

      {/* Server-Verified Admin Role Access */}
      {user?.role !== 'admin' && (
        <Surface className="p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h2 className="text-base font-semibold text-slate-900">Administrator Access</h2>
              <p className="text-xs text-slate-600 mt-1">
                {serverStatus.adminClaimed
                  ? 'Verify the server-configured administrator passcode to unlock the Admin Console.'
                  : 'First-run setup: choose an administrator passcode (min 8 characters) to claim the Admin Console for this instance.'}
              </p>
              <form onSubmit={handleClaimAdmin} className="mt-4 flex flex-wrap items-center gap-3">
                <input
                  type="password"
                  aria-label="Administrator passcode"
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  placeholder="Enter admin passcode (min 8 chars)"
                  className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg w-64"
                />
                <Button type="submit" variant="secondary" disabled={claimingAdmin}>
                  {claimingAdmin ? 'Verifying...' : serverStatus.adminClaimed ? 'Verify Admin Access' : 'Claim Admin Access'}
                </Button>
              </form>
            </div>
          </div>
        </Surface>
      )}

      {/* Permanent Account Deletion */}
      <Surface className="p-6 border-red-200">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-red-900">Delete Account & All Preparation Data</h2>
            <p className="text-xs text-slate-600 mt-1">
              Permanently deletes your profile, uploaded resumes, interview evaluations, study plans, applications, and reflections.
            </p>
          </div>
          <Button
            variant="danger"
            disabled={isDemoMode}
            onClick={() => setDeleteDialogOpen(true)}
            title={isDemoMode ? 'Disabled for shared Demo Mode profile' : undefined}
          >
            <Trash2 className="w-4 h-4" />
            Delete Account
          </Button>
        </div>
      </Surface>

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Permanently Delete Your Account?"
        message="This removes all resumes, mock interviews, study plans, and job applications permanently. This action cannot be reversed."
        confirmLabel="Yes, Delete Everything"
        loading={deleting}
        onConfirm={handleDeleteAccount}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </div>
  );
}
