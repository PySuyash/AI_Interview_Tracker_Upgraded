import React, { useEffect, useState } from 'react';
import { BookOpen, Plus, Trash2, Lock } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Button,
  Surface,
  PageHeader,
  LoadingSkeleton,
  EmptyState,
  StatusText,
  ConfirmDialog,
} from '../../components/ui/UiKit.jsx';

export default function ReflectionsPage() {
  const toast = useToast();
  const [reflections, setReflections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [form, setForm] = useState({
    company_name: '',
    interview_date: new Date().toISOString().slice(0, 10),
    interview_round: 'Technical Round 1',
    questions_asked_text: '',
    unanswered_text: '',
    struggled_topics_text: '',
    personal_experience: '',
    outcome: 'Pending',
  });

  useEffect(() => {
    apiRequest('/api/reflections')
      .then((res) => setReflections(res.reflections || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  const splitLines = (text) =>
    String(text || '')
      .split(/\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.company_name.trim() || form.personal_experience.trim().length < 10) {
      toast.error('Please enter the company name and a brief summary of your interview experience.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest('/api/reflections', {
        method: 'POST',
        body: {
          company_name: form.company_name.trim(),
          interview_date: form.interview_date,
          interview_round: form.interview_round.trim(),
          questions_asked: splitLines(form.questions_asked_text),
          unanswered_questions: splitLines(form.unanswered_text),
          struggled_topics: splitLines(form.struggled_topics_text),
          personal_experience: form.personal_experience.trim(),
          outcome: form.outcome,
          is_shared: false,
        },
      });
      setReflections((prev) => [res.reflection, ...prev]);
      setForm({
        company_name: '',
        interview_date: new Date().toISOString().slice(0, 10),
        interview_round: 'Technical Round 1',
        questions_asked_text: '',
        unanswered_text: '',
        struggled_topics_text: '',
        personal_experience: '',
        outcome: 'Pending',
      });
      toast.success('Post-interview reflection saved with AI next-round plan.');
    } catch (err) {
      toast.error(err.message || 'Could not save reflection.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/reflections/${deleteTarget.id}`, { method: 'DELETE' });
      setReflections((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      toast.success('Reflection deleted.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Post-Interview Reflection Log"
        subtitle="Record real interview rounds privately to generate targeted weakness analyses, revision topics, and next-round preparation plans."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Surface className="lg:col-span-5 p-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Log Real Interview Experience</h2>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Lock className="w-3.5 h-3.5" /> Private
            </span>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ref-comp" className="block text-xs font-semibold text-slate-700 mb-1">Company</label>
                <input
                  id="ref-comp"
                  type="text"
                  required
                  value={form.company_name}
                  onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                  placeholder="e.g., Razorpay"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="ref-date" className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input
                  id="ref-date"
                  type="date"
                  required
                  value={form.interview_date}
                  onChange={(e) => setForm({ ...form, interview_date: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ref-round" className="block text-xs font-semibold text-slate-700 mb-1">Round</label>
                <input
                  id="ref-round"
                  type="text"
                  required
                  value={form.interview_round}
                  onChange={(e) => setForm({ ...form, interview_round: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="ref-outcome" className="block text-xs font-semibold text-slate-700 mb-1">Outcome</label>
                <select
                  id="ref-outcome"
                  value={form.outcome}
                  onChange={(e) => setForm({ ...form, outcome: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option>Pending</option>
                  <option>Passed Round</option>
                  <option>Offer Received</option>
                  <option>Rejected</option>
                  <option>Withdrew</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="ref-asked" className="block text-xs font-semibold text-slate-700 mb-1">
                Questions Asked (one per line)
              </label>
              <textarea
                id="ref-asked"
                rows={2}
                value={form.questions_asked_text}
                onChange={(e) => setForm({ ...form, questions_asked_text: e.target.value })}
                placeholder="Implement debounce, Explain SQL isolation levels..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="ref-unanswered" className="block text-xs font-semibold text-slate-700 mb-1">
                Questions You Could Not Answer Well
              </label>
              <textarea
                id="ref-unanswered"
                rows={2}
                value={form.unanswered_text}
                onChange={(e) => setForm({ ...form, unanswered_text: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="ref-topics" className="block text-xs font-semibold text-slate-700 mb-1">
                Topics You Struggled With (comma-separated)
              </label>
              <input
                id="ref-topics"
                type="text"
                value={form.struggled_topics_text}
                onChange={(e) => setForm({ ...form, struggled_topics_text: e.target.value })}
                placeholder="React Fiber, Distributed Caching"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="ref-exp" className="block text-xs font-semibold text-slate-700 mb-1">
                Personal Experience & Reflections
              </label>
              <textarea
                id="ref-exp"
                rows={3}
                required
                value={form.personal_experience}
                onChange={(e) => setForm({ ...form, personal_experience: e.target.value })}
                placeholder="What felt strong, where did you hesitate, and what feedback did the interviewer give?"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <Button type="submit" disabled={saving} className="w-full">
              <Plus className="w-4 h-4" />
              {saving ? 'Analyzing Reflection...' : 'Save & Generate Next-Round Plan'}
            </Button>
          </form>
        </Surface>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Recorded Reflections ({reflections.length})</h2>
          {loading ? (
            <Surface className="p-6"><LoadingSkeleton rows={4} /></Surface>
          ) : reflections.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No reflections logged yet"
              description="Record your real interviews to build a private recovery playbook after every round."
            />
          ) : (
            reflections.map((ref) => (
              <Surface key={ref.id} className="p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="text-base font-bold text-slate-900">
                      {ref.company_name} · {ref.interview_round}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      {ref.interview_date} · Private Reflection
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusText status={ref.outcome} />
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(ref)}
                      aria-label={`Delete reflection for ${ref.company_name}`}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">{ref.personal_experience}</p>

                {ref.ai_analysis && (
                  <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3 text-xs">
                    <div>
                      <strong className="text-slate-900">AI Debrief Summary: </strong>
                      <span className="text-slate-700">{ref.ai_analysis.summary}</span>
                    </div>
                    {ref.ai_analysis.revision_topics?.length > 0 && (
                      <div>
                        <strong className="text-indigo-800">Revision Topics: </strong>
                        <span className="text-slate-700">{ref.ai_analysis.revision_topics.join(' · ')}</span>
                      </div>
                    )}
                    {ref.ai_analysis.next_round_plan?.length > 0 && (
                      <div>
                        <strong className="text-slate-900 block mb-1">Next-Round Preparation Plan:</strong>
                        <ul className="list-disc pl-4 space-y-1 text-slate-700">
                          {ref.ai_analysis.next_round_plan.map((step, i) => <li key={i}>{step}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </Surface>
            ))
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Reflection?"
        message={`Delete your private reflection for ${deleteTarget?.company_name}?`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
