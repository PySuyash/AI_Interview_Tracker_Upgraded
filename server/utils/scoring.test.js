import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWeightedAnswerScore,
  classifySkillStatus,
  computeReadinessScore,
  analyzeSpeechTranscript,
  applyDailyChallengeCompletion,
  evaluateAnswerDeterministic,
} from './scoring.js';

test('computeWeightedAnswerScore enforces 35/25/20/20 weights', () => {
  const score = computeWeightedAnswerScore({
    technical_accuracy: 100,
    conceptual_understanding: 80,
    relevance: 60,
    clarity_structure: 50,
  });
  // 35 + 20 + 12 + 10 = 77
  assert.equal(score, 77);
});

test('classifySkillStatus tracks improvement and regression across attempts', () => {
  assert.equal(
    classifySkillStatus({ attempts: 2, previousScore: 45, latestScore: 75, averageScore: 60 }),
    'Improving'
  );
  assert.equal(
    classifySkillStatus({ attempts: 2, previousScore: 60, latestScore: 40, averageScore: 50 }),
    'Needs Attention'
  );
  assert.equal(
    classifySkillStatus({ attempts: 2, previousScore: 82, latestScore: 86, averageScore: 84 }),
    'Strong'
  );
});

test('applyDailyChallengeCompletion deduplicates same-day same-slot completion', () => {
  const base = {
    current_streak: 2,
    longest_streak: 2,
    total_points: 100,
    completed_challenge_keys: [],
    badges: [],
    last_active_date: '2026-12-02',
  };

  const first = applyDailyChallengeCompletion(base, {
    dateStr: '2026-12-03',
    slot: 'technical',
    points: 25,
  });
  assert.equal(first.alreadyCompleted, false);
  assert.equal(first.streak.current_streak, 3);
  assert.equal(first.streak.total_points, 125);

  // Submitting same challenge again must not increment streak or points
  const duplicate = applyDailyChallengeCompletion(first.streak, {
    dateStr: '2026-12-03',
    slot: 'technical',
    points: 25,
  });
  assert.equal(duplicate.alreadyCompleted, true);
  assert.equal(duplicate.streak.current_streak, 3);
  assert.equal(duplicate.streak.total_points, 125);

  // Completing a second distinct slot on the same day adds points without double-incrementing streak
  const secondSlot = applyDailyChallengeCompletion(first.streak, {
    dateStr: '2026-12-03',
    slot: 'coding',
    points: 35,
  });
  assert.equal(secondSlot.alreadyCompleted, false);
  assert.equal(secondSlot.streak.current_streak, 3);
  assert.equal(secondSlot.streak.total_points, 160);
});

test('evaluateAnswerDeterministic penalizes repetitive length padding and rewards concept coverage', () => {
  const question = {
    topic: 'JavaScript Closures',
    expected_points: [
      'Inner function retains lexical environment variables',
      'Practical encapsulation or debounce example',
    ],
  };

  const spam = evaluateAnswerDeterministic({
    question,
    answer: 'closure '.repeat(40),
  });
  const strong = evaluateAnswerDeterministic({
    question,
    answer:
      'A closure lets an inner function retain access to its lexical environment variables after the outer function returns. For example, a debounce helper encapsulates timerId to prevent redundant API latency overhead.',
  });

  assert.ok(strong.total_score > spam.total_score + 20);
  assert.equal(strong.evaluation_source, 'demo');
});

test('analyzeSpeechTranscript measures WPM and filler words accurately', () => {
  const metrics = analyzeSpeechTranscript(
    'Um basically a closure retains outer scope variables, like when building a debounce utility.',
    10
  );
  assert.equal(metrics.fillerWordCount, 3);
  assert.ok(metrics.wordsPerMinute !== null && metrics.wordsPerMinute > 0);
});

test('computeReadinessScore returns bounded 0-100 score and category breakdown', () => {
  const result = computeReadinessScore({
    interviews: [
      {
        status: 'completed',
        overall_score: 78,
        questions: [
          {
            skipped: false,
            evaluation: {
              technical_accuracy: 80,
              conceptual_understanding: 76,
              relevance: 82,
              clarity_structure: 74,
            },
          },
        ],
      },
    ],
    skillProgress: [{ average_score: 79 }],
    resumes: [{ analysis: { technical_skills: ['React', 'Node', 'SQL'], missing_skills: ['Redis'] } }],
    studyTasks: [{ completed: true }, { completed: false }],
    streakDays: 4,
  });

  assert.ok(result.overall >= 0 && result.overall <= 100);
  assert.equal(result.categories.length, 6);
});

test('evaluateAnswer and evaluateCodingSubmission return 6-criterion structure with AI disclaimer in demo mode', async () => {
  const { evaluateAnswer, evaluateCodingSubmission, AI_SCORE_DISCLAIMER } = await import(
    '../services/gemini/answerEvaluator.js'
  );

  const textEval = await evaluateAnswer({
    question: {
      topic: 'React Hooks',
      question_text: 'Explain useEffect cleanup functions.',
      expected_points: ['Prevent memory leaks', 'Runs before re-run and unmount'],
    },
    answer:
      'A useEffect cleanup function runs before the effect re-runs and on component unmount to clear timers, abort fetches, and prevent memory leaks.',
    jobRole: 'Frontend Developer',
    difficulty: 'Intermediate',
    demoMode: true,
  });

  assert.equal(textEval.evaluation_source, 'demo');
  assert.equal(textEval.score_disclaimer, AI_SCORE_DISCLAIMER);
  assert.ok(typeof textEval.completeness === 'number');
  assert.ok(typeof textEval.communication_clarity === 'number');
  assert.ok(typeof textEval.problem_solving === 'number');
  assert.ok(['Beginner', 'Intermediate', 'Advanced'].includes(textEval.recommended_next_difficulty));

  const sampleResults = [
    { label: 'Case 1', input_json: '[[2,7,11,15],9]', expected_json: '[0,1]', actual_json: '[0,1]', passed: true },
    { label: 'Case 2', input_json: '[[3,2,4],6]', expected_json: '[1,2]', actual_json: '[1,2]', passed: true },
  ];

  const codeEval = await evaluateCodingSubmission({
    question: { topic: 'Two Sum', question_text: 'Return indices adding up to target.' },
    code: 'function twoSum(nums, target) { const m = new Map(); for (let i=0;i<nums.length;i++){ if(m.has(target-nums[i])) return [m.get(target-nums[i]), i]; m.set(nums[i], i); } return []; }',
    testResults: sampleResults,
    demoMode: true,
  });

  assert.equal(codeEval.evaluation_source, 'demo');
  assert.ok(codeEval.overall_score >= 80);
  assert.ok(codeEval.time_complexity);
});

test('Live Mode Gemini client throws 503 GEMINI_NOT_CONFIGURED when GEMINI_API_KEY is absent', async () => {
  const { generateStructuredJson } = await import('../services/gemini/client.js');
  const prevKey = process.env.GEMINI_API_KEY;
  try {
    process.env.GEMINI_API_KEY = '';
    await assert.rejects(
      () => generateStructuredJson({ prompt: 'Hello', systemInstruction: 'Test' }),
      (err) => err?.statusCode === 503 && err?.code === 'GEMINI_NOT_CONFIGURED'
    );
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    else delete process.env.GEMINI_API_KEY;
  }
});
