import { Type } from '@google/genai';
import { generateStructuredJson } from './client.js';
import { clampScore } from '../../utils/scoring.js';
import { AI_SCORE_DISCLAIMER } from './answerEvaluator.js';

const REPORT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    overall_summary: { type: Type.STRING },
    strongest_areas: { type: Type.ARRAY, items: { type: Type.STRING } },
    weakest_areas: { type: Type.ARRAY, items: { type: Type.STRING } },
    missing_technical_concepts: { type: Type.ARRAY, items: { type: Type.STRING } },
    improvement_recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
    suggested_practice_topics: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'overall_summary',
    'strongest_areas',
    'weakest_areas',
    'missing_technical_concepts',
    'improvement_recommendations',
    'suggested_practice_topics',
  ],
};

function computeBreakdown(evaluatedQuestions) {
  if (!evaluatedQuestions.length) {
    return {
      technical_accuracy: 0,
      conceptual_understanding: 0,
      completeness: 0,
      relevance: 0,
      communication_clarity: 0,
      problem_solving: 0,
    };
  }
  const avg = (fn) =>
    Math.round(evaluatedQuestions.reduce((sum, q) => sum + clampScore(fn(q.evaluation)), 0) / evaluatedQuestions.length);

  return {
    technical_accuracy: avg((e) => e.technical_accuracy),
    conceptual_understanding: avg((e) => e.conceptual_understanding),
    completeness: avg((e) => e.completeness ?? e.technical_accuracy),
    relevance: avg((e) => e.relevance),
    communication_clarity: avg((e) => e.communication_clarity ?? e.clarity_structure),
    problem_solving: avg((e) => e.problem_solving ?? e.conceptual_understanding),
  };
}

export async function generateInterviewReport({ interview, demoMode = false }) {
  const evaluated = (interview.questions || []).filter((q) => q.evaluation && !q.skipped);
  const totalScore = evaluated.length
    ? Math.round(evaluated.reduce((acc, q) => acc + clampScore(q.evaluation.total_score), 0) / evaluated.length)
    : 0;
  const breakdown = computeBreakdown(evaluated);

  const incorrectQuestions = evaluated
    .filter((q) => clampScore(q.evaluation.total_score) < 65 || (q.evaluation.incorrect_statements || []).length > 0)
    .map((q) => ({
      question_id: q.id,
      topic: q.topic,
      question_text: q.question_text,
      score: clampScore(q.evaluation.total_score),
      incorrect_statements: q.evaluation.incorrect_statements || q.evaluation.incorrect_concepts || [],
    }));

  const missingConcepts = [...new Set(evaluated.flatMap((q) => q.evaluation.missing_concepts || q.evaluation.what_was_missing || []))].slice(0, 8);
  const strengths = [...new Set(evaluated.flatMap((q) => q.evaluation.strengths || q.evaluation.what_did_well || []))].slice(0, 5);
  const weaknesses = [...new Set(evaluated.flatMap((q) => q.evaluation.weaknesses || q.evaluation.what_was_missing || []))].slice(0, 5);
  const weakTopics = [...new Set(evaluated.filter((q) => clampScore(q.evaluation.total_score) < 72).map((q) => q.topic))];
  const strongTopics = [...new Set(evaluated.filter((q) => clampScore(q.evaluation.total_score) >= 75).map((q) => q.topic))];

  if (demoMode || evaluated.length === 0) {
    return {
      total_score: totalScore,
      overall_score: totalScore,
      answered_count: evaluated.length,
      skipped_count: (interview.questions || []).filter((q) => q.skipped || !q.answered_at).length,
      performance_breakdown: breakdown,
      strongest_areas: strongTopics.length ? strongTopics : strengths.slice(0, 3),
      weakest_areas: weakTopics.length ? weakTopics : weaknesses.slice(0, 3),
      questions_answered_incorrectly: incorrectQuestions,
      missing_technical_concepts: missingConcepts,
      strengths: strengths.length ? strengths : ['Completed the mock interview session'],
      weaknesses: weaknesses.length ? weaknesses : ['Practice higher difficulty scenarios to expand edge-case depth'],
      improvement_recommendations: [
        ...(weakTopics[0] ? [`Revisit core fundamentals and edge cases in ${weakTopics[0]}.`] : []),
        'Structure responses with a direct definition, production example, and explicit trade-offs.',
        'Re-test missed concepts in a follow-up interview within 3–5 days.',
      ],
      recommended_improvements: [
        ...(weakTopics[0] ? [`Revisit core fundamentals and edge cases in ${weakTopics[0]}.`] : []),
        'Structure responses with a direct definition, production example, and explicit trade-offs.',
      ],
      suggested_practice_topics: weakTopics.length ? weakTopics : [interview.job_role, 'System Design', 'Edge-Case Testing'],
      overall_summary:
        evaluated.length > 0
          ? `Completed ${evaluated.length} evaluated question(s) for ${interview.job_role} (${interview.interview_type}) with an approximate score of ${totalScore}%. Focus next on ${weakTopics.join(', ') || 'advancing to harder trade-off questions'}.`
          : `Session ended with no answered questions. Complete at least one prompt to receive a full performance breakdown.`,
      score_disclaimer: AI_SCORE_DISCLAIMER,
      report_source: demoMode ? 'demo' : 'gemini',
    };
  }

  const transcript = evaluated
    .map(
      (q, i) =>
        `Q${i + 1} [${q.topic} · ${q.difficulty}] Score ${q.evaluation.total_score}%:\nQuestion: ${q.question_text}\nMissing: ${(q.evaluation.missing_concepts || []).join('; ')}\nIncorrect: ${(q.evaluation.incorrect_statements || []).join('; ')}`
    )
    .join('\n\n');

  const prompt = `Generate a comprehensive end-of-interview coaching report for a ${interview.job_role} (${interview.interview_type}, ${interview.difficulty}) session.
Overall Score: ${totalScore}%
Criterion Averages: ${JSON.stringify(breakdown)}

QUESTION EVALUATIONS:
${transcript}

Synthesize: overall_summary (2-3 candid sentences), strongest_areas, weakest_areas, missing_technical_concepts, improvement_recommendations, and suggested_practice_topics.`;

  const aiReport = await generateStructuredJson({
    prompt,
    systemInstruction:
      'You are a candid senior engineering coach writing an actionable post-interview debrief grounded strictly in the candidate performance data provided.',
    responseSchema: REPORT_SCHEMA,
  });

  return {
    total_score: totalScore,
    overall_score: totalScore,
    answered_count: evaluated.length,
    skipped_count: (interview.questions || []).filter((q) => q.skipped || !q.answered_at).length,
    performance_breakdown: breakdown,
    strongest_areas: aiReport.strongest_areas || strongTopics,
    weakest_areas: aiReport.weakest_areas || weakTopics,
    questions_answered_incorrectly: incorrectQuestions,
    missing_technical_concepts: aiReport.missing_technical_concepts || missingConcepts,
    strengths: aiReport.strongest_areas?.length ? aiReport.strongest_areas : strengths,
    weaknesses: aiReport.weakest_areas?.length ? aiReport.weakest_areas : weaknesses,
    improvement_recommendations: aiReport.improvement_recommendations || [],
    recommended_improvements: aiReport.improvement_recommendations || [],
    suggested_practice_topics: aiReport.suggested_practice_topics || weakTopics,
    overall_summary: aiReport.overall_summary || '',
    score_disclaimer: AI_SCORE_DISCLAIMER,
    report_source: 'gemini',
  };
}
