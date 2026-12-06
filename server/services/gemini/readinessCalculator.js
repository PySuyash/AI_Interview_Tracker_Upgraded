import { Type } from '@google/genai';
import { generateStructuredJson } from './client.js';
import { computeReadinessScore } from '../../utils/scoring.js';

const REFLECTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    weakness_analysis: { type: Type.ARRAY, items: { type: Type.STRING } },
    revision_topics: { type: Type.ARRAY, items: { type: Type.STRING } },
    next_round_plan: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['summary', 'weakness_analysis', 'revision_topics', 'next_round_plan'],
};

export function calculateInterviewReadiness(params) {
  const base = computeReadinessScore(params);
  const nextSteps = [];
  if (base.areasRequiringAttention.includes('Resume-Role Alignment')) {
    nextSteps.push('Upload and analyze your latest PDF resume to tailor questions to your projects.');
  }
  if (base.areasRequiringAttention.includes('Mock Consistency')) {
    nextSteps.push('Complete at least 2 mock interviews per week and finish your scheduled study tasks.');
  }
  if (base.areasRequiringAttention.includes('Technical Skills') || base.areasRequiringAttention.includes('Conceptual Understanding')) {
    nextSteps.push('Run targeted Learning Mode drills on your lowest-scoring topics before advancing difficulty.');
  }
  if (nextSteps.length === 0) {
    nextSteps.push('Maintain momentum with Timed Mock Mode interviews and company-specific architecture drills.');
  }

  return {
    ...base,
    recommendedNextSteps: nextSteps,
  };
}

export async function analyzeReflection({
  companyName,
  interviewRound,
  questionsAsked = [],
  unansweredQuestions = [],
  struggledTopics = [],
  personalExperience = '',
  outcome = 'Pending',
  demoMode = false,
}) {
  if (demoMode) {
    const topics = struggledTopics.length ? struggledTopics : ['Core Fundamentals', 'Edge-Case Communication'];
    return {
      source: 'demo',
      summary: `Reflection recorded for ${companyName} (${interviewRound}, Outcome: ${outcome}). Focus next-round revision on ${topics.join(', ')}.`,
      weakness_analysis: unansweredQuestions.length
        ? unansweredQuestions.map((q) => `Unanswered gap to resolve: ${q}`)
        : topics.map((t) => `Reported friction area during interview: ${t}`),
      revision_topics: topics,
      next_round_plan: [
        `Write structured reference notes answering each missed question from ${companyName}.`,
        `Complete one targeted Mock Interview focusing on ${topics[0]}.`,
        'Review one STAR behavioral story highlighting how you handle challenging technical feedback.',
      ],
    };
  }

  const prompt = `Analyze this candidate's private post-interview reflection and produce a structured recovery & next-round preparation plan.
Company: ${companyName}
Round: ${interviewRound}
Outcome: ${outcome}
Questions Asked: ${questionsAsked.join('; ')}
Questions They Could Not Answer: ${unansweredQuestions.join('; ')}
Struggled Topics: ${struggledTopics.join(', ')}
Personal Experience: ${personalExperience}`;

  const output = await generateStructuredJson({
    prompt,
    systemInstruction:
      'You are a supportive senior engineering interview coach converting real interview reflections into concrete revision plans.',
    responseSchema: REFLECTION_SCHEMA,
  });

  return { ...output, source: 'gemini' };
}
