import React, { useEffect, useState } from 'react';
import { Flame, CheckCircle2, Trophy, Send } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Button, Surface, PageHeader, LoadingSkeleton } from '../../components/ui/UiKit.jsx';

const SLOT_LABELS = {
  technical: 'Technical Prompt',
  coding: 'Coding Challenge',
  hr: 'HR Scenario',
  aptitude: 'Aptitude Reasoning',
};

export default function DailyChallengePage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [activeSlot, setActiveSlot] = useState('technical');
  const [answers, setAnswers] = useState({});
  const [results, setResults] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/challenges/today')
      .then((res) => setData(res))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  const activeChallenge = data?.challenges?.find((c) => c.slot === activeSlot) || data?.challenges?.[0] || null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeChallenge) return;
    const text = (answers[activeChallenge.slot] || '').trim();
    if (text.length < 15) {
      toast.error('Please write at least 15 characters explaining your solution.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/api/challenges/submit', {
        method: 'POST',
        body: { slot: activeChallenge.slot, answer: text },
      });
      setResults((prev) => ({ ...prev, [activeChallenge.slot]: res }));
      setData((prev) => ({
        ...prev,
        streak: res.streak,
        challenges: prev.challenges.map((c) =>
          c.slot === activeChallenge.slot ? { ...c, completed: true } : c
        ),
      }));
      toast.success(
        res.alreadyCompleted
          ? 'Answer re-evaluated! Daily points were already awarded for this slot today.'
          : `Challenge completed! +${res.pointsAwarded} points awarded.`
      );
    } catch (err) {
      toast.error(err.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Daily Interview Challenge" />
        <Surface className="p-6"><LoadingSkeleton rows={6} /></Surface>
      </div>
    );
  }

  const streak = data?.streak || { current_streak: 0, longest_streak: 0, total_points: 0, badges: [] };
  const currentResult = activeChallenge ? results[activeChallenge.slot] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Interview Challenge"
        subtitle={`Daily 4-part practice set for ${data?.date}. Streak and points are deduplicated per challenge slot so repeat submissions never double-count.`}
      />

      {/* Streak Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Surface className="p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Current Streak</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900">
              {streak.current_streak} days
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Best: {streak.longest_streak} days</div>
          </div>
          <Flame className="w-7 h-7 text-amber-500" />
        </Surface>

        <Surface className="p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Total Prep Points</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-indigo-700">
              {streak.total_points} pts
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {(data?.challenges || []).filter((c) => c.completed).length} of 4 completed today
            </div>
          </div>
          <Trophy className="w-7 h-7 text-indigo-600" />
        </Surface>

        <Surface className="p-5">
          <div className="text-xs text-slate-500">Earned Badges</div>
          <p className="mt-2 text-xs font-medium text-slate-800 leading-relaxed">
            {(streak.badges || []).length ? streak.badges.join(' · ') : 'Complete challenges to unlock consistency badges.'}
          </p>
        </Surface>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Active Challenge Workspace */}
        <Surface className="lg:col-span-8 p-6 space-y-5">
          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-lg" role="tablist">
            {(data?.challenges || []).map((c) => (
              <button
                key={c.slot}
                type="button"
                role="tab"
                aria-selected={activeSlot === c.slot}
                onClick={() => setActiveSlot(c.slot)}
                className={`flex-1 min-w-[120px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeSlot === c.slot ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {c.completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                <span>{SLOT_LABELS[c.slot] || c.slot}</span>
              </button>
            ))}
          </div>

          {activeChallenge && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-indigo-700">
                  {activeChallenge.topic} · +{activeChallenge.points} pts
                </div>
                {activeChallenge.completed && (
                  <span className="text-xs font-semibold text-emerald-700">Completed Today</span>
                )}
              </div>

              <h2 className="text-lg font-bold text-slate-900">{activeChallenge.title}</h2>
              <p className="text-sm text-slate-700 leading-relaxed">{activeChallenge.prompt}</p>

              <div>
                <label htmlFor="daily-answer" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Your Solution
                </label>
                <textarea
                  id="daily-answer"
                  rows={5}
                  value={answers[activeChallenge.slot] || ''}
                  onChange={(e) => setAnswers({ ...answers, [activeChallenge.slot]: e.target.value })}
                  placeholder="Write your clear, structured response..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={submitting}>
                  <Send className="w-4 h-4" />
                  {submitting ? 'Evaluating...' : 'Submit Daily Answer'}
                </Button>
              </div>
            </form>
          )}

          {currentResult?.evaluation && (
            <div className="pt-5 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">Evaluation Feedback</span>
                <span className="font-mono tabular-nums text-base font-bold text-indigo-700">
                  {currentResult.evaluation.total_score}%
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                <strong>Sample Reference: </strong>
                {currentResult.evaluation.improved_sample_answer}
              </p>
            </div>
          )}
        </Surface>

        {/* Leaderboard */}
        <Surface className="lg:col-span-4 p-6">
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
            Practice Leaderboard
          </h2>
          <div className="divide-y divide-slate-100 mt-1">
            {(data?.leaderboard || []).map((row, idx) => (
              <div key={idx} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-400 w-4">
                    {idx + 1}.
                  </span>
                  <div className="truncate">
                    <span className={row.isCurrentUser ? 'font-bold text-indigo-700' : 'font-medium text-slate-800'}>
                      {row.name}
                    </span>
                    <div className="text-xs text-slate-500">{row.streak}-day streak</div>
                  </div>
                </div>
                <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                  {row.points} pts
                </span>
              </div>
            ))}
          </div>
        </Surface>
      </div>
    </div>
  );
}
