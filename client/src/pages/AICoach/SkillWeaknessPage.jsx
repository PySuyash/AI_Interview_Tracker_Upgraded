import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { RefreshCw, Mic, TrendingUp, BookOpen, ArrowRight, Compass } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Button,
  Surface,
  PageHeader,
  LoadingSkeleton,
  ScoreBar,
  StatusText,
} from '../../components/ui/UiKit.jsx';

const CORE_SKILL_MAP_DOMAINS = [
  { key: 'JavaScript', matchers: ['javascript', 'closure', 'async', 'promise', 'event loop', 'es6'] },
  { key: 'React', matchers: ['react', 'hooks', 'component', 'jsx', 'state', 'effect'] },
  { key: 'HTML', matchers: ['html', 'semantic', 'accessibility', 'dom', 'aria'] },
  { key: 'CSS', matchers: ['css', 'flexbox', 'grid', 'layout', 'responsive', 'tailwind'] },
  { key: 'TypeScript', matchers: ['typescript', 'type', 'generics', 'interface'] },
  { key: 'Data Structures', matchers: ['data structure', 'algorithm', 'tree', 'graph', 'hash', 'array', 'complexity', 'coding'] },
  { key: 'Problem Solving', matchers: ['problem', 'system design', 'architecture', 'debug', 'optimization', 'sql', 'database', 'api', 'backend'] },
  { key: 'Communication', matchers: ['communication', 'behavioral', 'star', 'hr', 'leadership', 'conflict', 'team'] },
];

function buildSkillMapNodes(evaluatedSkills) {
  const usedIds = new Set();
  const nodes = CORE_SKILL_MAP_DOMAINS.map((domain) => {
    const matched = evaluatedSkills.filter((skill) => {
      const lower = String(skill.topic || '').toLowerCase();
      return domain.matchers.some((m) => lower.includes(m));
    });

    matched.forEach((s) => usedIds.add(s.id));

    if (matched.length === 0) {
      return {
        id: `core-${domain.key}`,
        label: domain.key,
        assessed: false,
        latestScore: null,
        averageScore: null,
        attempts: 0,
        status: 'Not yet assessed',
        delta: null,
        matchedSkills: [],
        history: [],
        recurringMistakes: [],
        recommendedExercises: [
          `Start a focused Technical or Coding interview covering ${domain.key} fundamentals to establish your real baseline.`,
        ],
      };
    }

    const totalAttempts = matched.reduce((acc, s) => acc + (s.attempts || 0), 0);
    const avgLatest = Math.round(matched.reduce((acc, s) => acc + (s.latest_score || 0), 0) / matched.length);
    const avgOverall = Math.round(matched.reduce((acc, s) => acc + (s.average_score || 0), 0) / matched.length);
    const prevList = matched.filter((s) => s.previous_score !== null && s.previous_score !== undefined);
    const prevAvg = prevList.length
      ? Math.round(prevList.reduce((acc, s) => acc + s.previous_score, 0) / prevList.length)
      : null;
    const delta = prevAvg !== null ? avgLatest - prevAvg : null;

    const status =
      avgLatest >= 80
        ? 'Strong'
        : delta !== null && delta >= 8
        ? 'Improving'
        : avgLatest < 60
        ? 'Needs Attention'
        : 'Steady';

    const combinedHistory = matched
      .flatMap((s) => (s.history || []).map((h) => ({ ...h, topic: s.topic })))
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));

    const recurringMistakes = Array.from(
      new Set(matched.flatMap((s) => s.recurring_mistakes || []))
    ).slice(0, 6);

    const recommendedExercises = Array.from(
      new Set(matched.flatMap((s) => s.recommended_exercises || []))
    ).slice(0, 4);

    return {
      id: `core-${domain.key}`,
      label: domain.key,
      assessed: true,
      latestScore: avgLatest,
      averageScore: avgOverall,
      attempts: totalAttempts,
      status,
      delta,
      matchedSkills: matched,
      history: combinedHistory,
      recurringMistakes,
      recommendedExercises,
    };
  });

  // Include any evaluated topics that did not match the 8 core domains
  evaluatedSkills
    .filter((s) => !usedIds.has(s.id))
    .forEach((s) => {
      const delta =
        s.previous_score !== null && s.previous_score !== undefined
          ? s.latest_score - s.previous_score
          : null;
      nodes.push({
        id: s.id,
        label: s.topic,
        assessed: true,
        latestScore: s.latest_score,
        averageScore: s.average_score,
        attempts: s.attempts,
        status: s.status,
        delta,
        matchedSkills: [s],
        history: s.history || [],
        recurringMistakes: s.recurring_mistakes || [],
        recommendedExercises: s.recommended_exercises || [],
      });
    });

  return nodes;
}

export default function SkillWeaknessPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [skills, setSkills] = useState([]);
  const [memoryLog, setMemoryLog] = useState([]);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [selectedNodeId, setSelectedNodeId] = useState('core-JavaScript');
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiRequest('/api/analytics/skills')
      .then((res) => {
        const list = res.skills || [];
        setSkills(list);
        setMemoryLog(res.memoryLog || []);
        const built = buildSkillMapNodes(list);
        const firstAssessed = built.find((n) => n.assessed) || built[0];
        if (firstAssessed) setSelectedNodeId(firstAssessed.id);
      })
      .catch((err) => toast.error(err.message || 'Could not load skill analytics.'))
      .finally(() => setLoading(false));
  }, [toast]);

  const skillNodes = useMemo(() => buildSkillMapNodes(skills), [skills]);
  const activeNode = skillNodes.find((n) => n.id === selectedNodeId) || skillNodes[0] || null;

  const handleRunWeaknessAI = async () => {
    setAnalyzing(true);
    try {
      const res = await apiRequest('/api/ai/analyze-weakness', { method: 'POST' });
      setAiAnalysis(res.analysis);
      toast.success('AI weakness diagnosis updated.');
    } catch (err) {
      toast.error(err.message || 'Weakness analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interactive Skill Map & Weakness Detection"
        subtitle="Inspect assessed competencies across attempts. Unassessed skills remain honestly blank until evaluated in a real interview."
        actions={
          <>
            <Button variant="secondary" onClick={handleRunWeaknessAI} disabled={analyzing || skills.length === 0}>
              <RefreshCw className={`w-4 h-4 ${analyzing ? 'animate-spin' : ''}`} />
              {analyzing ? 'Diagnosing...' : 'Run AI Weakness Diagnosis'}
            </Button>
            <Button onClick={() => navigate('/interview')}>
              <Mic className="w-4 h-4" />
              Practice Weak Topics
            </Button>
          </>
        }
      />

      {aiAnalysis && (
        <Surface className="p-6 bg-indigo-50/40 border-indigo-200 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">AI Weakness Diagnosis</h2>
            <span className="text-xs text-indigo-700 font-medium">
              Source: {aiAnalysis.source === 'demo' ? 'Demo Deterministic Analysis' : 'Google Gemini AI'}
            </span>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{aiAnalysis.summary}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(aiAnalysis.priority_weaknesses || []).map((pw, idx) => (
              <div key={idx} className="p-4 rounded-lg bg-white border border-slate-200">
                <div className="text-sm font-semibold text-slate-900">{pw.topic}</div>
                <p className="text-xs text-red-700 mt-1">Issue: {pw.recurring_issue}</p>
                <p className="text-xs text-slate-600 mt-1">Exercise: {pw.recommended_exercise}</p>
              </div>
            ))}
          </div>
          {aiAnalysis.neglected_topics?.length > 0 && (
            <div className="text-xs text-slate-600">
              <strong>Neglected topics to schedule: </strong>
              {aiAnalysis.neglected_topics.join(' · ')}
            </div>
          )}
        </Surface>
      )}

      {loading ? (
        <Surface className="p-6"><LoadingSkeleton rows={6} /></Surface>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Visual Skill Map Grid */}
          <div className="lg:col-span-7 space-y-4">
            <Surface className="p-5">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-base font-semibold text-slate-900">Interactive Skill Map</h2>
                </div>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {skillNodes.filter((n) => n.assessed).length} / {skillNodes.length} assessed
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {skillNodes.map((node) => {
                  const isSelected = activeNode?.id === node.id;
                  const scoreBarColor = !node.assessed
                    ? 'bg-slate-200'
                    : node.latestScore >= 80
                    ? 'bg-emerald-500'
                    : node.latestScore >= 60
                    ? 'bg-indigo-600'
                    : 'bg-red-500';
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-50/60 dark:bg-indigo-950/60 border-indigo-500 ring-1 ring-indigo-500'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">{node.label}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {node.assessed
                              ? `${node.attempts} ${node.attempts === 1 ? 'attempt' : 'attempts'}${
                                  node.delta !== null ? ` · ${node.delta >= 0 ? '+' : ''}${node.delta}% trend` : ''
                                }`
                              : 'Not yet assessed'}
                          </div>
                        </div>
                        {node.assessed ? (
                          <span className="font-mono tabular-nums text-sm font-bold text-slate-900 shrink-0">
                            {node.latestScore}%
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400 shrink-0">—</span>
                        )}
                      </div>

                      <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${scoreBarColor}`}
                          style={{ width: node.assessed ? `${node.latestScore}%` : '0%' }}
                        />
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        {node.assessed ? (
                          <StatusText status={node.status} />
                        ) : (
                          <span className="text-slate-500">Complete an interview to assess</span>
                        )}
                        <span className="text-indigo-600 font-medium">Inspect</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Surface>

            {/* Detailed Topic Records List */}
            {skills.length > 0 && (
              <Surface className="p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">Evaluated Interview Topics ({skills.length})</h2>
                <div className="space-y-3">
                  {skills.map((skill) => {
                    const delta =
                      skill.previous_score !== null && skill.previous_score !== undefined
                        ? skill.latest_score - skill.previous_score
                        : null;
                    return (
                      <div
                        key={skill.id}
                        className="p-4 rounded-lg border border-slate-200 bg-slate-50/40"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <div>
                            <div className="text-sm font-semibold text-slate-900">{skill.topic}</div>
                            <div className="text-xs text-slate-500 font-mono tabular-nums">
                              Attempts: {skill.attempts}
                              {skill.previous_score !== null ? ` · Prev: ${skill.previous_score}%` : ''}
                              {` · Latest: ${skill.latest_score}%`}
                              {delta !== null ? ` (${delta >= 0 ? '+' : ''}${delta}%)` : ''}
                            </div>
                          </div>
                          <StatusText status={skill.status} />
                        </div>
                        <ScoreBar label="Average Mastery" score={skill.average_score} />
                      </div>
                    );
                  })}
                </div>
              </Surface>
            )}
          </div>

          {/* Interactive Skill Detail Side Panel */}
          <div className="lg:col-span-5 space-y-6">
            {activeNode && (
              <Surface className="p-6 space-y-5 sticky top-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-indigo-700">Selected Skill Details</div>
                    <h2 className="mt-1 text-lg font-bold text-slate-900">{activeNode.label}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {activeNode.assessed
                        ? `${activeNode.attempts} recorded attempts · Latest ${activeNode.latestScore}% · Avg ${activeNode.averageScore}%`
                        : 'Not yet assessed — no simulated scores shown'}
                    </p>
                  </div>
                  {activeNode.assessed && <StatusText status={activeNode.status} />}
                </div>

                {activeNode.assessed ? (
                  <>
                    {activeNode.history.length > 0 && (
                      <div>
                        <div className="text-xs font-semibold text-slate-700 mb-2">Score History</div>
                        <div className="h-44 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={activeNode.history} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                              <Tooltip />
                              <Line
                                type="monotone"
                                dataKey="score"
                                name="Score (%)"
                                stroke="#4F46E5"
                                strokeWidth={2.5}
                                dot={{ r: 4 }}
                                isAnimationActive={false}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}

                    <div className="pt-3 border-t border-slate-100">
                      <h3 className="text-xs font-semibold text-red-800">Weak Concepts & Recurring Mistakes</h3>
                      {activeNode.recurringMistakes.length ? (
                        <ul className="mt-2 space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                          {activeNode.recurringMistakes.map((m, i) => <li key={i}>{m}</li>)}
                        </ul>
                      ) : (
                        <p className="mt-1 text-xs text-slate-500">No recurring errors flagged for this skill.</p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100">
                      <h3 className="text-xs font-semibold text-slate-900">Recommended Practice</h3>
                      <ul className="mt-2 space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                        {(activeNode.recommendedExercises.length
                          ? activeNode.recommendedExercises
                          : [`Run a targeted mock interview focused on ${activeNode.label}.`]
                        ).map((ex, i) => <li key={i}>{ex}</li>)}
                      </ul>
                    </div>
                  </>
                ) : (
                  <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                      <TrendingUp className="w-4 h-4 text-slate-500" />
                      <span>Not Yet Assessed</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      You have not completed an interview evaluating <strong>{activeNode.label}</strong> yet. Start a mock session to record genuine performance history and weak-concept tracking.
                    </p>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100">
                  <Button
                    className="w-full"
                    onClick={() =>
                      navigate(
                        activeNode.label === 'Data Structures'
                          ? '/interview?type=Coding+Interview'
                          : activeNode.label === 'Communication'
                          ? '/interview?type=Behavioral+Interview'
                          : '/interview'
                      )
                    }
                  >
                    Practice {activeNode.label}
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </Surface>
            )}
          </div>
        </div>
      )}

      {/* Persistent Interview Memory Log */}
      <Surface className="p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Persistent Interview Memory Log</h2>
            <p className="text-xs text-slate-500">
              Questions previously asked and evaluated. Future interviews automatically avoid duplicates and probe missed concepts.
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs text-slate-500">{memoryLog.length} recorded</span>
        </div>

        {memoryLog.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
            <BookOpen className="w-5 h-5 text-slate-400" />
            <span>Your interview memory builds automatically as you answer questions.</span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {memoryLog.slice(0, 10).map((item, idx) => (
              <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-indigo-700">
                    {item.topic} · {(item.date || '').slice(0, 10)}
                  </div>
                  <div className="text-sm text-slate-900 mt-0.5">{item.question}</div>
                  {item.missing?.[0] && (
                    <div className="text-xs text-slate-500 mt-0.5">Key gap noted: {item.missing[0]}</div>
                  )}
                </div>
                <div className="font-mono tabular-nums text-sm font-bold text-slate-900 shrink-0">
                  {item.score}%
                </div>
              </div>
            ))}
          </div>
        )}
      </Surface>
    </div>
  );
}
