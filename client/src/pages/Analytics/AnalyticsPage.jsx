import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  BarChart,
  Bar,
} from 'recharts';
import { Download, BarChart3, Mic } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { downloadInterviewPdfReport } from '../../utils/pdfReport.js';
import {
  Button,
  Surface,
  PageHeader,
  LoadingSkeleton,
  EmptyState,
  ScoreBar,
  StatusText,
} from '../../components/ui/UiKit.jsx';

export default function AnalyticsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/analytics/performance')
      .then((res) => setData(res))
      .catch((err) => toast.error(err.message || 'Could not load analytics.'))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleDownloadPdf = async (interviewId) => {
    try {
      const res = await apiRequest(`/api/interviews/${interviewId}/report`);
      downloadInterviewPdfReport(res.report);
      toast.success('PDF interview performance report downloaded.');
    } catch (err) {
      toast.error(err.message || 'Could not export PDF report.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Analytics & Interview Readiness" />
        <Surface className="p-6"><LoadingSkeleton rows={6} /></Surface>
      </div>
    );
  }

  const readiness = data?.readiness || {
    overall: 0,
    previousReadiness: 0,
    improvementPct: 0,
    categories: [],
    areasRequiringAttention: [],
    recommendedNextSteps: [],
    methodologyNote: '',
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics & Interview Readiness"
        subtitle="Track score progression, 6-dimension readiness indicators, topic mastery, and download PDF reports from completed interviews."
        actions={
          <Button onClick={() => navigate('/interview')}>
            <Mic className="w-4 h-4" />
            New Mock Interview
          </Button>
        }
      />

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Surface className="p-5">
          <div className="text-xs text-slate-500">Readiness Indicator</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-indigo-700">
            {readiness.overall} / 100
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Prev: {readiness.previousReadiness} ({readiness.improvementPct >= 0 ? '+' : ''}{readiness.improvementPct}%)
          </div>
        </Surface>
        <Surface className="p-5">
          <div className="text-xs text-slate-500">Completed Interviews</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {data?.totalInterviews || 0}
          </div>
          <div className="text-xs text-slate-500 mt-1">Average score: {data?.averageScore || 0}%</div>
        </Surface>
        <Surface className="p-5">
          <div className="text-xs text-slate-500">Questions Practiced</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {data?.questionsPracticed || 0}
          </div>
          <div className="text-xs text-slate-500 mt-1">Evaluated across all rounds</div>
        </Surface>
        <Surface className="p-5">
          <div className="text-xs text-slate-500">Study Plan Completion</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-700">
            {data?.studyCompletionRate || 0}%
          </div>
          <div className="text-xs text-slate-500 mt-1">Scheduled tasks finished</div>
        </Surface>
      </div>

      {/* Readiness Radar + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-6 p-6">
          <h2 className="text-base font-semibold text-slate-900">Interview Readiness Radar</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Preparation indicator across six dimensions — measures practice readiness, not hiring probability.
          </p>
          <div className="h-72 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={readiness.categories}>
                <PolarGrid stroke="#CBD5E1" />
                <PolarAngleAxis dataKey="label" tick={{ fontSize: 11, fill: '#334155' }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748B' }} />
                <Radar name="Readiness" dataKey="score" stroke="#4F46E5" fill="#4F46E5" fillOpacity={0.22} isAnimationActive={false} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Surface>

        <Surface className="lg:col-span-6 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3.5">
            <h2 className="text-base font-semibold text-slate-900">Category-Wise Readiness Breakdown</h2>
            {readiness.categories.map((cat) => (
              <ScoreBar key={cat.key} label={cat.label} score={cat.score} />
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
            <p>{readiness.methodologyNote}</p>
            {readiness.recommendedNextSteps?.length > 0 && (
              <div>
                <strong className="text-slate-900">Recommended Next Steps: </strong>
                {readiness.recommendedNextSteps.join(' ')}
              </div>
            )}
          </div>
        </Surface>
      </div>

      {/* Score Progression Line Chart + Topic Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Surface className="p-6">
          <h2 className="text-base font-semibold text-slate-900">Interview Score Progression</h2>
          <p className="text-xs text-slate-500 mt-0.5">Overall percentage trend across completed sessions</p>
          {data?.scoreProgression?.length ? (
            <div className="h-64 w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.scoreProgression} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="score" name="Overall Score (%)" stroke="#4F46E5" strokeWidth={2.5} dot={{ r: 4 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-4">
              <EmptyState
                icon={BarChart3}
                title="No completed interviews yet"
                description="Complete mock interviews to plot your score progression curve."
              />
            </div>
          )}
        </Surface>

        <Surface className="p-6">
          <h2 className="text-base font-semibold text-slate-900">Topic Mastery Comparison</h2>
          <p className="text-xs text-slate-500 mt-0.5">Latest vs average score across tracked topics</p>
          {data?.topicPerformance?.length ? (
            <div className="h-64 w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topicPerformance} margin={{ top: 8, right: 16, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="topic"
                    interval={0}
                    tickFormatter={(v) => (String(v).length > 13 ? `${String(v).slice(0, 12)}…` : v)}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                  />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip />
                  <Bar dataKey="average_score" name="Average (%)" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  <Bar dataKey="latest_score" name="Latest (%)" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-4">
              <EmptyState icon={BarChart3} title="No topics tracked yet" description="Answer questions in mock interviews to compare topic performance." />
            </div>
          )}
        </Surface>
      </div>

      {/* Interview Report Archive with PDF Download */}
      <Surface className="p-6">
        <h2 className="text-base font-semibold text-slate-900 pb-4 border-b border-slate-200">
          Interview Performance Reports
        </h2>
        {data?.interviews?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 pr-4">Role & Type</th>
                  <th className="py-3 px-4">Difficulty</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Score</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.interviews.map((intv) => (
                  <tr key={intv.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-slate-900">{intv.job_role}</div>
                      <div className="text-xs text-slate-500">{intv.interview_type}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{intv.difficulty}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">
                      {(intv.completed_at || intv.started_at || '').slice(0, 10)}
                    </td>
                    <td className="py-3 px-4"><StatusText status={intv.status} /></td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                      {intv.status === 'completed' ? `${intv.overall_score ?? 0}%` : '—'}
                    </td>
                    <td className="py-3 pl-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {intv.status === 'completed' ? (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => navigate(`/interview/${intv.id}/report`)}>
                              View
                            </Button>
                            <Button size="sm" variant="secondary" onClick={() => handleDownloadPdf(intv.id)}>
                              <Download className="w-3.5 h-3.5" />
                              PDF
                            </Button>
                          </>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={() => navigate(`/interview?resumeSession=${intv.id}`)}>
                            Resume
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pt-4">
            <EmptyState
              icon={Mic}
              title="No interview reports yet"
              description="Complete a mock interview to unlock detailed reports and PDF downloads."
            />
          </div>
        )}
      </Surface>
    </div>
  );
}
