import { Type } from '@google/genai';
import { generateStructuredJson } from './client.js';

const FOLLOW_UP_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    question_text: { type: Type.STRING },
    topic: { type: Type.STRING },
    rationale: { type: Type.STRING },
    expected_points: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['question_text', 'topic', 'rationale', 'expected_points'],
};

export async function generateFollowUp({ question, answer, evaluation, demoMode = false }) {
  if (demoMode) {
    const missing = evaluation?.what_was_missing?.[0] || `production trade-offs in ${question?.topic || 'this topic'}`;
    return {
      source: 'demo',
      question_text:
        evaluation?.follow_up_question ||
        `Building on your answer about ${question?.topic || 'this topic'}, how would you address ${missing.toLowerCase()}?`,
      topic: question?.topic || 'Follow-Up',
      rationale: 'Targets the primary gap identified in the previous answer.',
      expected_points: [
        'Directly addresses the missing edge case or mechanism',
        'Provides a concrete technical or project trade-off',
      ],
    };
  }

  const prompt = `Generate one sharp, natural interviewer follow-up question probing a gap or deeper edge case in the candidate's answer.
Original Question (${question?.topic}): ${question?.question_text}
Candidate Answer: ${String(answer || '').slice(0, 3000)}
Identified Gaps: ${(evaluation?.what_was_missing || []).join('; ')}`;

  const result = await generateStructuredJson({
    prompt,
    systemInstruction: 'You are a technical interviewer asking one concise, probing follow-up question.',
    responseSchema: FOLLOW_UP_SCHEMA,
  });

  return { ...result, source: 'gemini' };
}
