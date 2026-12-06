import { Type } from '@google/genai';
import { generateStructuredJson } from './client.js';
import { computeWeightedAnswerScore, evaluateAnswerDeterministic, clampScore } from '../../utils/scoring.js';

export const AI_SCORE_DISCLAIMER =
  'AI scores are approximate practice assessments based on rubric alignment and are not guaranteed objective hiring judgments.';

const EVALUATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    technical_accuracy: { type: Type.INTEGER },
    conceptual_understanding: { type: Type.INTEGER },
    completeness: { type: Type.INTEGER },
    relevance: { type: Type.INTEGER },
    communication_clarity: { type: Type.INTEGER },
    problem_solving: { type: Type.INTEGER },
    correct_concepts: { type: Type.ARRAY, items: { type: Type.STRING } },
    missing_concepts: { type: Type.ARRAY, items: { type: Type.STRING } },
    incorrect_statements: { type: Type.ARRAY, items: { type: Type.STRING } },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
    detailed_feedback: { type: Type.STRING },
    suggested_improved_answer: { type: Type.STRING },
    follow_up_question: { type: Type.STRING },
    should_follow_up: { type: Type.BOOLEAN },
    recommended_next_difficulty: { type: Type.STRING },
  },
  required: [
    'technical_accuracy',
    'conceptual_understanding',
    'completeness',
    'relevance',
    'communication_clarity',
    'problem_solving',
    'correct_concepts',
    'missing_concepts',
    'incorrect_statements',
    'strengths',
    'weaknesses',
    'detailed_feedback',
    'suggested_improved_answer',
    'follow_up_question',
    'should_follow_up',
    'recommended_next_difficulty',
  ],
};

const CODING_EVAL_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    technical_accuracy: { type: Type.INTEGER },
    conceptual_understanding: { type: Type.INTEGER },
    completeness: { type: Type.INTEGER },
    relevance: { type: Type.INTEGER },
    communication_clarity: { type: Type.INTEGER },
    problem_solving: { type: Type.INTEGER },
    time_complexity: { type: Type.STRING },
    space_complexity: { type: Type.STRING },
    correct_concepts: { type: Type.ARRAY, items: { type: Type.STRING } },
    missing_concepts: { type: Type.ARRAY, items: { type: Type.STRING } },
    incorrect_statements: { type: Type.ARRAY, items: { type: Type.STRING } },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
    detailed_feedback: { type: Type.STRING },
    suggested_improved_answer: { type: Type.STRING },
    follow_up_question: { type: Type.STRING },
    should_follow_up: { type: Type.BOOLEAN },
    recommended_next_difficulty: { type: Type.STRING },
  },
  required: [
    'technical_accuracy',
    'conceptual_understanding',
    'completeness',
    'relevance',
    'communication_clarity',
    'problem_solving',
    'time_complexity',
    'space_complexity',
    'correct_concepts',
    'missing_concepts',
    'incorrect_statements',
    'strengths',
    'weaknesses',
    'detailed_feedback',
    'suggested_improved_answer',
    'follow_up_question',
    'should_follow_up',
    'recommended_next_difficulty',
  ],
};

export function computeAdaptedDifficulty(currentDifficulty, score) {
  const levels = ['Beginner', 'Intermediate', 'Advanced'];
  const idx = Math.max(0, levels.indexOf(currentDifficulty || 'Intermediate'));
  if (score >= 84 && idx < levels.length - 1) return levels[idx + 1];
  if (score < 48 && idx > 0) return levels[idx - 1];
  return levels[idx];
}

export function normalizeSixCriterionEvaluation(raw, source, currentDifficulty) {
  const technical_accuracy = clampScore(raw.technical_accuracy);
  const conceptual_understanding = clampScore(raw.conceptual_understanding);
  const completeness = clampScore(raw.completeness ?? Math.round((technical_accuracy + conceptual_understanding) / 2));
  const relevance = clampScore(raw.relevance);
  const communication_clarity = clampScore(raw.communication_clarity ?? raw.clarity_structure);
  const problem_solving = clampScore(raw.problem_solving ?? conceptual_understanding);

  // Weighted 6-criterion composite aligned with core rubric
  const overall_score = clampScore(
    Math.round(
      technical_accuracy * 0.25 +
        conceptual_understanding * 0.2 +
        completeness * 0.15 +
        relevance * 0.15 +
        communication_clarity * 0.12 +
        problem_solving * 0.13
    )
  );

  const recommended_next_difficulty = ['Beginner', 'Intermediate', 'Advanced'].includes(raw.recommended_next_difficulty)
    ? raw.recommended_next_difficulty
    : computeAdaptedDifficulty(currentDifficulty, overall_score);

  return {
    technical_accuracy,
    conceptual_understanding,
    completeness,
    relevance,
    communication_clarity,
    clarity_structure: communication_clarity,
    problem_solving,
    overall_score,
    total_score: overall_score,
    evaluation_source: source,
    score_disclaimer: AI_SCORE_DISCLAIMER,
    correct_concepts: raw.correct_concepts || raw.what_did_well || [],
    missing_concepts: raw.missing_concepts || raw.what_was_missing || [],
    incorrect_statements: raw.incorrect_statements || raw.incorrect_concepts || [],
    incorrect_concepts: raw.incorrect_statements || raw.incorrect_concepts || [],
    strengths: raw.strengths || raw.what_did_well || [],
    what_did_well: raw.strengths || raw.what_did_well || [],
    weaknesses: raw.weaknesses || raw.what_was_missing || [],
    what_was_missing: raw.weaknesses || raw.what_was_missing || [],
    suggested_improvements: raw.weaknesses?.length
      ? raw.weaknesses.map((w) => `Address gap: ${w}`)
      : raw.suggested_improvements || [],
    detailed_feedback:
      raw.detailed_feedback ||
      'Review the highlighted strengths and missing concepts below to tighten your explanation.',
    suggested_improved_answer: raw.suggested_improved_answer || raw.improved_sample_answer || '',
    improved_sample_answer: raw.suggested_improved_answer || raw.improved_sample_answer || '',
    follow_up_question: raw.follow_up_question || '',
    should_follow_up: Boolean(raw.should_follow_up && raw.follow_up_question),
    recommended_next_difficulty,
    time_complexity: raw.time_complexity || null,
    space_complexity: raw.space_complexity || null,
  };
}

export async function evaluateAnswer({
  question,
  answer,
  jobRole = 'Software Engineer',
  difficulty = 'Intermediate',
  conversationHistory = [],
  demoMode = false,
}) {
  if (demoMode) {
    const base = evaluateAnswerDeterministic({ question, answer });
    const nextDiff = computeAdaptedDifficulty(difficulty, base.total_score);
    return normalizeSixCriterionEvaluation(
      {
        ...base,
        completeness: clampScore(Math.round((base.technical_accuracy + base.relevance) / 2)),
        communication_clarity: base.clarity_structure,
        problem_solving: clampScore(Math.round((base.conceptual_understanding + base.technical_accuracy) / 2)),
        correct_concepts: base.what_did_well,
        missing_concepts: base.what_was_missing,
        incorrect_statements: base.incorrect_concepts,
        strengths: base.what_did_well,
        weaknesses: base.what_was_missing,
        detailed_feedback: `Demo deterministic assessment for ${question?.topic || 'this topic'}: evaluated concept coverage, relevance, and clarity against expected rubric points.`,
        suggested_improved_answer: base.improved_sample_answer,
        should_follow_up: base.total_score >= 45 && base.total_score <= 82,
        recommended_next_difficulty: nextDiff,
      },
      'demo',
      difficulty
    );
  }

  const expectedPointsText = (question?.expected_points || []).map((p) => `- ${p}`).join('\n');
  const contextText = conversationHistory.length
    ? `\nRECENT INTERVIEW CONTEXT:\n${conversationHistory
        .slice(-3)
        .map((c) => `- [${c.topic}] Q: ${c.question} -> Score ${c.score}%`)
        .join('\n')}`
    : '';

  const prompt = `Evaluate the candidate's interview answer objectively using the six rubric criteria (0-100 each).
Role: ${jobRole} | Current Difficulty: ${difficulty} | Topic: ${question?.topic || 'General'}
Question: ${question?.question_text}
Expected Key Concepts / Rubric:
${expectedPointsText || '- Accurate, complete, relevant, well-structured response'}
${contextText}

Candidate Answer:
${String(answer || '').slice(0, 6500)}

SCORING CRITERIA (0-100 each):
1. technical_accuracy: Factual correctness and absence of technical errors.
2. conceptual_understanding: Depth of mental model, why mechanisms work, and trade-offs.
3. completeness: Coverage of expected concepts and edge cases.
4. relevance: Directly answers the question without dodging or filler.
5. communication_clarity: Clear structure, concise phrasing, concrete examples.
6. problem_solving: Analytical reasoning, edge-case awareness, and practical debugging/design thinking.

RULES:
- Never inflate scores merely because an answer is long.
- Set should_follow_up=true if probing a gap or deeper edge case would be natural in a real interview.
- Recommend recommended_next_difficulty as one of: "Beginner", "Intermediate", or "Advanced".`;

  const raw = await generateStructuredJson({
    prompt,
    systemInstruction:
      'You are a calibrated senior engineering interviewer evaluating candidate responses honestly against an explicit 6-criterion rubric.',
    responseSchema: EVALUATION_SCHEMA,
  });

  // Also ensure compatibility with weighted scorer when validating
  computeWeightedAnswerScore({
    technical_accuracy: raw.technical_accuracy,
    conceptual_understanding: raw.conceptual_understanding,
    relevance: raw.relevance,
    clarity_structure: raw.communication_clarity,
  });

  return normalizeSixCriterionEvaluation(raw, 'gemini', difficulty);
}

/**
 * Evaluates a coding submission grounded in actual sandbox test-case execution results.
 * Never executes arbitrary user code on the Node.js server.
 */
export async function evaluateCodingSubmission({
  question,
  code,
  language = 'javascript',
  testResults = [],
  jobRole = 'Software Engineer',
  difficulty = 'Intermediate',
  demoMode = false,
}) {
  const totalTests = testResults.length;
  const passedTests = testResults.filter((t) => t.passed).length;
  const passRatio = totalTests > 0 ? passedTests / totalTests : 0;

  if (demoMode) {
    const baseScore = totalTests > 0 ? Math.round(passRatio * 88 + (String(code || '').trim().length > 40 ? 8 : 0)) : 55;
    const clamped = clampScore(baseScore);
    const failedLabels = testResults.filter((t) => !t.passed).map((t) => t.label);
    return normalizeSixCriterionEvaluation(
      {
        technical_accuracy: clamped,
        conceptual_understanding: clampScore(clamped - 2),
        completeness: clampScore(Math.round(passRatio * 100)),
        relevance: 92,
        communication_clarity: clampScore(String(code || '').includes('//') ? 82 : 74),
        problem_solving: clamped,
        time_complexity: 'O(n) estimated (verify nested loops)',
        space_complexity: 'O(n) auxiliary space',
        correct_concepts: [
          `Passed ${passedTests} of ${totalTests} sandbox test cases`,
          ...(passedTests === totalTests && totalTests > 0 ? ['Handled all provided edge cases cleanly'] : []),
        ],
        missing_concepts: failedLabels.length
          ? [`Failed test cases: ${failedLabels.join(', ')}`]
          : ['Consider documenting boundary assumptions explicitly'],
        incorrect_statements: failedLabels.length
          ? [`Output mismatch on ${failedLabels[0]}`]
          : [],
        strengths: [
          passedTests > 0 ? `Verified working behavior across ${passedTests}/${totalTests} test cases` : 'Submitted a structured solution attempt',
        ],
        weaknesses: failedLabels.length
          ? [`Fix failing edge cases: ${failedLabels.join(', ')}`]
          : ['Add explicit empty/invalid input guards if required in production'],
        detailed_feedback: `Sandbox test verification completed (${passedTests}/${totalTests} passing). Demo code review evaluated correctness from actual test outputs rather than guessing.`,
        suggested_improved_answer: question?.coding_problem?.starter_code || '// Ensure all edge-case test inputs return the expected JSON output.',
        follow_up_question: 'How would your solution behave if the input size scaled to 10 million elements?',
        should_follow_up: true,
        recommended_next_difficulty: computeAdaptedDifficulty(difficulty, clamped),
      },
      'demo',
      difficulty
    );
  }

  const testSummary = testResults.length
    ? testResults
        .map(
          (t) =>
            `- [${t.passed ? 'PASS' : 'FAIL'}] ${t.label}: input=${t.input_json} | expected=${t.expected_json} | actual=${t.actual_json ?? t.error ?? 'N/A'} (${t.durationMs ?? 0}ms)`
        )
        .join('\n')
    : 'No automated test results were provided.';

  const prompt = `Review the candidate's ${language} coding solution using the verified sandbox test-case results below.
Role: ${jobRole} | Difficulty: ${difficulty} | Topic: ${question?.topic || 'Coding'}
Problem: ${question?.question_text}
Expected Concepts: ${(question?.expected_points || []).join('; ')}

VERIFIED SANDBOX TEST CASE RESULTS (${passedTests}/${totalTests} passed):
${testSummary}

CANDIDATE CODE:
\`\`\`${language}
${String(code || '').slice(0, 8000)}
\`\`\`

CRITICAL: Base correctness strictly on the actual sandbox test results above. Explain code quality, correctness, time & space complexity, edge cases, and concrete improvements.`;

  const raw = await generateStructuredJson({
    prompt,
    systemInstruction:
      'You are a staff software engineer conducting a coding interview review grounded strictly in verified test-case execution outputs.',
    responseSchema: CODING_EVAL_SCHEMA,
  });

  // Prevent AI from awarding high technical accuracy if majority of tests failed
  if (totalTests > 0 && passRatio < 0.5) {
    raw.technical_accuracy = Math.min(raw.technical_accuracy, Math.round(passRatio * 100 + 25));
    raw.completeness = Math.min(raw.completeness, Math.round(passRatio * 100 + 15));
  }

  return normalizeSixCriterionEvaluation(raw, 'gemini', difficulty);
}
