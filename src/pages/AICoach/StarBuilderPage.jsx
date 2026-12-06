import React, { useEffect, useState } from 'react';
import { Star, Trash2, Sparkles } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Button,
  Surface,
  PageHeader,
  LoadingSkeleton,
  EmptyState,
  ConfirmDialog,
} from '../../components/ui/UiKit.jsx';

const STAR_PROMPTS = [
  'Tell me about a time you resolved a technical disagreement with a teammate.',
  'Describe a major bug or performance bottleneck you diagnosed under a tight deadline.',
  'Share an example of when you took ownership of an ambiguous project requirement.',
  'Tell me about a mistake you made in production or a project and what you changed afterward.',
];

export default function StarBuilderPage() {
  const toast = useToast();
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    question: STAR_PROMPTS[0],
    situation: '',
    task: '',
    action: '',
    result: '',
  });

  useEffect(() => {
    apiRequest('/api/star')
      .then((res) => setAnswers(res.answers || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (
      form.situation.trim().length < 10 ||
      form.task.trim().length < 10 ||
      form.action.trim().length < 15 ||
      form.result.trim().length < 10
    ) {
      toast.error('Please fill all four STAR sections with enough concrete detail to evaluate.');
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest('/api/star', { method: 'POST', body: form });
      setAnswers((prev) => [res.answer, ...prev]);
      setForm((f) => ({ ...f, situation: '', task: '', action: '', result: '' }));
      toast.success('STAR answer evaluated and saved.');
    } catch (err) {
      toast.error(err.message || 'Could not evaluate STAR answer.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/star/${deleteTarget.id}`, { method: 'DELETE' });
      setAnswers((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      toast.success('STAR story deleted.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="STAR Behavioral Answer Builder"
        subtitle="Structure behavioral answers across Situation, Task, Action, and Result. AI refines clarity strictly from your real experience without inventing details."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Surface className="lg:col-span-7 p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="star-prompt-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Behavioral Prompt
              </label>
              <select
                id="star-prompt-select"
                value={STAR_PROMPTS.includes(form.question) ? form.question : 'custom'}
                onChange={(e) => {
                  if (e.target.value !== 'custom') setForm({ ...form, question: e.target.value });
                }}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 mb-2"
              >
                {STAR_PROMPTS.map((p) => <option key={p} value={p}>{p}</option>)}
                <option value="custom">Custom Behavioral Question</option>
              </select>
              <input
                type="text"
                aria-label="Behavioral interview question"
                value={form.question}
                onChange={(e) => setForm({ ...form, question: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="star-s" className="block text-xs font-semibold text-slate-700 mb-1">
                S — Situation (context, team, project, constraints)
              </label>
              <textarea
                id="star-s"
                rows={2}
                required
                value={form.situation}
                onChange={(e) => setForm({ ...form, situation: e.target.value })}
                placeholder="Where were you working and what challenge arose?"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="star-t" className="block text-xs font-semibold text-slate-700 mb-1">
                T — Task (your specific responsibility and goal)
              </label>
              <textarea
                id="star-t"
                rows={2}
                required
                value={form.task}
                onChange={(e) => setForm({ ...form, task: e.target.value })}
                placeholder="What were you specifically accountable for delivering?"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="star-a" className="block text-xs font-semibold text-slate-700 mb-1">
                A — Action (concrete steps YOU took)
              </label>
              <textarea
                id="star-a"
                rows={3}
                required
                value={form.action}
                onChange={(e) => setForm({ ...form, action: e.target.value })}
                placeholder="Describe the exact technical or collaborative steps you executed."
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="star-r" className="block text-xs font-semibold text-slate-700 mb-1">
                R — Result (measurable impact or lasting lesson)
              </label>
              <textarea
                id="star-r"
                rows={2}
                required
                value={form.result}
                onChange={(e) => setForm({ ...form, result: e.target.value })}
                placeholder="What changed because of your actions? Include metrics if true."
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="submit" disabled={saving}>
                <Sparkles className="w-4 h-4" />
                {saving ? 'Evaluating & Polishing...' : 'Evaluate & Save STAR Answer'}
              </Button>
            </div>
          </form>
        </Surface>

        {/* Saved STAR Library */}
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Saved STAR Library ({answers.length})</h2>
          {loading ? (
            <Surface className="p-5"><LoadingSkeleton rows={4} /></Surface>
          ) : answers.length === 0 ? (
            <EmptyState
              icon={Star}
              title="No saved STAR stories"
              description="Draft your first behavioral story on the left to build a reusable interview library."
            />
          ) : (
            answers.map((item) => (
              <Surface key={item.id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 leading-snug">{item.question}</div>
                    <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      Completeness: {item.ai_feedback?.completeness_score ?? 0}% · {(item.created_at || '').slice(0, 10)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label="Delete STAR story"
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {item.ai_feedback?.polished_answer && (
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                    <strong className="text-slate-900 block mb-1">Polished Answer (From Your Facts):</strong>
                    {item.ai_feedback.polished_answer}
                  </div>
                )}

                {item.ai_feedback?.missing_details?.length > 0 && (
                  <div className="text-xs text-slate-600">
                    <strong className="text-slate-800">Coach Notes: </strong>
                    {item.ai_feedback.missing_details.join(' · ')}
                  </div>
                )}
              </Surface>
            ))
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete STAR Story?"
        message="Remove this saved behavioral answer permanently?"
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
