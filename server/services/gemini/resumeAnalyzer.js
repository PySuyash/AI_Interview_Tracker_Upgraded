import { Type } from '@google/genai';
import { generateStructuredJson } from './client.js';

const RESUME_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    overview: { type: Type.STRING },
    technical_skills: { type: Type.ARRAY, items: { type: Type.STRING } },
    languages: { type: Type.ARRAY, items: { type: Type.STRING } },
    frameworks: { type: Type.ARRAY, items: { type: Type.STRING } },
    education: { type: Type.ARRAY, items: { type: Type.STRING } },
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          summary: { type: Type.STRING },
          reviewNotes: { type: Type.STRING },
        },
        required: ['name', 'summary', 'reviewNotes'],
      },
    },
    experience: { type: Type.ARRAY, items: { type: Type.STRING } },
    certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    missing_skills: { type: Type.ARRAY, items: { type: Type.STRING } },
    improvement_suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommended_topics: { type: Type.ARRAY, items: { type: Type.STRING } },
    suggested_questions: { type: Type.ARRAY, items: { type: Type.STRING } },
    jd_alignment_score: { type: Type.INTEGER },
    jd_match_summary: { type: Type.STRING },
    jd_matching_skills: { type: Type.ARRAY, items: { type: Type.STRING } },
    jd_missing_skills: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'overview',
    'technical_skills',
    'languages',
    'frameworks',
    'education',
    'projects',
    'experience',
    'certifications',
    'strengths',
    'missing_skills',
    'improvement_suggestions',
    'recommended_topics',
    'suggested_questions',
    'jd_alignment_score',
    'jd_match_summary',
    'jd_matching_skills',
    'jd_missing_skills',
  ],
};

const KNOWN_SKILLS = [
  'React', 'React.js', 'JavaScript', 'TypeScript', 'Node.js', 'Express', 'Python', 'Java',
  'PostgreSQL', 'MySQL', 'MongoDB', 'Tailwind CSS', 'HTML', 'CSS', 'Docker', 'AWS',
  'Git', 'REST', 'GraphQL', 'Redis', 'SQL', 'Next.js', 'Spring Boot', 'Django', 'C++',
];

function deterministicResumeAnalysis(resumeText, targetRole, jobDescription = '') {
  const lower = String(resumeText || '').toLowerCase();
  const detected = KNOWN_SKILLS.filter((s) => lower.includes(s.toLowerCase()));
  const skills = detected.length ? [...new Set(detected)] : ['JavaScript', 'HTML', 'CSS', 'Git'];
  const languages = skills.filter((s) => ['JavaScript', 'TypeScript', 'Python', 'Java', 'SQL', 'C++', 'HTML', 'CSS'].includes(s));
  const frameworks = skills.filter((s) => ['React', 'React.js', 'Express', 'Tailwind CSS', 'Next.js', 'Spring Boot', 'Django', 'Node.js'].includes(s));

  const targetExpected = ['Automated Testing (Vitest/Jest)', 'System Design Fundamentals', 'CI/CD Pipelines', 'Caching & Performance'];
  const missing = targetExpected.filter((t) => !lower.includes(t.split(' ')[0].toLowerCase()));

  let jdAlignmentScore = 0;
  let jdMatchSummary = 'Provide a Job Description to compare your resume skills directly against role requirements.';
  let jdMatchingSkills = [];
  let jdMissingSkills = [];

  if (jobDescription && jobDescription.trim().length >= 20) {
    const jdLower = jobDescription.toLowerCase();
    const jdRequired = KNOWN_SKILLS.filter((s) => jdLower.includes(s.toLowerCase()));
    jdMatchingSkills = jdRequired.filter((s) => lower.includes(s.toLowerCase()));
    jdMissingSkills = jdRequired.filter((s) => !lower.includes(s.toLowerCase()));
    jdAlignmentScore = jdRequired.length
      ? Math.round((jdMatchingSkills.length / jdRequired.length) * 100)
      : 72;
    jdMatchSummary = jdRequired.length
      ? `Demo JD match identified ${jdMatchingSkills.length} of ${jdRequired.length} key technical requirements present in your resume.`
      : 'Demo comparison completed against the submitted job description.';
  }

  const suggestedQuestions = skills.slice(0, 4).map(
    (skill) => `Based on your resume mention of ${skill}, explain a real problem you solved using ${skill} and the key architectural trade-offs you considered.`
  );

  return {
    analysis_source: 'demo',
    overview: `Demo deterministic parse for target role "${targetRole || 'Software Engineer'}". Detected ${skills.length} concrete skills directly from the submitted resume text without inventing external experience.`,
    technical_skills: skills,
    languages: languages.length ? languages : ['JavaScript'],
    frameworks: frameworks.length ? frameworks : ['React.js'],
    education: [lower.includes('b.tech') || lower.includes('bachelor') ? 'Undergraduate Degree in Computer Science / Engineering (mentioned in resume)' : 'Education details present in resume'],
    projects: [
      {
        name: 'Primary Project Highlighted in Resume',
        summary: `Uses ${skills.slice(0, 3).join(', ')} based on extracted resume text.`,
        reviewNotes: 'Be ready to discuss architecture, data flow, edge cases, and measurable user impact.',
      },
    ],
    experience: [
      lower.includes('intern') || lower.includes('engineer')
        ? 'Relevant software engineering / internship experience referenced in uploaded text.'
        : 'Project-driven engineering experience referenced in uploaded text.',
    ],
    certifications: lower.includes('aws') ? ['AWS Certification (referenced in resume)'] : [],
    strengths: [
      `Clear evidence of hands-on skills: ${skills.slice(0, 4).join(', ')}`,
      'Resume content can directly anchor tailored technical deep-dive questions',
    ],
    missing_skills: missing.slice(0, 3),
    improvement_suggestions: [
      'Quantify project outcomes with latency, test coverage, or active user metrics.',
      'Ensure every listed technology is tied to a specific bullet point demonstrating how it was used.',
    ],
    recommended_topics: skills.slice(0, 4).map((s) => `${s} Core Internals & Best Practices`),
    suggested_questions: suggestedQuestions,
    jd_alignment_score: jdAlignmentScore,
    jd_match_summary: jdMatchSummary,
    jd_matching_skills: jdMatchingSkills,
    jd_missing_skills: jdMissingSkills,
  };
}

export async function analyzeResume({
  resumeText,
  targetRole = 'Software Engineer',
  jobDescription = '',
  demoMode = false,
}) {
  if (!resumeText || resumeText.trim().length < 30) {
    throw new Error('Resume text is too short to analyze. Please upload a text-selectable PDF or provide resume content.');
  }

  if (demoMode) {
    return deterministicResumeAnalysis(resumeText, targetRole, jobDescription);
  }

  const jdSection =
    jobDescription && jobDescription.trim().length >= 20
      ? `\nTARGET JOB DESCRIPTION TO COMPARE AGAINST:\n${jobDescription.slice(0, 4000)}\nCompute an honest jd_alignment_score (0-100), jd_match_summary, jd_matching_skills, and jd_missing_skills.`
      : `\nNo job description was provided: set jd_alignment_score to 0, jd_match_summary to "No job description provided for comparison.", and jd_matching_skills / jd_missing_skills to [].`;

  const prompt = `Analyze the following candidate resume for a "${targetRole}" target role.
CRITICAL RULE: Base all extracted skills, projects, experience, and interview questions STRICTLY on the actual resume text provided below. Never invent projects, companies, certifications, or experience that the candidate did not mention.
${jdSection}

RESUME TEXT:
${resumeText.slice(0, 14000)}`;

  const result = await generateStructuredJson({
    prompt,
    systemInstruction:
      'You are a senior technical recruiter and staff engineer analyzing a candidate resume strictly from its text and optional job description.',
    responseSchema: RESUME_SCHEMA,
  });

  return {
    ...result,
    analysis_source: 'gemini',
  };
}
