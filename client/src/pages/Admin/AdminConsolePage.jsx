import React, { useEffect, useState } from 'react';
import { ShieldCheck, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Button,
  Surface,
  PageHeader,
  LoadingSkeleton,
  Modal,
  ConfirmDialog,
} from '../../components/ui/UiKit.jsx';

export default function AdminConsolePage() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const [qForm, setQForm] = useState({
    question_text: '',
    topic: '',
    category: 'Technical',
    difficulty: 'Intermediate',
    target_role: 'Full Stack Developer',
    company_tag: '',
    source_label: 'Curated Practice',
    expectedPointsText: '',
  });

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/admin/stats');
      setStats(res.stats);
      setUsers(res.users || []);
      setQuestions(res.questions || []);
    } catch (err) {
      toast.error(err.message || 'Admin authorization required.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleToggleRole = async (u) => {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    try {
      const res = await apiRequest(`/api/admin/users/${u.id}/role`, {
        method: 'PUT',
        body: { role: nextRole },
      });
      setUsers((prev) => prev.map((item) => (item.id === u.id ? res.user : item)));
      toast.success(`Updated ${u.full_name} role to ${nextRole}.`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateQuestion = async (e) => {
    e.preventDefault();
    const expected_points = qForm.expectedPointsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (qForm.question_text.trim().length < 10 || expected_points.length === 0) {
      toast.error('Provide a question (min 10 chars) and at least one expected rubric point.');
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest('/api/admin/questions', {
        method: 'POST',
        body: {
          question_text: qForm.question_text.trim(),
          topic: qForm.topic.trim() || 'General',
          category: qForm.category,
          difficulty: qForm.difficulty,
          target_role: qForm.target_role.trim(),
          company_tag: qForm.company_tag.trim() || null,
          source_label: qForm.source_label,
          expected_points,
        },
      });
      setQuestions((prev) => [res.question, ...prev]);
      setModalOpen(false);
      setQForm({
        question_text: '',
        topic: '',
        category: 'Technical',
        difficulty: 'Intermediate',
        target_role: 'Full Stack Developer',
        company_tag: '',
        source_label: 'Curated Practice',
        expectedPointsText: '',
      });
      toast.success('Question added to curated bank.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuestion = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/admin/questions/${deleteTarget.id}`, { method: 'DELETE' });
      setQuestions((prev) => prev.filter((q) => q.id !== deleteTarget.id));
      toast.success('Question removed from bank.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleteTarget(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Admin Console" />
        <Surface className="p-6"><LoadingSkeleton rows={6} /></Surface>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Admin Console"
        subtitle="Server-verified administrator controls for platform statistics, user role management, and question bank curation."
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            Add Question to Bank
          </Button>
        }
      />

      {/* System KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Surface className="p-4">
          <div className="text-xs text-slate-500">Registered Users</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900">{stats?.totalUsers || 0}</div>
        </Surface>
        <Surface className="p-4">
          <div className="text-xs text-slate-500">Total Interviews</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900">{stats?.totalInterviews || 0}</div>
        </Surface>
        <Surface className="p-4">
          <div className="text-xs text-slate-500">Avg Platform Score</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-indigo-700">{stats?.averagePlatformScore || 0}%</div>
        </Surface>
        <Surface className="p-4">
          <div className="text-xs text-slate-500">Resumes Analyzed</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900">{stats?.totalResumesAnalyzed || 0}</div>
        </Surface>
        <Surface className="p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-500">Question Bank</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-700">{questions.length}</div>
        </Surface>
      </div>

      {/* User Directory */}
      <Surface className="p-6">
        <div className="flex items-center gap-2 pb-4 border-b border-slate-200">
          <ShieldCheck className="w-4 h-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">User Management</h2>
        </div>
        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-2.5 pr-4">Name & Email</th>
                <th className="py-2.5 px-4">Target Role</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-slate-900">{u.full_name}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700">{u.target_job_role || '—'}</td>
                  <td className="py-3 px-4 text-xs font-semibold text-indigo-700">{u.role}</td>
                  <td className="py-3 pl-4 text-right">
                    <Button size="sm" variant="secondary" onClick={() => handleToggleRole(u)}>
                      {u.role === 'admin' ? 'Set as User' : 'Promote Admin'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Surface>

      {/* Question Bank Management */}
      <Surface className="p-6">
        <h2 className="text-base font-semibold text-slate-900 pb-4 border-b border-slate-200">
          Curated Question Bank ({questions.length})
        </h2>
        <div className="divide-y divide-slate-100 mt-1">
          {questions.map((q) => (
            <div key={q.id} className="py-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs text-slate-500">
                  <strong className="text-indigo-700">{q.category}</strong> · {q.topic} · {q.difficulty} · {q.target_role}
                  {q.company_tag ? ` · ${q.company_tag}` : ''} · {q.source_label}
                </div>
                <p className="mt-1 text-sm font-medium text-slate-900">{q.question_text}</p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(q)}
                aria-label="Delete question"
                className="p-1.5 text-slate-400 hover:text-red-600 shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </Surface>

      <Modal open={modalOpen} title="Add Curated Question" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreateQuestion} className="space-y-4">
          <div>
            <label htmlFor="aq-text" className="block text-xs font-semibold text-slate-700 mb-1">Question Prompt</label>
            <textarea
              id="aq-text"
              rows={3}
              required
              value={qForm.question_text}
              onChange={(e) => setQForm({ ...qForm, question_text: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="aq-topic" className="block text-xs font-semibold text-slate-700 mb-1">Topic</label>
              <input
                id="aq-topic"
                type="text"
                required
                value={qForm.topic}
                onChange={(e) => setQForm({ ...qForm, topic: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="aq-cat" className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                id="aq-cat"
                value={qForm.category}
                onChange={(e) => setQForm({ ...qForm, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option>Technical</option>
                <option>HR</option>
                <option>Behavioral</option>
                <option>Coding</option>
                <option>Aptitude</option>
                <option>System Design</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="aq-diff" className="block text-xs font-semibold text-slate-700 mb-1">Difficulty</label>
              <select
                id="aq-diff"
                value={qForm.difficulty}
                onChange={(e) => setQForm({ ...qForm, difficulty: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </div>
            <div>
              <label htmlFor="aq-role" className="block text-xs font-semibold text-slate-700 mb-1">Target Role</label>
              <input
                id="aq-role"
                type="text"
                value={qForm.target_role}
                onChange={(e) => setQForm({ ...qForm, target_role: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="aq-company" className="block text-xs font-semibold text-slate-700 mb-1">Company Tag (opt)</label>
              <input
                id="aq-company"
                type="text"
                value={qForm.company_tag}
                onChange={(e) => setQForm({ ...qForm, company_tag: e.target.value })}
                placeholder="e.g., Google"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label htmlFor="aq-points" className="block text-xs font-semibold text-slate-700 mb-1">
              Expected Answer Rubric Points (one per line)
            </label>
            <textarea
              id="aq-points"
              rows={3}
              required
              value={qForm.expectedPointsText}
              onChange={(e) => setQForm({ ...qForm, expectedPointsText: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Add Question'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Bank Question?"
        message="Remove this question permanently from the platform question bank?"
        confirmLabel="Delete"
        onConfirm={handleDeleteQuestion}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
