import { Type } from '@google/genai';
import { generateStructuredJson } from './client.js';

const RECOMMENDATIONS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    topics_to_revise: { type: Type.ARRAY, items: { type: Type.STRING } },
    skills_to_improve: { type: Type.ARRAY, items: { type: Type.STRING } },
    questions_to_practice: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommended_difficulty: { type: Type.STRING },
    daily_activities: { type: Type.ARRAY, items: { type: Type.STRING } },
    next_preparation_task: { type: Type.STRING },
  },
  required: [
    'topics_to_revise',
    'skills_to_improve',
    'questions_to_practice',
    'recommended_difficulty',
    'daily_activities',
    'next_preparation_task',
  ],
};

/**
 * Generates personalized preparation recommendations strictly from the authenticated user's
 * real interview history and skill progress. Never uses demo data for real users.
 */
export async function generatePersonalizedRecommendations({
  user,
  interviews = [],
  skillProgress = [],
  demoMode = false,
}) {
  const completedInterviews = interviews.filter((i) => i.status === 'completed');

  // If a real user has no interview history yet, never fabricate metrics or waste an API call
  if (!demoMode && completedInterviews.length === 0 && skillProgress.length === 0) {
    return {
      hasHistory: false,
      source: 'empty',
      topics_to_revise: [],
      skills_to_improve: [],
      questions_to_practice: [],
      recommended_difficulty: user?.experience_level === 'Senior (5+ yrs)' ? 'Advanced' : user?.experience_level === 'Student' ? 'Beginner' : 'Intermediate',
      daily_activities: [],
      next_preparation_task: `Complete your first ${user?.preferred_interview_category || 'Technical Interview'} mock session so the AI Coach can calibrate recommendations from your real answers.`,
    };
  }

  const weakSkills = [...skillProgress]
    .filter((s) => s.latest_score < 75 || s.status === 'Needs Attention')
    .sort((a, b) => a.latest_score - b.latest_score);
  const avgScore = completedInterviews.length
    ? Math.round(completedInterviews.reduce((acc, i) => acc + (Number(i.overall_score) || 0), 0) / completedInterviews.length)
    : 0;
  const recommendedDiff = avgScore >= 82 ? 'Advanced' : avgScore < 55 && completedInterviews.length > 0 ? 'Beginner' : 'Intermediate';

  if (demoMode) {
    const topWeak = weakSkills.slice(0, 3).map((s) => s.topic);
    return {
      hasHistory: true,
      source: 'demo',
      topics_to_revise: topWeak.length ? topWeak : ['React Hooks', 'System Design'],
      skills_to_improve: weakSkills.slice(0, 3).map((s) => `${s.topic} (currently ${s.latest_score}%)`),
      questions_to_practice: [
        `Explain stale closures in ${topWeak[0] || 'React Hooks'} and how to prevent memory leaks.`,
        `Design a caching and rate-limiting layer for a read-heavy API service.`,
      ],
      recommended_difficulty: recommendedDiff,
      daily_activities: [
        `20 min focused concept drill on ${topWeak[0] || 'your weakest topic'}`,
        `15 min timed practice answering 2 follow-up questions aloud`,
        `10 min reviewing missed concepts from your latest interview report`,
      ],
      next_preparation_task: topWeak[0]
        ? `Run a 5-question ${recommendedDiff} drill focused on ${topWeak[0]} to close recurring rubric gaps.`
        : 'Start a timed Mock Interview session to build endurance.',
    };
  }

  const prompt = `Analyze this real candidate's actual interview history and provide concrete, personalized preparation recommendations.
Target Role: ${user?.target_job_role || 'Software Engineer'}
Experience Level: ${user?.experience_level || 'Fresher'}
Daily Prep Budget: ${user?.daily_prep_minutes || 45} minutes
Declared Skills: ${(user?.technical_skills || []).join(', ') || 'None specified'}

ACTUAL COMPLETED INTERVIEWS (${completedInterviews.length}):
${JSON.stringify(
  completedInterviews.slice(0, 6).map((i) => ({
    role: i.job_role,
    type: i.interview_type,
    difficulty: i.difficulty,
    overall_score: i.overall_score,
    weaknesses: i.summary_report?.weakest_areas || i.summary_report?.weaknesses || [],
  })),
  null,
  2
)}

ACTUAL SKILL PROGRESS:
${JSON.stringify(
  skillProgress.map((s) => ({
    topic: s.topic,
    attempts: s.attempts,
    latest_score: s.latest_score,
    status: s.status,
    recurring_mistakes: s.recurring_mistakes,
  })),
  null,
  2
)}

Return specific topics_to_revise, skills_to_improve, questions_to_practice (2-4 concrete prompts), recommended_difficulty ("Beginner" | "Intermediate" | "Advanced"), daily_activities calibrated to ${user?.daily_prep_minutes || 45} mins/day, and a single concrete next_preparation_task.`;

  const result = await generateStructuredJson({
    prompt,
    systemInstruction:
      'You are a personal AI interview coach giving direct, data-grounded preparation recommendations strictly from the candidate history provided.',
    responseSchema: RECOMMENDATIONS_SCHEMA,
  });

  return {
    hasHistory: true,
    source: 'gemini',
    ...result,
  };
}
