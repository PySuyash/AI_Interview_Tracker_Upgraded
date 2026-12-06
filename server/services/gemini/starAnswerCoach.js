import { Type } from '@google/genai';
import { generateStructuredJson } from './client.js';

const STAR_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    completeness_score: { type: Type.INTEGER },
    missing_details: { type: Type.ARRAY, items: { type: Type.STRING } },
    structure_feedback: { type: Type.STRING },
    polished_answer: { type: Type.STRING },
    communication_tips: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'completeness_score',
    'missing_details',
    'structure_feedback',
    'polished_answer',
    'communication_tips',
  ],
};

export async function coachStarAnswer({ question, situation, task, action, result, demoMode = false }) {
  if (demoMode) {
    const missing = [];
    if (situation.trim().length < 25) missing.push('Situation: add clearer context on team, project, or constraints.');
    if (task.trim().length < 20) missing.push('Task: clarify your exact personal responsibility.');
    if (action.trim().length < 35) missing.push('Action: walk step-by-step through what YOU specifically executed.');
    if (!/\d|%/.test(result)) missing.push('Result: add a concrete outcome or measurable metric if available.');

    const score = Math.max(45, 92 - missing.length * 12);
    const polished = `${situation.trim()} ${task.trim()} To solve this, ${action.trim()} As a result, ${result.trim()}`;

    return {
      source: 'demo',
      completeness_score: score,
      missing_details: missing.length ? missing : ['All four STAR elements are clearly represented.'],
      structure_feedback:
        missing.length === 0
          ? 'Well-balanced STAR narrative with strong ownership and concrete results.'
          : 'Solid base story—tighten the highlighted gaps so interviewers can immediately verify your personal impact.',
      polished_answer: polished,
      communication_tips: [
        'Spend ~20% on Situation/Task, ~55% on Action, and ~25% on Result.',
        'Use "I" statements when describing your individual actions while crediting the team for shared outcomes.',
      ],
    };
  }

  const prompt = `Evaluate and refine this candidate's STAR behavioral interview answer.
CRITICAL RULE: In polished_answer, use ONLY the candidate's real facts and experience provided below. NEVER fabricate metrics, companies, or actions the candidate did not write.

Question: ${question}
Situation: ${situation}
Task: ${task}
Action: ${action}
Result: ${result}`;

  const output = await generateStructuredJson({
    prompt,
    systemInstruction:
      'You are an executive behavioral interview coach evaluating STAR responses honestly without inventing candidate experience.',
    responseSchema: STAR_SCHEMA,
  });

  return { ...output, source: 'gemini' };
}
