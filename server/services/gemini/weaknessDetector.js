import { Type } from '@google/genai';
import { generateStructuredJson } from './client.js';

const WEAKNESS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    priority_weaknesses: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING },
          recurring_issue: { type: Type.STRING },
          recommended_exercise: { type: Type.STRING },
        },
        required: ['topic', 'recurring_issue', 'recommended_exercise'],
      },
    },
    neglected_topics: { type: Type.ARRAY, items: { type: Type.STRING } },
    actionable_recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['summary', 'priority_weaknesses', 'neglected_topics', 'actionable_recommendations'],
};

export async function analyzeWeaknesses({ skillProgress = [], targetRole = 'Software Engineer', demoMode = false }) {
  const weakSkills = skillProgress
    .filter((s) => s.status === 'Needs Attention' || s.average_score < 70)
    .sort((a, b) => a.latest_score - b.latest_score);

  if (demoMode || skillProgress.length === 0) {
    return {
      source: 'demo',
      summary:
        weakSkills.length > 0
          ? `Historical evaluations across ${skillProgress.length} tracked topics highlight ${weakSkills.map((w) => w.topic).join(' and ')} as top revision priorities for ${targetRole}.`
          : `Complete at least 2 mock interview topics to establish multi-attempt weakness trends for ${targetRole}.`,
      priority_weaknesses: weakSkills.slice(0, 4).map((w) => ({
        topic: w.topic,
        recurring_issue: w.recurring_mistakes?.[0] || `Latest score (${w.latest_score}%) is below the 70% readiness threshold.`,
        recommended_exercise:
          w.recommended_exercises?.[0] || `Complete a focused 5-question ${w.topic} drill emphasizing edge cases and trade-offs.`,
      })),
      neglected_topics: ['Automated Testing & QA', 'Concurrency & Error Handling'].filter(
        (t) => !skillProgress.some((s) => s.topic.toLowerCase().includes(t.split(' ')[0].toLowerCase()))
      ),
      actionable_recommendations: [
        weakSkills[0]
          ? `Schedule two 30-minute practice blocks on ${weakSkills[0].topic} before your next mock round.`
          : 'Run a baseline Technical Mock Interview to populate your skill map.',
        'Re-test improving topics after 4–5 days to lock in long-term retention.',
      ],
    };
  }

  const prompt = `Analyze this candidate's historical interview performance for "${targetRole}".
Skill History:
${JSON.stringify(
  skillProgress.map((s) => ({
    topic: s.topic,
    attempts: s.attempts,
    previous_score: s.previous_score,
    latest_score: s.latest_score,
    status: s.status,
    recurring_mistakes: s.recurring_mistakes,
  })),
  null,
  2
)}
Provide a concise weakness analysis, neglected topics relevant to ${targetRole}, and concrete targeted revision exercises.`;

  const result = await generateStructuredJson({
    prompt,
    systemInstruction:
      'You are an engineering mentor analyzing longitudinal interview performance across multiple attempts to pinpoint recurring misconceptions.',
    responseSchema: WEAKNESS_SCHEMA,
  });

  return { ...result, source: 'gemini' };
}
