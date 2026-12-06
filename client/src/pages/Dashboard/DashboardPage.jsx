import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import {
  Mic,
  FileText,
  TrendingUp,
  CalendarCheck,
  Briefcase,
  Flame,
  ArrowRight,
  Code2,
  Sparkles,
  Award,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Button,
  Surface,
  PageHeader,
  LoadingSkeleton,
  EmptyState,
  StatusText,
  ScoreBar,
} from '../../components/ui/UiKit.jsx';

export default function DashboardPage() {
  const { user, isDemoMode } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [coachRecs, setCoachRecs] = useState(null);
  const [coachLoading, setCoachLoading] = useState(true);
  const [coachError, setCoachError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCoachLoading(true);
    setCoachError('');

    apiRequest('/api/analytics/dashboard')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) toast.error(err.message || 'Failed to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    apiRequest('/api/ai/recommendations')
      .then((res) => {
        if (active) setCoachRecs(res.recommendations || null);
      })
      .catch((err) => {
        if (active) setCoachError(err.message || 'AI Coach recommendations unavailable.');
      })
      .finally(() => {
        if (active) setCoachLoading(false);
      });

    return () => {
      active = false;
    };
  }, [toast]);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" subtitle="Loading your personalized interview preparation metrics..." />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Surface key={i} className="p-5">
              <LoadingSkeleton rows={2} />
            </Surface>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Surface className="p-6"><LoadingSkeleton rows={5} /></Surface>
          <Surface className="p-6"><LoadingSkeleton rows={5} /></Surface>
        </div>
      </div>
    );
  }

  const summary = data?.summary || {
    totalInterviews: 0,
    averageScore: 0,
    currentStreak: 0,
    questionsPracticed: 0,
    readinessScore: 0,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${(user?.full_name || 'Candidate').split(' ')[0]}`}
        subtitle={`${user?.target_job_role || 'Software Engineer'} · ${isDemoMode ? 'Demo sample metrics' : 'Personal preparation records'}${user?.target_interview_date ? ` · Target date ${user.target_interview_date}` : ''}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/resume')}>
              <FileText className="w-4 h-4" />
              Upload Resume
            </Button>
            <Button onClick={() => navigate('/interview')}>
              <Mic className="w-4 h-4" />
              Start Mock Interview
            </Button>
          </>
        }
      />

      {/* 5 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Surface className="p-5">
          <div className="text-xs font-medium text-slate-500">Total Mock Interviews</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {summary.totalInterviews}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.inProgressInterviews > 0 ? `${summary.inProgressInterviews} in progress` : 'Completed sessions'}
          </div>
        </Surface>

        <Surface className="p-5">
          <div className="text-xs font-medium text-slate-500">Average Score</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-indigo-700">
            {summary.averageScore}%
          </div>
          <div className="mt-1 text-xs text-slate-500">6-criterion AI rubric</div>
        </Surface>

        <Surface className="p-5">
          <div className="text-xs font-medium text-slate-500">Preparation Streak</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-emerald-700">
            {summary.currentStreak} {summary.currentStreak === 1 ? 'day' : 'days'}
          </div>
          <div className="mt-1 text-xs text-slate-500">{summary.totalPoints || 0} prep points</div>
        </Surface>

        <Surface className="p-5">
          <div className="text-xs font-medium text-slate-500">Questions Practiced</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {summary.questionsPracticed}
          </div>
          <div className="mt-1 text-xs text-slate-500">Saved in interview memory</div>
        </Surface>

        <Surface className="p-5 col-span-2 lg:col-span-1">
          <div className="text-xs font-medium text-slate-500">Readiness Score</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-blue-700">
            {summary.readinessScore}/100
          </div>
          <div className="mt-1 text-xs text-slate-500">Preparation indicator</div>
        </Surface>
      </div>

      {/* Quick Actions Strip */}
      <Surface className="p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-slate-500 mr-2">Quick Actions</span>
          <Button size="sm" variant="secondary" onClick={() => navigate('/interview')}>
            <Mic className="w-3.5 h-3.5 text-indigo-600" />
            Mock Interview
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate('/interview?type=Coding+Interview')}>
            <Code2 className="w-3.5 h-3.5 text-blue-600" />
            Coding Sandbox
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate('/resume')}>
            <FileText className="w-3.5 h-3.5 text-blue-600" />
            Analyze Resume
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate('/skills')}>
            <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
            Interactive Skill Map
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate('/study-planner')}>
            <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
            Study Planner
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate('/applications')}>
            <Briefcase className="w-3.5 h-3.5 text-slate-700" />
            Job Tracker
          </Button>
        </div>
      </Surface>

      {/* AI Coach Personalized Recommendations Section */}
      <Surface className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">AI Coach — Personalized Recommendations</h2>
              <p className="text-xs text-slate-500">
                {coachRecs?.source === 'gemini'
                  ? 'Generated dynamically by Google Gemini from your real interview history'
                  : coachRecs?.source === 'demo'
                  ? 'Sample recommendations based on Demo Mode history'
                  : 'Calibrated strictly from your completed interview evaluations'}
              </p>
            </div>
          </div>
          {coachRecs?.recommended_difficulty && (
            <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-md">
              Recommended Difficulty: {coachRecs.recommended_difficulty}
            </span>
          )}
        </div>

        {coachLoading ? (
          <div className="mt-4">
            <LoadingSkeleton rows={3} />
          </div>
        ) : coachError ? (
          <div className="mt-4 p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{coachError}</span>
          </div>
        ) : coachRecs && !coachRecs.hasHistory ? (
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div>
              <div className="text-xs font-semibold text-slate-900">No interview history yet</div>
              <p className="mt-1 text-xs text-slate-600">{coachRecs.next_preparation_task}</p>
            </div>
            <Button size="sm" onClick={() => navigate('/interview')} className="shrink-0">
              Start First Interview
            </Button>
          </div>
        ) : coachRecs ? (
          <div className="mt-5 space-y-5">
            <div className="p-4 rounded-lg bg-indigo-50/50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-indigo-800">Next Recommended Preparation Task</div>
                <p className="mt-1 text-sm font-medium text-slate-900">{coachRecs.next_preparation_task}</p>
              </div>
              <Button size="sm" onClick={() => navigate('/interview')} className="shrink-0">
                Practice Now
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-2">Topics & Skills to Revise</h3>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                  {(coachRecs.skills_to_improve?.length ? coachRecs.skills_to_improve : coachRecs.topics_to_revise || []).map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-2">Questions to Practice</h3>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                  {(coachRecs.questions_to_practice || []).map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-2">Daily Preparation Activities</h3>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                  {(coachRecs.daily_activities || []).map((act, i) => (
                    <li key={i}>{act}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : null}
      </Surface>

      {/* Charts Row: Weekly Activity + Skill-wise Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Surface className="p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Weekly Preparation Activity</h2>
              <p className="text-xs text-slate-500">Estimated active minutes across mock interviews and study tasks</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.weeklyActivity || []} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="minutes"
                  name="Prep Minutes"
                  stroke="#4F46E5"
                  strokeWidth={2}
                  fill="#EEF2FF"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Surface>

        <Surface className="p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Skill-Wise Performance</h2>
              <p className="text-xs text-slate-500">Latest topic evaluation scores (%)</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/skills')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              Open Skill Map
            </button>
          </div>
          {data?.skillPerformance?.length ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.skillPerformance} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="topic"
                    interval={0}
                    tickFormatter={(v) => (String(v).length > 13 ? `${String(v).slice(0, 12)}…` : v)}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="latestScore"
                    name="Latest Score (%)"
                    fill="#2563EB"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={TrendingUp}
              title="No skill evaluations yet"
              description="Complete your first mock interview to generate topic-wise skill bars."
              action={<Button size="sm" onClick={() => navigate('/interview')}>Start First Mock</Button>}
            />
          )}
        </Surface>
      </div>

      {/* Category Performance + Upcoming Study Activities + Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Surface className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Interview Category Performance</h2>
            <span className="text-xs text-slate-500">Avg score</span>
          </div>
          {data?.categoryPerformance?.length ? (
            <div className="space-y-3.5">
              {data.categoryPerformance.map((cat) => (
                <ScoreBar
                  key={cat.category}
                  label={cat.category}
                  score={cat.averageScore}
                  meta={`${cat.sessions} ${cat.sessions === 1 ? 'session' : 'sessions'}`}
                />
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 leading-relaxed">
              Complete interviews across Technical, Coding, HR, Behavioral, or Resume tracks to compare category scores.
            </p>
          )}
        </Surface>

        <Surface className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900">Upcoming Study Activities</h2>
              <button
                type="button"
                onClick={() => navigate('/study-planner')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                Planner
              </button>
            </div>
            {data?.upcomingStudyTasks?.length ? (
              <ul className="space-y-2.5">
                {data.upcomingStudyTasks.map((task) => (
                  <li key={task.id} className="pb-2.5 border-b border-slate-100 last:border-none last:pb-0">
                    <div className="text-xs font-semibold text-slate-900">{task.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {task.scheduled_date} · {task.duration_minutes} min · {task.category}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                No pending study tasks scheduled yet. Generate a personalized 7-day preparation checklist in Study Planner.
              </p>
            )}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => navigate('/study-planner')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              Manage study schedule
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </Surface>

        <Surface className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Achievements</h2>
            <Award className="w-4 h-4 text-indigo-600" />
          </div>
          {data?.achievements?.length ? (
            <ul className="space-y-3">
              {data.achievements.map((ach) => (
                <li key={ach.id} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">{ach.title}</div>
                    <div className="text-[11px] text-slate-500">{ach.description}</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500 leading-relaxed">
              Earn achievements automatically as you complete mock interviews, audit resumes, and build multi-day study streaks.
            </p>
          )}
        </Surface>
      </div>

      {/* Weakest vs Strongest Skills + Daily Challenge */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Surface className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Weakest & Strongest Skills</h2>
            <button
              type="button"
              onClick={() => navigate('/skills')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              View Skill Map
            </button>
          </div>
          {data?.weakestSkills?.length ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <div className="text-xs font-semibold text-red-700 mb-2.5">Needs Focus</div>
                <div className="space-y-3">
                  {data.weakestSkills.map((s) => (
                    <ScoreBar key={s.id} label={s.topic} score={s.latest_score} meta={s.status} />
                  ))}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-emerald-700 mb-2.5">Strongest Areas</div>
                <div className="space-y-3">
                  {data.strongestSkills.map((s) => (
                    <ScoreBar key={s.id} label={s.topic} score={s.latest_score} meta={s.status} />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Complete an interview to classify strongest and weakest skills.</p>
          )}
        </Surface>

        <Surface className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-slate-900">Daily Interview Challenge</h2>
              <span className="font-mono tabular-nums text-xs text-slate-500">
                {data?.dailyCompletedCount || 0}/4 done
              </span>
            </div>
            {data?.dailyChallenge ? (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-indigo-700">
                  {data.dailyChallenge.topic} · +{data.dailyChallenge.points} pts
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{data.dailyChallenge.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                  {data.dailyChallenge.prompt}
                </p>
              </div>
            ) : null}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100">
            <Button size="sm" variant="secondary" className="w-full" onClick={() => navigate('/daily-challenge')}>
              <Flame className="w-4 h-4 text-amber-600" />
              Open Today&apos;s 4 Challenges
            </Button>
          </div>
        </Surface>
      </div>

      {/* Bottom Row: Recent Interview History + Upcoming Interviews & Recent Applications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Surface className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Interview History</h2>
            <button
              type="button"
              onClick={() => navigate('/analytics')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              View all reports
            </button>
          </div>

          {data?.recentInterviews?.length ? (
            <div className="divide-y divide-slate-100">
              {data.recentInterviews.map((intv) => (
                <div key={intv.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {intv.job_role} · {intv.interview_type}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {intv.difficulty} · {intv.question_count} questions · {(intv.started_at || '').slice(0, 10)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {intv.status === 'completed' ? (
                      <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                        {intv.overall_score ?? 0}%
                      </span>
                    ) : (
                      <StatusText status={intv.status} />
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        navigate(intv.status === 'completed' ? `/interview/${intv.id}/report` : `/interview?resumeSession=${intv.id}`)
                      }
                    >
                      {intv.status === 'completed' ? 'Report' : 'Resume'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Mic}
              title="No mock interviews yet"
              description="Configure your role, difficulty, and mode to start your first interview."
              action={<Button size="sm" onClick={() => navigate('/interview')}>Launch Interview</Button>}
            />
          )}
        </Surface>

        <Surface className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Upcoming Interviews & Job Pipeline</h2>
            <button
              type="button"
              onClick={() => navigate('/applications')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              Open Job Tracker
            </button>
          </div>

          {data?.recentApplications?.length ? (
            <div className="divide-y divide-slate-100">
              {data.recentApplications.map((app) => (
                <div key={app.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{app.company_name}</div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {app.job_role}
                      {app.interview_date ? ` · Interview on ${app.interview_date}` : ''}
                    </div>
                  </div>
                  <div className="shrink-0">
                    <StatusText status={app.status} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Briefcase}
              title="No job applications tracked"
              description="Add roles you are applying for to monitor interview dates and follow-ups."
              action={<Button size="sm" onClick={() => navigate('/applications')}>Add Application</Button>}
            />
          )}
        </Surface>
      </div>
    </div>
  );
}
