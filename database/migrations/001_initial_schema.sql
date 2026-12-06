-- AI Interview Tracker - PostgreSQL / Supabase Migration
-- Complete relational schema with UUID PKs, JSONB feedback, indexes, Storage bucket policies, and strict RLS.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper function to verify admin role securely from profiles
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- 1. profiles (references auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  education TEXT DEFAULT '',
  experience_level TEXT DEFAULT 'Fresher' CHECK (experience_level IN ('Student', 'Fresher', 'Junior (1-2 yrs)', 'Mid-Level (3-5 yrs)', 'Senior (5+ yrs)')),
  target_job_role TEXT DEFAULT 'Full Stack Developer',
  preferred_interview_category TEXT DEFAULT 'Technical Interview',
  target_interview_date DATE DEFAULT NULL,
  technical_skills TEXT[] DEFAULT ARRAY[]::TEXT[],
  preferred_language TEXT DEFAULT 'English',
  daily_prep_minutes INTEGER DEFAULT 45 CHECK (daily_prep_minutes BETWEEN 10 AND 480),
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. resumes
CREATE TABLE IF NOT EXISTS public.resumes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  storage_path TEXT NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 'supabase' CHECK (storage_provider IN ('supabase', 'local')),
  extracted_text TEXT NOT NULL DEFAULT '',
  extraction_status TEXT NOT NULL DEFAULT 'extracted' CHECK (extraction_status IN ('extracted', 'ocr_unavailable', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_resumes_user_id ON public.resumes(user_id);

-- 3. resume_analyses
CREATE TABLE IF NOT EXISTS public.resume_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resume_id UUID NOT NULL REFERENCES public.resumes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  overview TEXT NOT NULL DEFAULT '',
  technical_skills JSONB NOT NULL DEFAULT '[]'::JSONB,
  languages JSONB NOT NULL DEFAULT '[]'::JSONB,
  frameworks JSONB NOT NULL DEFAULT '[]'::JSONB,
  education JSONB NOT NULL DEFAULT '[]'::JSONB,
  projects JSONB NOT NULL DEFAULT '[]'::JSONB,
  experience JSONB NOT NULL DEFAULT '[]'::JSONB,
  certifications JSONB NOT NULL DEFAULT '[]'::JSONB,
  strengths JSONB NOT NULL DEFAULT '[]'::JSONB,
  missing_skills JSONB NOT NULL DEFAULT '[]'::JSONB,
  improvement_suggestions JSONB NOT NULL DEFAULT '[]'::JSONB,
  recommended_topics JSONB NOT NULL DEFAULT '[]'::JSONB,
  suggested_questions JSONB NOT NULL DEFAULT '[]'::JSONB,
  jd_alignment_score INTEGER DEFAULT NULL CHECK (jd_alignment_score IS NULL OR jd_alignment_score BETWEEN 0 AND 100),
  jd_match_summary TEXT DEFAULT '',
  jd_matching_skills JSONB NOT NULL DEFAULT '[]'::JSONB,
  jd_missing_skills JSONB NOT NULL DEFAULT '[]'::JSONB,
  analysis_source TEXT NOT NULL DEFAULT 'gemini' CHECK (analysis_source IN ('gemini', 'demo')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_resume_analyses_user_id ON public.resume_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_resume_analyses_resume_id ON public.resume_analyses(resume_id);

-- 4. interviews
CREATE TABLE IF NOT EXISTS public.interviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  resume_id UUID REFERENCES public.resumes(id) ON DELETE SET NULL,
  job_role TEXT NOT NULL,
  experience_level TEXT DEFAULT 'Fresher',
  job_description TEXT DEFAULT '',
  interview_type TEXT NOT NULL CHECK (
    interview_type IN (
      'Technical Interview',
      'Coding Interview',
      'HR Interview',
      'Behavioral Interview',
      'Resume-Based Interview',
      'Company-Specific Practice'
    )
  ),
  company_name TEXT DEFAULT '',
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  current_difficulty TEXT NOT NULL DEFAULT 'Intermediate' CHECK (current_difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  mode TEXT NOT NULL DEFAULT 'learning' CHECK (mode IN ('learning', 'mock')),
  answer_mode TEXT NOT NULL DEFAULT 'text' CHECK (answer_mode IN ('text', 'voice')),
  adaptive_mode BOOLEAN NOT NULL DEFAULT TRUE,
  question_count INTEGER NOT NULL DEFAULT 5 CHECK (question_count BETWEEN 1 AND 25),
  duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (duration_minutes BETWEEN 5 AND 120),
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'interrupted')),
  current_question_index INTEGER NOT NULL DEFAULT 0,
  overall_score NUMERIC(5,2) DEFAULT NULL,
  conversation_history JSONB NOT NULL DEFAULT '[]'::JSONB,
  summary_report JSONB DEFAULT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ DEFAULT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_interviews_user_id ON public.interviews(user_id);
CREATE INDEX IF NOT EXISTS idx_interviews_status ON public.interviews(user_id, status);

-- 5. interview_questions
CREATE TABLE IF NOT EXISTS public.interview_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_id UUID NOT NULL REFERENCES public.interviews(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sequence_order INTEGER NOT NULL,
  question_text TEXT NOT NULL,
  topic TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  question_type TEXT NOT NULL,
  interviewer_intro TEXT DEFAULT '',
  expected_points JSONB NOT NULL DEFAULT '[]'::JSONB,
  hints JSONB NOT NULL DEFAULT '[]'::JSONB,
  coding_problem JSONB DEFAULT NULL,
  is_follow_up BOOLEAN NOT NULL DEFAULT FALSE,
  user_answer TEXT DEFAULT NULL,
  submitted_code TEXT DEFAULT NULL,
  test_results JSONB DEFAULT NULL,
  voice_metrics JSONB DEFAULT NULL,
  skipped BOOLEAN NOT NULL DEFAULT FALSE,
  answered_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_interview_questions_interview_id ON public.interview_questions(interview_id);

-- 6. interview_answers (6-criterion AI evaluation per submitted answer)
CREATE TABLE IF NOT EXISTS public.interview_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_id UUID NOT NULL REFERENCES public.interviews(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.interview_questions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  answer_text TEXT NOT NULL DEFAULT '',
  submitted_code TEXT DEFAULT NULL,
  test_results JSONB DEFAULT NULL,
  technical_accuracy INTEGER NOT NULL CHECK (technical_accuracy BETWEEN 0 AND 100),
  conceptual_understanding INTEGER NOT NULL CHECK (conceptual_understanding BETWEEN 0 AND 100),
  completeness INTEGER NOT NULL DEFAULT 0 CHECK (completeness BETWEEN 0 AND 100),
  relevance INTEGER NOT NULL CHECK (relevance BETWEEN 0 AND 100),
  communication_clarity INTEGER NOT NULL CHECK (communication_clarity BETWEEN 0 AND 100),
  problem_solving INTEGER NOT NULL DEFAULT 0 CHECK (problem_solving BETWEEN 0 AND 100),
  overall_score NUMERIC(5,2) NOT NULL CHECK (overall_score BETWEEN 0 AND 100),
  correct_concepts JSONB NOT NULL DEFAULT '[]'::JSONB,
  missing_concepts JSONB NOT NULL DEFAULT '[]'::JSONB,
  incorrect_statements JSONB NOT NULL DEFAULT '[]'::JSONB,
  strengths JSONB NOT NULL DEFAULT '[]'::JSONB,
  weaknesses JSONB NOT NULL DEFAULT '[]'::JSONB,
  detailed_feedback TEXT NOT NULL DEFAULT '',
  suggested_improved_answer TEXT NOT NULL DEFAULT '',
  follow_up_question TEXT DEFAULT '',
  evaluation_source TEXT NOT NULL DEFAULT 'gemini' CHECK (evaluation_source IN ('gemini', 'demo')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_interview_answers_user_topic ON public.interview_answers(user_id, topic);
CREATE INDEX IF NOT EXISTS idx_interview_answers_interview_id ON public.interview_answers(interview_id);

-- 7. interview_reports (consolidated end-of-interview AI reports)
CREATE TABLE IF NOT EXISTS public.interview_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_id UUID NOT NULL UNIQUE REFERENCES public.interviews(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  total_score NUMERIC(5,2) NOT NULL CHECK (total_score BETWEEN 0 AND 100),
  performance_breakdown JSONB NOT NULL DEFAULT '{}'::JSONB,
  strongest_areas JSONB NOT NULL DEFAULT '[]'::JSONB,
  weakest_areas JSONB NOT NULL DEFAULT '[]'::JSONB,
  questions_answered_incorrectly JSONB NOT NULL DEFAULT '[]'::JSONB,
  missing_technical_concepts JSONB NOT NULL DEFAULT '[]'::JSONB,
  improvement_recommendations JSONB NOT NULL DEFAULT '[]'::JSONB,
  suggested_practice_topics JSONB NOT NULL DEFAULT '[]'::JSONB,
  overall_summary TEXT NOT NULL DEFAULT '',
  report_source TEXT NOT NULL DEFAULT 'gemini' CHECK (report_source IN ('gemini', 'demo')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_interview_reports_user_id ON public.interview_reports(user_id);

-- 8. skill_progress
CREATE TABLE IF NOT EXISTS public.skill_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  previous_score NUMERIC(5,2) DEFAULT NULL,
  latest_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  average_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Developing' CHECK (status IN ('Strong', 'Improving', 'Stable', 'Steady', 'Needs Attention', 'Developing')),
  recurring_mistakes JSONB NOT NULL DEFAULT '[]'::JSONB,
  recommended_exercises JSONB NOT NULL DEFAULT '[]'::JSONB,
  history JSONB NOT NULL DEFAULT '[]'::JSONB,
  last_practiced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, topic)
);
CREATE INDEX IF NOT EXISTS idx_skill_progress_user_id ON public.skill_progress(user_id);

-- 9. study_plans
CREATE TABLE IF NOT EXISTS public.study_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_role TEXT NOT NULL,
  daily_minutes INTEGER NOT NULL DEFAULT 45,
  interview_date DATE DEFAULT NULL,
  focus_topics JSONB NOT NULL DEFAULT '[]'::JSONB,
  plan_source TEXT NOT NULL DEFAULT 'gemini' CHECK (plan_source IN ('gemini', 'demo')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_study_plans_user_id ON public.study_plans(user_id);

-- 10. study_tasks
CREATE TABLE IF NOT EXISTS public.study_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  study_plan_id UUID NOT NULL REFERENCES public.study_plans(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  topic TEXT NOT NULL,
  estimated_minutes INTEGER NOT NULL DEFAULT 30,
  scheduled_date DATE NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_study_tasks_user_date ON public.study_tasks(user_id, scheduled_date);

-- 11. job_applications
CREATE TABLE IF NOT EXISTS public.job_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  job_role TEXT NOT NULL,
  job_description TEXT DEFAULT '',
  job_link TEXT DEFAULT '',
  applied_date DATE DEFAULT NULL,
  interview_date DATE DEFAULT NULL,
  follow_up_date DATE DEFAULT NULL,
  status TEXT NOT NULL DEFAULT 'Wishlist' CHECK (status IN ('Wishlist', 'Applied', 'Assessment', 'Interview', 'Selected', 'Rejected')),
  recruiter_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_job_applications_user_status ON public.job_applications(user_id, status);

-- 12. interview_rounds
CREATE TABLE IF NOT EXISTS public.interview_rounds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.job_applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  round_name TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ DEFAULT NULL,
  outcome TEXT DEFAULT 'Pending',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. user_achievements
CREATE TABLE IF NOT EXISTS public.user_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_key TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, achievement_key)
);
CREATE INDEX IF NOT EXISTS idx_user_achievements_user_id ON public.user_achievements(user_id);

-- 14. question_bank
CREATE TABLE IF NOT EXISTS public.question_bank (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_text TEXT NOT NULL,
  topic TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Technical', 'HR', 'Behavioral', 'Coding', 'Aptitude', 'System Design')),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  target_role TEXT NOT NULL DEFAULT 'Software Engineer',
  company_tag TEXT DEFAULT NULL,
  source_label TEXT NOT NULL DEFAULT 'Curated Practice' CHECK (source_label IN ('Verified Community', 'Sourced Reference', 'Curated Practice', 'AI-Generated Practice')),
  expected_points JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_question_bank_topic ON public.question_bank(topic, category);

-- 15. bookmarked_questions
CREATE TABLE IF NOT EXISTS public.bookmarked_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.question_bank(id) ON DELETE CASCADE,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, question_id)
);

-- 16. daily_challenges
CREATE TABLE IF NOT EXISTS public.daily_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_date DATE NOT NULL,
  slot TEXT NOT NULL CHECK (slot IN ('technical', 'coding', 'hr', 'aptitude')),
  title TEXT NOT NULL,
  prompt TEXT NOT NULL,
  topic TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 25,
  expected_points JSONB NOT NULL DEFAULT '[]'::JSONB,
  UNIQUE(challenge_date, slot)
);

-- 17. user_streaks
CREATE TABLE IF NOT EXISTS public.user_streaks (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  total_points INTEGER NOT NULL DEFAULT 0,
  completed_challenge_keys JSONB NOT NULL DEFAULT '[]'::JSONB,
  badges JSONB NOT NULL DEFAULT '[]'::JSONB,
  last_active_date DATE DEFAULT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. post_interview_reflections
CREATE TABLE IF NOT EXISTS public.post_interview_reflections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  interview_date DATE NOT NULL,
  interview_round TEXT NOT NULL,
  questions_asked JSONB NOT NULL DEFAULT '[]'::JSONB,
  unanswered_questions JSONB NOT NULL DEFAULT '[]'::JSONB,
  struggled_topics JSONB NOT NULL DEFAULT '[]'::JSONB,
  personal_experience TEXT NOT NULL DEFAULT '',
  outcome TEXT NOT NULL DEFAULT 'Pending' CHECK (outcome IN ('Pending', 'Passed Round', 'Offer Received', 'Rejected', 'Withdrew')),
  is_shared BOOLEAN NOT NULL DEFAULT FALSE,
  ai_analysis JSONB DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reflections_user_id ON public.post_interview_reflections(user_id);

-- 19. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'system',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read);

-- ==========================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==========================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resume_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_bank ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarked_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_interview_reflections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles: users read/update own; admins read all
CREATE POLICY "Users manage own profile" ON public.profiles
  FOR ALL USING (auth.uid() = id OR public.is_admin());

-- User-owned private tables (strict auth.uid() = user_id isolation)
CREATE POLICY "Users manage own resumes" ON public.resumes
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own resume analyses" ON public.resume_analyses
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own interviews" ON public.interviews
  FOR ALL USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "Users manage own interview questions" ON public.interview_questions
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own interview answers" ON public.interview_answers
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own interview reports" ON public.interview_reports
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own skill progress" ON public.skill_progress
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own study plans" ON public.study_plans
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own study tasks" ON public.study_tasks
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own job applications" ON public.job_applications
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own interview rounds" ON public.interview_rounds
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own achievements" ON public.user_achievements
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own bookmarks" ON public.bookmarked_questions
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own streaks" ON public.user_streaks
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own reflections" ON public.post_interview_reflections
  FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own notifications" ON public.notifications
  FOR ALL USING (auth.uid() = user_id);

-- Question bank & daily challenges: authenticated read, admin write
CREATE POLICY "Authenticated read question bank" ON public.question_bank
  FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Admins manage question bank" ON public.question_bank
  FOR ALL USING (public.is_admin());
CREATE POLICY "Authenticated read daily challenges" ON public.daily_challenges
  FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Admins manage daily challenges" ON public.daily_challenges
  FOR ALL USING (public.is_admin());

-- ==========================================
-- SUPABASE STORAGE PRIVATE BUCKET (resumes)
-- ==========================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('resumes', 'resumes', FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users upload own resumes" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users read own resumes" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users delete own resumes" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
