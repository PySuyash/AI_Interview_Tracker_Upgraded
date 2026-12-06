-- Seed curated question bank items for AI Interview Tracker
INSERT INTO public.question_bank (question_text, topic, category, difficulty, target_role, company_tag, source_label, expected_points)
VALUES
  (
    'Explain how JavaScript closures work and describe a practical use case where lexical scoping prevents state bugs.',
    'JavaScript Closures',
    'Technical',
    'Intermediate',
    'Frontend Developer',
    NULL,
    'Curated Practice',
    '["Lexical environment capture", "Inner function retains reference to outer variables", "Data encapsulation or memoization use case", "Memory retention trade-offs"]'::JSONB
  ),
  (
    'Compare useEffect, useMemo, and useCallback in React. When does memoization actually hurt performance?',
    'React Hooks',
    'Technical',
    'Intermediate',
    'Frontend Developer',
    'Google',
    'Curated Practice',
    '["Effect side effects vs value/function memoization", "Referential equality for child memo components", "Overhead of dependency comparison", "Avoiding premature optimization"]'::JSONB
  ),
  (
    'Design a rate limiter for a public REST API handling 50,000 requests per second. Compare Token Bucket and Sliding Window Log.',
    'System Design',
    'System Design',
    'Advanced',
    'Backend Developer',
    'Amazon',
    'Curated Practice',
    '["Token bucket burst tolerance vs sliding window precision", "Distributed state with Redis atomic Lua scripts", "HTTP 429 and Retry-After headers", "Failure modes and graceful degradation"]'::JSONB
  ),
  (
    'Tell me about a time you disagreed with a technical decision made by a teammate or manager. How did you handle it?',
    'Conflict Resolution',
    'Behavioral',
    'Intermediate',
    'Software Engineer',
    'Microsoft',
    'Curated Practice',
    '["Clear Situation and Task", "Data-driven objective discussion", "Respectful collaboration and compromise", "Measurable project outcome"]'::JSONB
  ),
  (
    'How do PostgreSQL B-Tree indexes work, and why might the query planner ignore an index on a low-cardinality column?',
    'Database Indexing',
    'Technical',
    'Intermediate',
    'Backend Developer',
    NULL,
    'Curated Practice',
    '["Balanced tree O(log n) lookup", "Sequential scan cost vs random I/O", "Selectivity and planner statistics", "Composite index column ordering"]'::JSONB
  );
