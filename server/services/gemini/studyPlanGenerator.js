import { Type } from '@google/genai';
import { generateStructuredJson } from './client.js';

const STUDY_PLAN_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    focus_topics: { type: Type.ARRAY, items: { type: Type.STRING } },
    tasks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          topic: { type: Type.STRING },
          estimated_minutes: { type: Type.INTEGER },
          day_offset: { type: Type.INTEGER },
        },
        required: ['title', 'description', 'topic', 'estimated_minutes', 'day_offset'],
      },
    },
  },
  required: ['title', 'focus_topics', 'tasks'],
};

function addDays(offset) {
  const d = new Date();
  d.setDate(d.getDate() + Math.max(0, offset));
  return d.toISOString().slice(0, 10);
}

export async function generateStudyPlan({
  targetRole = 'Full Stack Developer',
  dailyMinutes = 45,
  interviewDate = '',
  weakTopics = [],
  skills = [],
  demoMode = false,
}) {
  const primaryTopics = weakTopics.length
    ? weakTopics
    : skills.length
    ? skills.slice(0, 3)
    : ['Data Structures & Algorithms', 'Core Web & API Architecture', 'Behavioral STAR Stories'];

  if (demoMode) {
    const tasks = [
      {
        title: `Deep-Dive Revision: ${primaryTopics[0]}`,
        description: `Review core mental models, common misconceptions, and write 2 practical code examples for ${primaryTopics[0]}.`,
        topic: primaryTopics[0],
        estimated_minutes: Math.min(dailyMinutes, 35),
        scheduled_date: addDays(0),
      },
      {
        title: `Targeted Practice Drill: ${primaryTopics[1] || 'System Design'}`,
        description: `Work through 3 medium-difficulty interview prompts and compare against expected rubric points.`,
        topic: primaryTopics[1] || 'System Design',
        estimated_minutes: Math.min(dailyMinutes, 40),
        scheduled_date: addDays(1),
      },
      {
        title: `Timed Coding & Complexity Walkthrough`,
        description: `Solve 2 role-relevant coding challenges aloud while explicitly articulating time and space complexity.`,
        topic: 'Data Structures & Algorithms',
        estimated_minutes: Math.min(dailyMinutes, 45),
        scheduled_date: addDays(2),
      },
      {
        title: `Draft 2 Polished STAR Behavioral Answers`,
        description: `Use the STAR Answer Builder to refine conflict-resolution and ownership examples from your real experience.`,
        topic: 'Behavioral STAR',
        estimated_minutes: Math.min(dailyMinutes, 30),
        scheduled_date: addDays(3),
      },
      {
        title: `Complete a Full ${targetRole} Mock Interview`,
        description: `Run a 5-question Mock Mode session covering your weak areas, then review the consolidated PDF report.`,
        topic: 'Mock Interview',
        estimated_minutes: Math.min(dailyMinutes, 40),
        scheduled_date: addDays(4),
      },
      {
        title: `Revisit Previous Interview Mistakes`,
        description: `Re-answer every question scored below 70% from past sessions and verify improved clarity.`,
        topic: primaryTopics[0],
        estimated_minutes: Math.min(dailyMinutes, 30),
        scheduled_date: addDays(5),
      },
    ];

    return {
      plan_source: 'demo',
      title: `7-Day ${targetRole} Preparation Plan`,
      focus_topics: primaryTopics.slice(0, 4),
      tasks,
    };
  }

  const prompt = `Create a practical 7-day personalized interview study plan.
Target Role: ${targetRole}
Available Daily Study Time: ${dailyMinutes} minutes
Target Interview Date: ${interviewDate || 'Not set (general readiness)'}
Weak Topics to Prioritize: ${primaryTopics.join(', ')}
Current Skills: ${skills.join(', ') || 'General Software Engineering'}

Generate 6 to 7 concrete, actionable daily tasks (day_offset from 0 to 6) fitting within ${dailyMinutes} minutes per day.`;

  const result = await generateStructuredJson({
    prompt,
    systemInstruction:
      'You are an interview preparation coach building realistic, focused daily study plans calibrated to the candidate’s available daily minutes and weak topics.',
    responseSchema: STUDY_PLAN_SCHEMA,
  });

  return {
    plan_source: 'gemini',
    title: result.title || `7-Day ${targetRole} Study Plan`,
    focus_topics: result.focus_topics || primaryTopics,
    tasks: (result.tasks || []).map((t) => ({
      title: t.title,
      description: t.description,
      topic: t.topic,
      estimated_minutes: Math.max(10, Math.min(180, Number(t.estimated_minutes) || dailyMinutes)),
      scheduled_date: addDays(Number(t.day_offset) || 0),
    })),
  };
}
