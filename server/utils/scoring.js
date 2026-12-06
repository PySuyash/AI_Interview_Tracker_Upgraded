/**
 * Pure scoring, readiness, weakness classification, voice analysis,
 * and streak deduplication rules for AI Interview Tracker.
 */

export function clampScore(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

/**
 * Weighted rubric:
 * Technical accuracy: 35%
 * Conceptual understanding: 25%
 * Relevance: 20%
 * Clarity and structure: 20%
 */
export function computeWeightedAnswerScore({
  technical_accuracy = 0,
  conceptual_understanding = 0,
  relevance = 0,
  clarity_structure = 0,
}) {
  const tech = clampScore(technical_accuracy);
  const concept = clampScore(conceptual_understanding);
  const rel = clampScore(relevance);
  const clarity = clampScore(clarity_structure);
  return Math.round(tech * 0.35 + concept * 0.25 + rel * 0.2 + clarity * 0.2);
}

/**
 * Classify skill trend across attempts.
 * Uses multi-attempt awareness rather than prematurely labeling a user weak from a single strong/mid attempt.
 */
export function classifySkillStatus({ attempts, previousScore, latestScore, averageScore }) {
  const latest = clampScore(latestScore);
  const avg = clampScore(averageScore);
  if (attempts >= 2 && previousScore !== null && previousScore !== undefined) {
    const prev = clampScore(previousScore);
    const delta = latest - prev;
    if (latest >= 80 && delta >= -5) return 'Strong';
    if (delta >= 8) return 'Improving';
    if (delta <= -8 || latest < 60) return 'Needs Attention';
    if (avg >= 75) return 'Strong';
    return 'Stable';
  }
  if (latest >= 80) return 'Strong';
  if (latest < 55) return 'Needs Attention';
  return 'Developing';
}

/**
 * Role-specific transparent Interview Readiness Score (0–100).
 * Preparation indicator — never a hiring guarantee.
 * @param {{ interviews?: any[], skillProgress?: any[], resumes?: any[], studyTasks?: any[], streakDays?: number }} [params]
 */
export function computeReadinessScore({
  interviews = [],
  skillProgress = [],
  resumes = [],
  studyTasks = [],
  streakDays = 0,
} = {}) {
  const completedInterviews = interviews.filter((i) => i.status === 'completed');
  const allEvals = completedInterviews.flatMap((i) =>
    (i.questions || []).filter((q) => q.evaluation && !q.skipped).map((q) => q.evaluation)
  );

  const avgField = (field, fallback = 0) => {
    if (!allEvals.length) return fallback;
    const sum = allEvals.reduce((acc, e) => acc + clampScore(e[field]), 0);
    return Math.round(sum / allEvals.length);
  };

  const technicalSkills = skillProgress.length
    ? Math.round(skillProgress.reduce((a, s) => a + clampScore(s.average_score), 0) / skillProgress.length)
    : avgField('technical_accuracy', 0);

  const conceptualUnderstanding = avgField('conceptual_understanding', technicalSkills);
  const communication = avgField('clarity_structure', 0);
  const problemSolving = Math.round((avgField('technical_accuracy', 0) * 0.6 + avgField('relevance', 0) * 0.4));

  const latestResume = resumes[0];
  let resumeAlignment = 0;
  if (latestResume?.analysis) {
    const skillCount = (latestResume.analysis.technical_skills || []).length;
    const missingCount = (latestResume.analysis.missing_skills || []).length;
    resumeAlignment = clampScore(Math.min(95, 55 + skillCount * 4 - missingCount * 3));
  }

  const completedTasks = studyTasks.filter((t) => t.completed).length;
  const taskRatio = studyTasks.length ? completedTasks / studyTasks.length : 0;
  const consistency = clampScore(
    Math.min(100, completedInterviews.length * 14 + Math.min(streakDays, 10) * 5 + Math.round(taskRatio * 25))
  );

  const overall = clampScore(
    technicalSkills * 0.25 +
      conceptualUnderstanding * 0.2 +
      communication * 0.15 +
      problemSolving * 0.15 +
      resumeAlignment * 0.1 +
      consistency * 0.15
  );

  const previousScores = completedInterviews.map((i) => clampScore(i.overall_score));
  const previousReadiness =
    previousScores.length >= 2
      ? clampScore(overall - Math.round((previousScores[previousScores.length - 1] - previousScores[0]) * 0.4))
      : Math.max(0, overall - (completedInterviews.length ? 4 : 0));

  const improvementPct =
    previousReadiness > 0 ? Math.round(((overall - previousReadiness) / previousReadiness) * 100) : 0;

  const categories = [
    { key: 'technical', label: 'Technical Skills', score: technicalSkills },
    { key: 'conceptual', label: 'Conceptual Understanding', score: conceptualUnderstanding },
    { key: 'communication', label: 'Communication Clarity', score: communication },
    { key: 'problemSolving', label: 'Problem Solving', score: problemSolving },
    { key: 'resumeAlignment', label: 'Resume-Role Alignment', score: resumeAlignment },
    { key: 'consistency', label: 'Mock Consistency', score: consistency },
  ];

  const areasRequiringAttention = categories
    .filter((c) => c.score < 70)
    .sort((a, b) => a.score - b.score)
    .map((c) => c.label);

  return {
    overall,
    previousReadiness,
    improvementPct,
    categories,
    areasRequiringAttention,
    methodologyNote:
      'Preparation indicator weighted across Technical (25%), Conceptual (20%), Communication (15%), Problem Solving (15%), Mock Consistency (15%), and Resume Alignment (10%).',
  };
}

/**
 * Analyze voice transcript speech metrics without fabricating emotion/confidence claims.
 */
export function analyzeSpeechTranscript(transcript, durationSeconds = 0) {
  const cleaned = String(transcript || '').trim();
  const words = cleaned ? cleaned.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  const fillerRegex = /\b(um|uh|like|basically|actually|literally|you know|sort of|kind of)\b/gi;
  const fillerMatches = cleaned.match(fillerRegex) || [];
  const fillerCount = fillerMatches.length;

  const wpm = durationSeconds > 3 ? Math.round((wordCount / durationSeconds) * 60) : null;
  const pauseMatches = cleaned.match(/(\.{3}|—)/g) || [];

  let paceLabel = 'Not measured';
  if (wpm !== null) {
    if (wpm < 105) paceLabel = 'Deliberate / Slow';
    else if (wpm <= 160) paceLabel = 'Conversational / Clear';
    else paceLabel = 'Fast';
  }

  return {
    wordCount,
    durationSeconds: Math.max(0, Math.round(durationSeconds)),
    wordsPerMinute: wpm,
    paceLabel,
    fillerWordCount: fillerCount,
    fillerWordsDetected: [...new Set(fillerMatches.map((m) => m.toLowerCase()))],
    longPauseIndicators: pauseMatches.length,
  };
}

/**
 * Deduplicated daily challenge completion & streak update.
 * Prevents multiple completions of the same challenge slot or same day from inflating streak.
 */
export function applyDailyChallengeCompletion(streakRecord, { dateStr, slot, points }) {
  const key = `${dateStr}:${slot}`;
  const existingKeys = Array.isArray(streakRecord.completed_challenge_keys)
    ? streakRecord.completed_challenge_keys
    : [];

  if (existingKeys.includes(key)) {
    return {
      alreadyCompleted: true,
      streak: streakRecord,
    };
  }

  const nextKeys = [...existingKeys, key];
  const nextPoints = (streakRecord.total_points || 0) + Number(points || 0);

  let nextStreak = streakRecord.current_streak || 0;
  let lastActive = streakRecord.last_active_date || null;

  if (lastActive !== dateStr) {
    // Check if lastActive was yesterday
    const prevDate = new Date(`${dateStr}T00:00:00Z`);
    prevDate.setUTCDate(prevDate.getUTCDate() - 1);
    const yesterdayStr = prevDate.toISOString().slice(0, 10);

    if (lastActive === yesterdayStr) {
      nextStreak += 1;
    } else {
      nextStreak = 1;
    }
    lastActive = dateStr;
  }

  const nextLongest = Math.max(streakRecord.longest_streak || 0, nextStreak);
  const badges = new Set(streakRecord.badges || []);
  if (nextStreak >= 3) badges.add('3-Day Consistency');
  if (nextStreak >= 7) badges.add('7-Day Streak');
  if (nextPoints >= 500) badges.add('500 Prep Points');

  return {
    alreadyCompleted: false,
    streak: {
      ...streakRecord,
      current_streak: nextStreak,
      longest_streak: nextLongest,
      total_points: nextPoints,
      completed_challenge_keys: nextKeys,
      badges: [...badges],
      last_active_date: lastActive,
    },
  };
}

/**
 * Deterministic Demo Mode answer evaluator (clearly labeled source: 'demo').
 * Evaluates expected-point keyword coverage and structure rather than rewarding raw length alone.
 */
export function evaluateAnswerDeterministic({ question, answer }) {
  const trimmed = String(answer || '').trim();
  const lower = trimmed.toLowerCase();
  const expectedPoints = Array.isArray(question?.expected_points) ? question.expected_points : [];

  if (!trimmed || trimmed.length < 15) {
    return {
      technical_accuracy: 20,
      conceptual_understanding: 20,
      relevance: 25,
      clarity_structure: 25,
      total_score: computeWeightedAnswerScore({
        technical_accuracy: 20,
        conceptual_understanding: 20,
        relevance: 25,
        clarity_structure: 25,
      }),
      evaluation_source: 'demo',
      what_did_well: ['Submitted an initial response attempt'],
      what_was_missing: expectedPoints.length
        ? expectedPoints
        : ['Provide a concrete definition, core mechanism, and practical example'],
      incorrect_concepts: [],
      suggested_improvements: [
        'Structure your response with a concise definition, how the mechanism works, and a real-world trade-off or example.',
      ],
      improved_sample_answer: `A strong response on ${question?.topic || 'this topic'} directly addresses: ${(expectedPoints.length ? expectedPoints : ['core mechanism', 'practical usage', 'edge-case trade-offs']).join('; ')}.`,
      follow_up_question: `Can you walk through a real project scenario where ${question?.topic || 'this concept'} caused or prevented a bug?`,
    };
  }

  // Extract meaningful technical tokens from expected points
  const matchedPoints = [];
  const missedPoints = [];
  for (const pt of expectedPoints) {
    const tokens = pt
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 4 && !['with', 'that', 'this', 'from', 'when', 'where', 'have', 'into', 'using'].includes(t));
    const hitCount = tokens.filter((t) => lower.includes(t)).length;
    const hitRatio = tokens.length ? hitCount / tokens.length : 0;
    if (hitRatio >= 0.25 || hitCount >= 2) {
      matchedPoints.push(pt);
    } else {
      missedPoints.push(pt);
    }
  }

  const coverageRatio = expectedPoints.length ? matchedPoints.length / expectedPoints.length : 0.55;
  const sentences = trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 8).length;
  const hasExample = /(example|for instance|such as|in my project|for example|e\.g\.|use case|scenario)/i.test(trimmed);
  const hasComplexityOrTradeoff = /(o\(|trade-?off|overhead|latency|memory|scale|edge case|cleanup|security|index)/i.test(trimmed);

  // Guard against length-padding spam (repeating same word)
  const words = lower.split(/\s+/).filter(Boolean);
  const uniqueRatio = words.length ? new Set(words).size / words.length : 0;
  const repetitionPenalty = uniqueRatio < 0.45 ? 25 : 0;

  const technical_accuracy = clampScore(42 + coverageRatio * 48 + (hasComplexityOrTradeoff ? 7 : 0) - repetitionPenalty);
  const conceptual_understanding = clampScore(40 + coverageRatio * 46 + (hasExample ? 9 : 0) - repetitionPenalty);
  const relevance = clampScore(50 + coverageRatio * 42 - repetitionPenalty);
  const clarity_structure = clampScore(48 + Math.min(sentences, 4) * 9 + (hasExample ? 6 : 0) - repetitionPenalty);

  const total_score = computeWeightedAnswerScore({
    technical_accuracy,
    conceptual_understanding,
    relevance,
    clarity_structure,
  });

  return {
    technical_accuracy,
    conceptual_understanding,
    relevance,
    clarity_structure,
    total_score,
    evaluation_source: 'demo',
    what_did_well: matchedPoints.length
      ? matchedPoints.map((p) => `Addressed key concept: ${p}`)
      : ['Communicated a relevant baseline explanation on the topic'],
    what_was_missing: missedPoints.length
      ? missedPoints
      : ['Consider adding a quantified trade-off or production failure case for top-tier depth'],
    incorrect_concepts: repetitionPenalty > 0 ? ['Response contains repetitive phrasing rather than distinct technical detail'] : [],
    suggested_improvements: [
      missedPoints.length
        ? `Explicitly cover: ${missedPoints[0]}`
        : 'Add a brief production benchmark or edge-case constraint to sharpen senior-level clarity.',
      !hasExample ? 'Include one concrete code or project example to ground the theory.' : 'Keep the explanation concise while highlighting trade-offs.',
    ],
    improved_sample_answer: `In ${question?.topic || 'this area'}, a complete answer covers ${(expectedPoints.length ? expectedPoints : ['the core mechanism', 'practical usage', 'key trade-offs']).join(', ')}. For example, tie the concept directly to how it prevents latency, memory leaks, or correctness bugs in production systems.`,
    follow_up_question: `What edge case or performance trade-off would you watch out for when applying ${question?.topic || 'this concept'} at scale?`,
  };
}
