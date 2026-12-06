import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Download, ArrowLeft, CheckCircle2, AlertCircle, Mic, Info, BookOpen } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { downloadInterviewPdfReport } from '../../utils/pdfReport.js';
import {
  Button,
  Surface,
  PageHeader,
  LoadingSkeleton,
  ScoreBar,
} from '../../components/ui/UiKit.jsx';

export default function InterviewReportPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest(`/api/interviews/${id}/report`)
      .then((res) => setReport(res.report))
      .catch((err) => toast.error(err.message || 'Could not load interview report.'))
      .finally(() => setLoading(false));
  }, [id, toast]);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Interview Performance Report" />
        <Surface className="p-6"><LoadingSkeleton rows={6} /></Surface>
      </div>
    );
  }

  if (!report) {
    return (
      <Surface className="p-8 text-center">
        <p className="text-sm text-slate-600">Interview report not found.</p>
        <Button className="mt-4" onClick={() => navigate('/interview')}>Back to Interviews</Button>
      </Surface>
    );
  }

  const evaluated = (report.questions || []).filter((q) => q.evaluation && !q.skipped);
  const avgMetric = (key, fallbackKey = null) =>
    evaluated.length
      ? Math.round(
          evaluated.reduce(
            (sum, q) => sum + (q.evaluation[key] ?? (fallbackKey ? q.evaluation[fallbackKey] : 0) ?? 0),
            0
          ) / evaluated.length
        )
      : 0;

  const summary = report.summary || {};
  const breakdown = summary.performance_breakdown || {
    technical_accuracy: avgMetric('technical_accuracy'),
    conceptual_understanding: avgMetric('conceptual_understanding'),
    completeness: avgMetric('completeness', 'technical_accuracy'),
    relevance: avgMetric('relevance'),
    communication_clarity: avgMetric('communication_clarity', 'clarity_structure'),
    problem_solving: avgMetric('problem_solving', 'conceptual_understanding'),
  };

  const strongestAreas = summary.strongest_areas?.length ? summary.strongest_areas : summary.strengths || [];
  const weakestAreas = summary.weakest_areas?.length ? summary.weakest_areas : summary.weaknesses || [];
  const recommendations = summary.improvement_recommendations?.length
    ? summary.improvement_recommendations
    : summary.recommended_improvements || [];
  const missingConcepts = summary.missing_technical_concepts || [];
  const practiceTopics = summary.suggested_practice_topics || [];
  const incorrectQuestions = summary.questions_answered_incorrectly || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${report.job_role} — Performance Report`}
        subtitle={`${report.interview_type} · ${report.difficulty}${report.current_difficulty && report.current_difficulty !== report.difficulty ? ` → ${report.current_difficulty}` : ''} · ${report.mode === 'mock' ? 'Mock Mode' : 'Learning Mode'} · Completed ${(report.completed_at || report.started_at || '').slice(0, 10)}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/analytics')}>
              <ArrowLeft className="w-4 h-4" />
              Analytics
            </Button>
            <Button variant="secondary" onClick={() => downloadInterviewPdfReport(report)}>
              <Download className="w-4 h-4" />
              Download PDF Report
            </Button>
            <Button onClick={() => navigate('/interview')}>
              <Mic className="w-4 h-4" />
              New Interview
            </Button>
          </>
        }
      />

      {/* Overall Summary & Disclaimer */}
      <Surface className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Overall Interview Summary</h2>
          <span className="text-xs font-medium text-indigo-700">
            Source: {summary.report_source === 'demo' ? 'Demo Mode Report' : 'Google Gemini AI Report'}
          </span>
        </div>
        {summary.overall_summary && (
          <p className="text-sm text-slate-700 leading-relaxed">{summary.overall_summary}</p>
        )}
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
          <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <span>
            {summary.score_disclaimer ||
              'AI-generated scores are approximate assessments meant to guide preparation and are not guaranteed objective judgments.'}
          </span>
        </div>
      </Surface>

      {/* Overall Score & 6-Criterion Performance Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-4 p-6 flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">Total Interview Score</div>
            <div className="mt-2 font-mono tabular-nums text-5xl font-bold text-indigo-700">
              {report.overall_score ?? 0}%
            </div>
            <p className="mt-2 text-xs text-slate-600">
              {evaluated.length} answered · {(report.questions || []).length - evaluated.length} skipped
            </p>
          </div>
          {practiceTopics.length > 0 && (
            <div className="mt-6 pt-4 border-t border-slate-100">
              <div className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                Suggested Practice Topics
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{practiceTopics.join(' · ')}</p>
            </div>
          )}
        </Surface>

        <Surface className="lg:col-span-8 p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">6-Criterion Performance Breakdown</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ScoreBar label="Technical Accuracy" score={breakdown.technical_accuracy} />
            <ScoreBar label="Conceptual Understanding" score={breakdown.conceptual_understanding} />
            <ScoreBar label="Completeness" score={breakdown.completeness} />
            <ScoreBar label="Relevance" score={breakdown.relevance} />
            <ScoreBar label="Communication Clarity" score={breakdown.communication_clarity} />
            <ScoreBar label="Problem Solving" score={breakdown.problem_solving} />
          </div>
        </Surface>
      </div>

      {/* Strongest Areas, Weakest Areas & Improvement Recommendations */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Surface className="p-6">
          <h2 className="text-sm font-semibold text-emerald-800">Strongest Areas</h2>
          <ul className="mt-3 space-y-2 text-xs text-slate-700">
            {strongestAreas.map((s, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </Surface>

        <Surface className="p-6">
          <h2 className="text-sm font-semibold text-red-800">Weakest Areas</h2>
          <ul className="mt-3 space-y-2 text-xs text-slate-700">
            {weakestAreas.map((w, i) => (
              <li key={i} className="flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                <span>{w}</span>
              </li>
            ))}
          </ul>
        </Surface>

        <Surface className="p-6">
          <h2 className="text-sm font-semibold text-slate-900">Improvement Recommendations</h2>
          <ul className="mt-3 space-y-2 text-xs text-slate-700 list-disc pl-4">
            {recommendations.map((imp, i) => (
              <li key={i}>{imp}</li>
            ))}
          </ul>
        </Surface>
      </div>

      {/* Missing Technical Concepts & Questions Needing Re-Practice */}
      {(missingConcepts.length > 0 || incorrectQuestions.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {missingConcepts.length > 0 && (
            <Surface className="p-6">
              <h2 className="text-sm font-semibold text-amber-800">Missing Technical Concepts</h2>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                {missingConcepts.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </Surface>
          )}
          {incorrectQuestions.length > 0 && (
            <Surface className="p-6">
              <h2 className="text-sm font-semibold text-red-800">Questions Answered Incorrectly or Below 65%</h2>
              <div className="mt-3 space-y-2.5">
                {incorrectQuestions.map((iq, i) => (
                  <div key={i} className="p-3 rounded-lg bg-red-50/50 border border-red-200 text-xs">
                    <div className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                      <span>{iq.topic}</span>
                      <span className="font-mono text-red-700">{iq.score}%</span>
                    </div>
                    <p className="mt-1 text-slate-700">{iq.question_text}</p>
                    {iq.incorrect_statements?.length > 0 && (
                      <p className="mt-1 text-red-800">Flagged: {iq.incorrect_statements.join('; ')}</p>
                    )}
                  </div>
                ))}
              </div>
            </Surface>
          )}
        </div>
      )}

      {/* Question-by-Question Review */}
      <Surface className="p-6">
        <h2 className="text-base font-semibold text-slate-900 pb-4 border-b border-slate-200">
          Question-by-Question Breakdown
        </h2>
        <div className="divide-y divide-slate-200">
          {(report.questions || []).map((q, idx) => (
            <div key={q.id} className="py-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-indigo-700">
                    Question {idx + 1} · {q.topic} · {q.difficulty}
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900">{q.question_text}</h3>
                </div>
                <div className="font-mono tabular-nums text-base font-bold text-slate-900 shrink-0">
                  {q.skipped ? 'Skipped' : `${q.evaluation?.overall_score ?? q.evaluation?.total_score ?? 0}%`}
                </div>
              </div>

              {q.user_answer && (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">{q.submitted_code ? 'Your Submitted Code: ' : 'Your Answer: '}</strong>
                  {q.submitted_code ? (
                    <pre className="mt-2 p-2.5 rounded bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
                      {q.submitted_code}
                    </pre>
                  ) : (
                    q.user_answer
                  )}
                </div>
              )}

              {q.evaluation && !q.skipped && (
                <div className="space-y-2 text-xs text-slate-700">
                  <div className="font-mono tabular-nums text-slate-600">
                    Technical {q.evaluation.technical_accuracy}% · Conceptual {q.evaluation.conceptual_understanding}% · Completeness {q.evaluation.completeness ?? q.evaluation.total_score}% · Relevance {q.evaluation.relevance}% · Clarity {q.evaluation.communication_clarity ?? q.evaluation.clarity_structure}% · Problem Solving {q.evaluation.problem_solving ?? q.evaluation.total_score}%
                  </div>
                  {q.evaluation.detailed_feedback && (
                    <p className="text-slate-700 leading-relaxed">{q.evaluation.detailed_feedback}</p>
                  )}
                  {(q.evaluation.suggested_improved_answer || q.evaluation.improved_sample_answer) && (
                    <div className="p-3.5 rounded-lg bg-emerald-50/50 border border-emerald-200 text-slate-800 leading-relaxed">
                      <strong className="text-emerald-900">Suggested Improved Answer: </strong>
                      {q.evaluation.suggested_improved_answer || q.evaluation.improved_sample_answer}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </Surface>
    </div>
  );
}
