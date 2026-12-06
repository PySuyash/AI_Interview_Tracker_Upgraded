import { Type } from '@google/genai';
import { generateStructuredJson } from './client.js';

const CODING_TEST_CASE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    label: { type: Type.STRING },
    input_json: { type: Type.STRING },
    expected_json: { type: Type.STRING },
  },
  required: ['label', 'input_json', 'expected_json'],
};

const SINGLE_QUESTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    question_text: { type: Type.STRING },
    topic: { type: Type.STRING },
    difficulty: { type: Type.STRING },
    question_type: { type: Type.STRING },
    expected_points: { type: Type.ARRAY, items: { type: Type.STRING } },
    hints: { type: Type.ARRAY, items: { type: Type.STRING } },
    interviewer_intro: { type: Type.STRING },
    coding_problem: {
      type: Type.OBJECT,
      properties: {
        function_name: { type: Type.STRING },
        starter_code: { type: Type.STRING },
        constraints: { type: Type.STRING },
        test_cases: { type: Type.ARRAY, items: CODING_TEST_CASE_SCHEMA },
      },
      required: ['function_name', 'starter_code', 'constraints', 'test_cases'],
    },
  },
  required: ['question_text', 'topic', 'difficulty', 'question_type', 'expected_points', 'hints'],
};

const QUESTIONS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: SINGLE_QUESTION_SCHEMA,
    },
  },
  required: ['questions'],
};

const DEMO_CODING_PROBLEMS = [
  {
    topic: 'Data Structures',
    question_text:
      'Implement `twoSumIndices(nums, target)` that returns the two 0-based indices `[i, j]` (`i < j`) whose values sum to `target`, or `[]` if no pair exists. Aim for O(n) time complexity.',
    expected_points: [
      'Uses a hash map / Map for O(1) complement lookups',
      'Handles negative numbers and duplicate values without reusing the same index',
      'O(n) time complexity and O(n) space complexity',
    ],
    hints: ['Store each seen number mapped to its index as you scan from left to right.'],
    coding_problem: {
      function_name: 'twoSumIndices',
      starter_code: `function twoSumIndices(nums, target) {\n  // Return [i, j] where nums[i] + nums[j] === target, or []\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const complement = target - nums[i];\n    if (seen.has(complement)) {\n      return [seen.get(complement), i];\n    }\n    seen.set(nums[i], i);\n  }\n  return [];\n}`,
      constraints: '2 <= nums.length <= 10^4; input arguments passed as [nums, target]',
      test_cases: [
        { label: 'Standard pair', input_json: '[[2, 7, 11, 15], 9]', expected_json: '[0, 1]' },
        { label: 'Duplicate values', input_json: '[[3, 3], 6]', expected_json: '[0, 1]' },
        { label: 'Negative numbers', input_json: '[[-4, 1, 7, 3], 3]', expected_json: '[0, 2]' },
        { label: 'No valid pair', input_json: '[[1, 2, 3], 10]', expected_json: '[]' },
      ],
    },
  },
  {
    topic: 'Problem Solving',
    question_text:
      'Implement `isBalancedBrackets(str)` that returns `true` if all `()`, `{}`, and `[]` brackets in `str` are properly closed and nested in order, and `false` otherwise.',
    expected_points: [
      'Uses a stack to track expected closing brackets',
      'Ignores or handles non-bracket characters cleanly',
      'Returns true only when the stack is empty at the end',
    ],
    hints: ['Push opening brackets onto a stack and pop when encountering a matching closing bracket.'],
    coding_problem: {
      function_name: 'isBalancedBrackets',
      starter_code: `function isBalancedBrackets(str) {\n  // Return true if brackets (), {}, [] are balanced\n  const stack = [];\n  const pairs = { ')': '(', '}': '{', ']': '[' };\n  for (const ch of str) {\n    if (ch === '(' || ch === '{' || ch === '[') {\n      stack.push(ch);\n    } else if (pairs[ch]) {\n      if (stack.pop() !== pairs[ch]) return false;\n    }\n  }\n  return stack.length === 0;\n}`,
      constraints: '0 <= str.length <= 10^4; input passed as [str]',
      test_cases: [
        { label: 'Nested valid', input_json: '["({[]})"]', expected_json: 'true' },
        { label: 'Mismatched order', input_json: '["([)]"]', expected_json: 'false' },
        { label: 'Unclosed opening', input_json: '["((("]', expected_json: 'false' },
        { label: 'Empty string', input_json: '[""]', expected_json: 'true' },
      ],
    },
  },
  {
    topic: 'JavaScript',
    question_text:
      'Implement `groupByKey(items, key)` that groups an array of objects into a plain object keyed by `item[key]`.',
    expected_points: [
      'Iterates in single O(n) pass accumulating arrays per key',
      'Avoids mutating input objects',
      'Handles empty arrays cleanly returning {}',
    ],
    hints: ['Initialize the bucket array when encountering a key for the first time.'],
    coding_problem: {
      function_name: 'groupByKey',
      starter_code: `function groupByKey(items, key) {\n  // Return an object grouping items by item[key]\n  return items.reduce((acc, item) => {\n    const k = String(item[key]);\n    if (!acc[k]) acc[k] = [];\n    acc[k].push(item);\n    return acc;\n  }, {});\n}`,
      constraints: '0 <= items.length <= 10^3; input passed as [items, key]',
      test_cases: [
        {
          label: 'Group by role',
          input_json: '[[{"id":1,"role":"fe"},{"id":2,"role":"be"},{"id":3,"role":"fe"}], "role"]',
          expected_json: '{"fe":[{"id":1,"role":"fe"},{"id":3,"role":"fe"}],"be":[{"id":2,"role":"be"}]}',
        },
        { label: 'Empty list', input_json: '[[], "role"]', expected_json: '{}' },
      ],
    },
  },
];

const DEMO_QUESTION_TEMPLATES = {
  Technical: [
    {
      topic: 'JavaScript',
      question_text:
        'How do closures work with lexical scoping in JavaScript, and how would you prevent unintended memory retention in long-lived event handlers?',
      expected_points: [
        'Lexical environment captured at definition time',
        'Outer variables stay alive while inner function is reachable',
        'Remove listeners or null stale references to avoid memory leaks',
      ],
      hints: ['Consider how the garbage collector determines whether an outer variable can be freed.'],
    },
    {
      topic: 'React',
      question_text:
        'Explain why stale state bugs happen inside React useEffect hooks and compare fixing them with functional updates versus useRef.',
      expected_points: [
        'Effect closures capture state snapshot from their render',
        'Functional updates setState(prev => ...) always read latest state',
        'useRef persists mutable values across renders without re-triggering effects',
      ],
      hints: ['Think about what an interval callback sees when its dependency array is empty.'],
    },
    {
      topic: 'TypeScript',
      question_text:
        'When should you prefer TypeScript discriminated unions over optional fields on an interface when modeling async API state?',
      expected_points: [
        'Discriminated unions make impossible states unrepresentable at compile time',
        'Exhaustive narrowing with switch or literal tag checks',
        'Avoids ambiguous states like loading=true and error!=null simultaneously',
      ],
      hints: ['Compare { status: "loading" } | { status: "success", data: T } vs { loading?: boolean, data?: T }.'],
    },
    {
      topic: 'Data Structures',
      question_text:
        'How does a PostgreSQL B-Tree composite index on (user_id, created_at) behave when a query filters only on created_at?',
      expected_points: [
        'Leftmost prefix rule requires leading column user_id for optimal index range scan',
        'Filtering only on trailing column often triggers a sequential scan',
        'Verify with EXPLAIN ANALYZE and evaluate selectivity',
      ],
      hints: ['Think of a phonebook sorted by (Last Name, First Name).'],
    },
    {
      topic: 'Problem Solving',
      question_text:
        'Compare cache-aside and write-through caching strategies for a read-heavy user profile service. How do you handle cache invalidation?',
      expected_points: [
        'Cache-aside loads lazily on miss and invalidates on write',
        'Write-through keeps cache warm but adds write latency',
        'TTL expiration plus explicit invalidation mitigates stale reads and stampedes',
      ],
      hints: ['Discuss what happens immediately after a user updates their profile.'],
    },
  ],
  HR: [
    {
      topic: 'Communication',
      question_text:
        'What draws you specifically to this engineering role, and how do your recent projects demonstrate your readiness to contribute?',
      expected_points: [
        'Specific alignment with role responsibilities',
        'Concrete project examples showing ownership',
        'Realistic learning and growth plan',
      ],
      hints: ['Connect two concrete achievements to what the team builds.'],
    },
    {
      topic: 'Communication',
      question_text:
        'Describe one technical strength you rely on daily and one genuine skill gap you are actively working to improve.',
      expected_points: [
        'Backed by a real example rather than vague adjectives',
        'Honest growth area with active, measurable steps taken',
        'Self-awareness and adaptability',
      ],
      hints: ['Avoid disguised strengths; share a real gap and concrete steps you have taken.'],
    },
    {
      topic: 'Communication',
      question_text:
        'When you have two urgent bugs and an upcoming release deadline, how do you decide what to tackle first and communicate trade-offs?',
      expected_points: [
        'Assess customer/system severity and blast radius',
        'Communicate early with stakeholders and manager',
        'Document deferred items cleanly',
      ],
      hints: ['Mention impact assessment and transparent status updates.'],
    },
  ],
  Behavioral: [
    {
      topic: 'Communication',
      question_text:
        'Tell me about a time you disagreed with a teammate over an architectural or implementation approach. How did you resolve it?',
      expected_points: [
        'Situation & Task clearly framed',
        'Data-driven comparison of trade-offs rather than ego',
        'Alignment reached with concrete project outcome',
      ],
      hints: ['Use the STAR structure: Situation, Task, Action, Result.'],
    },
    {
      topic: 'Problem Solving',
      question_text:
        'Walk me through the hardest production or project bug you ever diagnosed. What did you change afterward to prevent recurrence?',
      expected_points: [
        'Systematic hypothesis testing and telemetry/logging',
        'Exact root cause identified and fixed',
        'Long-term guardrail such as regression test or alert added',
      ],
      hints: ['Emphasize systematic diagnosis and post-mortem prevention.'],
    },
    {
      topic: 'Communication',
      question_text:
        'Describe a project where requirements were unclear or changed midway. How did you bring clarity and deliver?',
      expected_points: [
        'Proactively clarified constraints with stakeholders',
        'Broke ambiguity into incremental milestones',
        'Delivered measurable outcome despite shifts',
      ],
      hints: ['Focus on the exact actions YOU took to remove ambiguity.'],
    },
  ],
};

function buildDemoQuestions({
  jobRole,
  interviewType,
  companyName,
  difficulty,
  questionCount,
  resumeSkills = [],
  weakTopics = [],
  previousQuestionTexts = [],
}) {
  const prevSet = new Set(previousQuestionTexts.map((t) => String(t).toLowerCase().trim()));
  let pool = [];

  if (interviewType === 'Coding Interview') {
    pool = [...DEMO_CODING_PROBLEMS];
  } else if (interviewType === 'HR Interview') {
    pool = [...DEMO_QUESTION_TEMPLATES.HR, ...DEMO_QUESTION_TEMPLATES.Behavioral];
  } else if (interviewType === 'Behavioral Interview') {
    pool = [...DEMO_QUESTION_TEMPLATES.Behavioral, ...DEMO_QUESTION_TEMPLATES.HR];
  } else {
    pool = [...DEMO_QUESTION_TEMPLATES.Technical, ...DEMO_QUESTION_TEMPLATES.Behavioral];
  }

  const weakSet = new Set(weakTopics.map((w) => w.toLowerCase()));
  pool.sort((a, b) => (weakSet.has(a.topic.toLowerCase()) ? 0 : 1) - (weakSet.has(b.topic.toLowerCase()) ? 0 : 1));

  const selected = [];
  if (interviewType === 'Resume-Based Interview' && resumeSkills.length) {
    const topSkills = resumeSkills.slice(0, 3).join(', ');
    selected.push({
      question_text: `Your resume highlights ${topSkills}. Walk through the architecture of your most complex project using these technologies and one technical bottleneck you resolved.`,
      topic: resumeSkills[0] || 'JavaScript',
      difficulty,
      question_type: 'Resume-Based',
      expected_points: [
        'Clear system architecture and data flow',
        'Specific personal engineering contribution',
        'Concrete bottleneck diagnosed and measurable resolution',
      ],
      hints: ['Focus on decisions you personally made and why alternatives were rejected.'],
      interviewer_intro: 'Let us begin with a deep dive into your resume experience.',
    });
  }

  for (const item of pool) {
    if (selected.length >= questionCount) break;
    const text = companyName ? `[${companyName} Practice · ${jobRole}] ${item.question_text}` : item.question_text;
    if (prevSet.has(text.toLowerCase().trim())) continue;
    selected.push({
      question_text: text,
      topic: item.topic,
      difficulty,
      question_type: interviewType.replace(' Interview', ''),
      expected_points: item.expected_points,
      hints: item.hints,
      interviewer_intro: `Demo interviewer prompt focused on ${item.topic}.`,
      coding_problem: item.coding_problem || null,
    });
  }

  let extra = 1;
  while (selected.length < questionCount) {
    const base = pool[(extra - 1) % pool.length];
    selected.push({
      question_text:
        interviewType === 'Coding Interview'
          ? base.question_text
          : `Scenario #${extra} for ${jobRole} (${difficulty}): How would you apply ${base.topic} to handle edge cases and scale reliably?`,
      topic: base.topic,
      difficulty,
      question_type: interviewType.replace(' Interview', ''),
      expected_points: base.expected_points,
      hints: base.hints,
      interviewer_intro: `Moving on to ${base.topic}.`,
      coding_problem: base.coding_problem || null,
    });
    extra += 1;
  }

  return {
    source: 'demo',
    questions: selected.slice(0, questionCount),
  };
}

export async function generateInterviewQuestions({
  jobRole,
  experienceLevel = 'Fresher',
  technicalSkills = [],
  interviewType,
  companyName = '',
  difficulty = 'Intermediate',
  questionCount = 5,
  resumeText = '',
  resumeSkills = [],
  jobDescription = '',
  weakTopics = [],
  previousQuestionTexts = [],
  demoMode = false,
}) {
  if (demoMode) {
    return buildDemoQuestions({
      jobRole,
      interviewType,
      companyName,
      difficulty,
      questionCount,
      resumeSkills,
      weakTopics,
      previousQuestionTexts,
    });
  }

  const isCoding = interviewType === 'Coding Interview';
  const memoryBlock = previousQuestionTexts.length
    ? `\nPREVIOUSLY ASKED QUESTIONS (DO NOT REPEAT):\n- ${previousQuestionTexts.slice(0, 15).join('\n- ')}`
    : '';
  const weaknessBlock = weakTopics.length ? `\nWEAK TOPICS TO PROBE FROM FRESH ANGLES: ${weakTopics.join(', ')}` : '';
  const skillsBlock = technicalSkills.length ? `\nCANDIDATE TECHNICAL SKILLS: ${technicalSkills.join(', ')}` : '';
  const resumeBlock = resumeText
    ? `\nCANDIDATE RESUME CONTENT (GROUND QUESTIONS ONLY IN REAL FACTS BELOW):\n${resumeText.slice(0, 4500)}`
    : '';
  const jdBlock = jobDescription
    ? `\nTARGET JOB DESCRIPTION:\n${jobDescription.slice(0, 2500)}`
    : '';

  const codingInstruction = isCoding
    ? `\nTHIS IS A CODING INTERVIEW: For EVERY question, include a valid \`coding_problem\` object with:
- \`function_name\`: valid JavaScript camelCase function identifier
- \`starter_code\`: clean JavaScript function stub using that exact \`function_name\`
- \`constraints\`: concise input/complexity constraints
- \`test_cases\`: 3 to 4 test cases where \`input_json\` is a valid JSON array of arguments passed to \`function_name(...args)\` and \`expected_json\` is the exact JSON-serialized return value.`
    : '';

  const prompt = `Generate ${questionCount} dynamic, non-duplicate interview questions tailored specifically to this candidate.
Target Role: ${jobRole}
Experience Level: ${experienceLevel}
Interview Category: ${interviewType}
Difficulty: ${difficulty}
${companyName ? `Company Practice Style: ${companyName} (frame as practice style, never claim leaked questions)` : ''}
${skillsBlock}
${weaknessBlock}
${resumeBlock}
${jdBlock}
${memoryBlock}
${codingInstruction}

Map each question's \`topic\` cleanly to a core skill (e.g., JavaScript, React, TypeScript, HTML, CSS, Data Structures, Problem Solving, Communication, System Design, SQL, REST APIs).
Include \`expected_points\` (3-4 concise rubric concepts), \`hints\` (1-2 helpful nudges), and a natural 1-sentence \`interviewer_intro\`.`;

  const result = await generateStructuredJson({
    prompt,
    systemInstruction:
      'You are a senior engineering interviewer conducting an authentic, tailored interview. Generate fresh, role-specific questions with clear evaluation rubrics.',
    responseSchema: QUESTIONS_SCHEMA,
  });

  const seen = new Set(previousQuestionTexts.map((q) => q.toLowerCase().trim()));
  const uniqueQuestions = (result.questions || []).filter((q) => {
    const key = String(q.question_text || '').toLowerCase().trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return {
    source: 'gemini',
    questions: uniqueQuestions.slice(0, questionCount),
  };
}

/**
 * Generates the next context-aware question dynamically during an active interview,
 * adapting difficulty based on conversation history and prior answer quality.
 */
export async function generateNextAdaptiveQuestion({
  conversationHistory = [],
  jobRole,
  experienceLevel = 'Fresher',
  technicalSkills = [],
  interviewType = 'Technical Interview',
  companyName = '',
  currentDifficulty = 'Intermediate',
  resumeText = '',
  jobDescription = '',
  previousQuestionTexts = [],
  demoMode = false,
}) {
  if (demoMode) {
    const batch = buildDemoQuestions({
      jobRole,
      interviewType,
      companyName,
      difficulty: currentDifficulty,
      questionCount: 1,
      previousQuestionTexts,
    });
    return { source: 'demo', question: batch.questions[0] };
  }

  const isCoding = interviewType === 'Coding Interview';
  const historySummary = conversationHistory
    .slice(-5)
    .map(
      (turn, idx) =>
        `Turn ${idx + 1} [${turn.topic} · ${turn.difficulty}] Score: ${turn.score ?? 'N/A'}%\nQ: ${turn.question}\nA: ${String(turn.answer || '').slice(0, 400)}\nMissing: ${(turn.missing_concepts || []).join('; ')}`
    )
    .join('\n\n');

  const prompt = `Act as an interactive interviewer continuing a live ${interviewType} for a ${experienceLevel} ${jobRole}.
Current Adapted Difficulty: ${currentDifficulty}
Candidate Skills: ${technicalSkills.join(', ') || 'General Software Engineering'}
${companyName ? `Company Practice Style: ${companyName}` : ''}
${resumeText ? `Resume Excerpt: ${resumeText.slice(0, 2000)}` : ''}
${jobDescription ? `Job Description Excerpt: ${jobDescription.slice(0, 1500)}` : ''}

CONVERSATION SO FAR:
${historySummary || 'Opening turn.'}

ALREADY ASKED (DO NOT REPEAT):
${previousQuestionTexts.slice(0, 20).map((q) => `- ${q}`).join('\n')}

Generate ONE natural next interview question that progresses the interview logically, matches ${currentDifficulty} difficulty, and probes an untested or weak area from the conversation.${
    isCoding
      ? ' Include a complete `coding_problem` with `function_name`, JavaScript `starter_code`, `constraints`, and 3-4 JSON `test_cases`.'
      : ''
  }`;

  const q = await generateStructuredJson({
    prompt,
    systemInstruction:
      'You are an attentive live technical interviewer maintaining conversation continuity and adapting question difficulty smoothly.',
    responseSchema: SINGLE_QUESTION_SCHEMA,
  });

  return { source: 'gemini', question: q };
}
