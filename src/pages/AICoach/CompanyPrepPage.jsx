import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Mic, Bookmark, Check } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Button, Surface, PageHeader, LoadingSkeleton } from '../../components/ui/UiKit.jsx';

export default function CompanyPrepPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [companies, setCompanies] = useState([]);
  const [selectedId, setSelectedId] = useState('google');
  const [customCompany, setCustomCompany] = useState('');
  const [loading, setLoading] = useState(true);
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set());

  useEffect(() => {
    Promise.all([apiRequest('/api/companies'), apiRequest('/api/questions/bank')])
      .then(([compRes, bankRes]) => {
        setCompanies(compRes.companies || []);
        const bm = new Set((bankRes.questions || []).filter((q) => q.bookmarked).map((q) => q.id));
        setBookmarkedIds(bm);
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  const toggleBookmark = async (questionId) => {
    try {
      const res = await apiRequest('/api/questions/bookmark', {
        method: 'POST',
        body: { question_id: questionId },
      });
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (res.bookmarked) next.add(questionId);
        else next.delete(questionId);
        return next;
      });
      toast.success(res.bookmarked ? 'Question bookmarked.' : 'Bookmark removed.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const activeCompany = companies.find((c) => c.id === selectedId) || companies[0] || null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company-Specific Preparation"
        subtitle="Explore preparation roadmaps, commonly reported themes, and attributed practice prompts. Practice questions are clearly labeled and never presented as guaranteed leaked questions."
      />

      {loading ? (
        <Surface className="p-6"><LoadingSkeleton rows={6} /></Surface>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Company Selector */}
          <div className="lg:col-span-3 space-y-4">
            <Surface className="p-3">
              <div className="px-2 pb-2 text-xs font-semibold text-slate-500 border-b border-slate-100">
                Select Company Track
              </div>
              <div className="mt-2 space-y-1">
                {companies.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      selectedId === c.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </Surface>

            <Surface className="p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-900">Custom Company Practice</div>
              <input
                type="text"
                aria-label="Custom company name"
                value={customCompany}
                onChange={(e) => setCustomCompany(e.target.value)}
                placeholder="e.g., Atlassian, Stripe, Zoho"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <Button
                size="sm"
                className="w-full"
                disabled={!customCompany.trim()}
                onClick={() =>
                  navigate(`/interview?type=Company-Specific+Practice&company=${encodeURIComponent(customCompany.trim())}`)
                }
              >
                <Mic className="w-3.5 h-3.5" />
                Practice Custom Company
              </Button>
            </Surface>
          </div>

          {/* Selected Company Profile */}
          {activeCompany && (
            <div className="lg:col-span-9 space-y-6">
              <Surface className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-medium text-indigo-700">
                      <Building2 className="w-4 h-4" />
                      <span>{activeCompany.industry}</span>
                    </div>
                    <h2 className="mt-1 text-xl font-bold text-slate-900">{activeCompany.name} Preparation Guide</h2>
                    <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">{activeCompany.interviewStyle}</p>
                  </div>
                  <Button
                    onClick={() =>
                      navigate(`/interview?type=Company-Specific+Practice&company=${encodeURIComponent(activeCompany.name)}`)
                    }
                  >
                    <Mic className="w-4 h-4" />
                    Start {activeCompany.name} Mock
                  </Button>
                </div>

                <div className="mt-5">
                  <h3 className="text-xs font-semibold text-slate-500">Commonly Reported Interview Topics</h3>
                  <p className="mt-1.5 text-sm font-medium text-slate-800">
                    {activeCompany.commonlyReportedTopics.join(' · ')}
                  </p>
                </div>

                <div className="mt-6 pt-5 border-t border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-900">4-Week Preparation Roadmap</h3>
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {activeCompany.roadmap.map((step) => (
                      <div key={step.week} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="font-mono text-xs font-semibold text-indigo-700">{step.week}</div>
                        <p className="mt-1 text-xs text-slate-700 leading-relaxed">{step.focus}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </Surface>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Surface className="p-6">
                  <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
                    Practice Prompts (Technical, Behavioral & HR)
                  </h3>
                  <div className="divide-y divide-slate-100 mt-1">
                    {activeCompany.sampleQuestions.map((q, idx) => (
                      <div key={idx} className="py-3.5">
                        <div className="text-xs text-slate-500">
                          <span className="font-semibold text-indigo-700">{q.type}</span> · Source: {q.sourceLabel}
                        </div>
                        <p className="mt-1 text-sm text-slate-800 leading-relaxed">{q.text}</p>
                      </div>
                    ))}
                    {(activeCompany.bankQuestions || []).map((bq) => (
                      <div key={bq.id} className="py-3.5 flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs text-slate-500">
                            <span className="font-semibold text-blue-700">{bq.category}</span> · {bq.difficulty} · Source: {bq.source_label}
                          </div>
                          <p className="mt-1 text-sm text-slate-800 leading-relaxed">{bq.question_text}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleBookmark(bq.id)}
                          aria-label={bookmarkedIds.has(bq.id) ? 'Remove bookmark' : 'Bookmark question'}
                          className={`p-1.5 rounded-md shrink-0 cursor-pointer ${
                            bookmarkedIds.has(bq.id) ? 'text-indigo-600 bg-indigo-50' : 'text-slate-400 hover:text-slate-700'
                          }`}
                        >
                          {bookmarkedIds.has(bq.id) ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                        </button>
                      </div>
                    ))}
                  </div>
                </Surface>

                <Surface className="p-6">
                  <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
                    Recommended Coding Challenges
                  </h3>
                  <div className="divide-y divide-slate-100 mt-1">
                    {activeCompany.codingChallenges.map((ch, idx) => (
                      <div key={idx} className="py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{ch.title}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {ch.topic} · {ch.difficulty} · Source: {ch.sourceLabel}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            navigate(`/interview?type=Technical+Interview&company=${encodeURIComponent(activeCompany.name)}`)
                          }
                        >
                          Practice
                        </Button>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                    Disclaimer: Topics and prompts represent publicly discussed patterns and AI-generated practice exercises—not guaranteed real company interview questions.
                  </p>
                </Surface>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
