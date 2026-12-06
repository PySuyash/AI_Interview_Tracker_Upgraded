import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  FileText,
  Mic,
  TrendingUp,
  CalendarCheck,
  Briefcase,
  Star,
  Check,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Button, ScoreBar } from '../../components/ui/UiKit.jsx';

const PREVIEW_SCENARIOS = {
  technical: {
    label: 'Technical',
    role: 'Full Stack Developer · Intermediate',
    topic: 'JavaScript Closures',
    question: 'Explain how JavaScript closures work and describe a production scenario where lexical scoping prevents state bugs.',
    sampleSnippet: 'A closure binds an inner function to its surrounding lexical environment. In a debounced search utility, timerId stays private in the outer scope so each keystroke clears the previous timeout cleanly.',
    rubric: [
      { label: 'Technical Accuracy', score: 86 },
      { label: 'Conceptual Understanding', score: 82 },
      { label: 'Completeness & Relevance', score: 88 },
      { label: 'Clarity & Problem Solving', score: 84 },
    ],
    total: 85,
    note: 'Illustrative sample preview: addressed lexical environment capture and practical debouncing. Next step: mention timer teardown on unmount to avoid retained references.',
  },
  resume: {
    label: 'Resume-Based',
    role: 'Frontend Developer · Resume Grounded',
    topic: 'React Hooks & SQL Optimization',
    question: 'Your resume notes a 28% API latency reduction using PostgreSQL composite indexes. How did you choose column order and verify the query plan?',
    sampleSnippet: 'We profiled slow endpoints with EXPLAIN ANALYZE and placed high-selectivity equality columns (tenant_id) before range predicates (created_at) to follow the B-Tree leftmost prefix rule.',
    rubric: [
      { label: 'Technical Accuracy', score: 91 },
      { label: 'Conceptual Understanding', score: 88 },
      { label: 'Completeness & Relevance', score: 92 },
      { label: 'Clarity & Problem Solving', score: 86 },
    ],
    total: 89,
    note: 'Illustrative sample preview: grounded directly in candidate resume metrics without inventing experience. Strong command of B-Tree prefix ordering.',
  },
  behavioral: {
    label: 'Behavioral STAR',
    role: 'Software Engineer · STAR Framework',
    topic: 'Technical Disagreement',
    question: 'Tell me about a time you disagreed with a teammate over an architecture choice and how you aligned on the final solution.',
    sampleSnippet: 'Situation: API response times spiked during peak tests. Action: I built a 30-minute benchmark comparing cache-aside vs materialized views so we decided with latency data rather than preference.',
    rubric: [
      { label: 'Technical Accuracy', score: 80 },
      { label: 'Conceptual Understanding', score: 84 },
      { label: 'Completeness & Relevance', score: 88 },
      { label: 'Clarity & Problem Solving', score: 86 },
    ],
    total: 84,
    note: 'Illustrative sample preview: clear Situation and data-driven Action. Quantify the final Result to complete the STAR arc.',
  },
};

const WORKFLOW_STEPS = [
  { num: '01', title: 'Prepare', text: 'Upload your PDF resume, set your target role, and map daily study blocks.' },
  { num: '02', title: 'Practice', text: 'Run adaptive text, voice, or coding sandbox interviews tailored to your history.' },
  { num: '03', title: 'Evaluate', text: 'Receive structured 6-criterion AI feedback, gaps, and sample answers.' },
  { num: '04', title: 'Identify Weaknesses', text: 'Inspect your Interactive Skill Map to spot recurring misconceptions early.' },
  { num: '05', title: 'Improve & Track', text: 'Follow AI-generated study plans, STAR drills, and job pipeline reminders.' },
];

const DEMO_TESTIMONIALS = [
  {
    name: 'Rohan Kulkarni',
    role: 'Final-Year CS Student · Illustrative Demo Profile',
    before: 'Struggled to structure answers on JavaScript closures and React effect cleanup during practice rounds.',
    outcome: 'Raised topic scores from 52% to 81% across four mock sessions by targeting recurring rubric gaps.',
  },
  {
    name: 'Meera Krishnan',
    role: 'Junior Backend Developer · Illustrative Demo Profile',
    before: 'Entered behavioral interviews without concise STAR narratives and lost track of recruiter follow-ups.',
    outcome: 'Built six reusable STAR stories and tracked 12 active applications in one Kanban workspace.',
  },
  {
    name: 'Siddharth Verma',
    role: 'Career Switcher (Data & Full Stack) · Illustrative Demo Profile',
    before: 'Unsure which resume projects would attract the deepest technical follow-up questions.',
    outcome: 'Used Resume-Based interviews to rehearse SQL indexing and API security questions drawn from his real projects.',
  },
];

const FAQS = [
  {
    q: 'Can I test AI Interview Tracker without configuring API keys?',
    a: 'Yes. Clicking "Try Demo" opens an explicitly labeled Demo Mode with sample progress, a pre-analyzed resume, and simulated feedback so you can explore every workflow immediately. Your personal account starts completely empty and uses live Google Gemini AI.',
  },
  {
    q: 'How are mock interview answers scored?',
    a: 'Every answer is evaluated across six structured criteria: Technical Accuracy, Conceptual Understanding, Completeness, Relevance, Communication Clarity, and Problem Solving. AI scores are approximate assessments meant to guide revision—never guaranteed objective judgments.',
  },
  {
    q: 'Does the Readiness Score guarantee I will get hired?',
    a: 'No. The Interview Readiness Score is a transparent preparation indicator measuring your consistency, topic scores, communication clarity, and resume alignment. Hiring outcomes depend on many external factors beyond any single platform.',
  },
  {
    q: 'Does voice interview mode work in all browsers?',
    a: 'Voice mode uses the browser Web Speech API for live transcription, SpeechSynthesis for spoken questions, and optional MediaRecorder audio capture with explicit consent. If a browser does not support speech recognition, full text input is always available.',
  },
  {
    q: 'How is my resume and interview history kept private?',
    a: 'All resumes, evaluations, job applications, and post-interview reflections are scoped strictly to your authenticated account on the backend with PostgreSQL Row Level Security support, and you can delete uploaded resumes or your entire account at any time.',
  },
];

export default function LandingPage() {
  const { isAuthenticated, enterDemoMode } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const [activeScenario, setActiveScenario] = useState('technical');
  const [openFaq, setOpenFaq] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const scenario = PREVIEW_SCENARIOS[activeScenario];

  const handleLaunchDemo = async () => {
    setDemoLoading(true);
    try {
      await enterDemoMode('user');
      toast.success('Demo Mode started with sample preparation data.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message || 'Unable to start Demo Mode.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div id="home" className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Exactly 3 Zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#home"
            className="font-display text-lg font-bold tracking-normal text-slate-900 whitespace-nowrap shrink-0"
          >
            AI Interview Tracker
          </a>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#home" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#about" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              About
            </a>
            <Link to="/login" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Login
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to={isAuthenticated ? '/dashboard' : '/register'}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              {isAuthenticated ? 'Open Workspace' : 'Get Started'}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle mobile menu"
              className="md:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2 text-sm font-medium text-slate-700">
            <a href="#home" onClick={() => setMobileMenuOpen(false)} className="block py-1.5">Home</a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="block py-1.5">Features</a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="block py-1.5">How It Works</a>
            <a href="#about" onClick={() => setMobileMenuOpen(false)} className="block py-1.5">About</a>
            <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="block py-1.5 text-indigo-700">Login</Link>
          </div>
        )}
      </header>

      <main>
        {/* 1. Hero Section */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-indigo-700">
                Structured Technical, Coding, Behavioral & Resume Preparation
              </p>
              <h1
                className="mt-3 font-display font-extrabold tracking-tight text-slate-900 leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)' }}
              >
                Your Personal AI Interview Coach
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Practice smarter with live adaptive Gemini interviews, pinpoint recurring weaknesses on your skill map, and track real readiness progress.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button
                  size="lg"
                  onClick={() => navigate(isAuthenticated ? '/dashboard' : '/register')}
                >
                  {isAuthenticated ? 'Open My Workspace' : 'Create Account'}
                  <ArrowRight className="w-4 h-4" />
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  disabled={demoLoading}
                  onClick={handleLaunchDemo}
                >
                  {demoLoading ? 'Launching Demo...' : 'Try Demo'}
                </Button>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600">
                <a
                  href="#features"
                  className="font-semibold text-indigo-700 hover:text-indigo-900 underline underline-offset-4"
                >
                  Explore Features
                </a>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>Demo Mode uses clearly labeled sample data · Real accounts start clean</span>
              </div>
            </div>

            {/* Interactive Focal Anchor: AI Mock Interview Preview */}
            <div className="lg:col-span-6">
              <div className="h-full bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                    <div>
                      <div className="text-xs font-medium text-slate-500">Interactive Evaluation Preview</div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5">{scenario.role}</div>
                    </div>
                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist" aria-label="Interview preview mode">
                      {Object.entries(PREVIEW_SCENARIOS).map(([key, item]) => (
                        <button
                          key={key}
                          type="button"
                          role="tab"
                          aria-selected={activeScenario === key}
                          onClick={() => setActiveScenario(key)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            activeScenario === key
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="text-xs font-medium text-indigo-700">Topic · {scenario.topic}</div>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900 leading-relaxed">
                      {scenario.question}
                    </p>
                    <p className="mt-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
                      Candidate excerpt: &ldquo;{scenario.sampleSnippet}&rdquo;
                    </p>
                  </div>

                  <div className="mt-5 space-y-2.5">
                    {scenario.rubric.map((r) => (
                      <ScoreBar key={r.label} label={r.label} score={r.score} />
                    ))}
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-200 flex items-start justify-between gap-4">
                  <p className="text-xs text-slate-600 leading-relaxed">{scenario.note}</p>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] text-slate-500">Weighted Score</div>
                    <div className="font-mono tabular-nums text-xl font-bold text-indigo-700">{scenario.total}%</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width Methodology Strip below hero split */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-slate-200">
            <div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">6 Criteria</div>
              <div className="mt-1 text-xs text-slate-600">Accuracy, Understanding, Completeness, Relevance, Clarity &amp; Problem Solving</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">6 Modes</div>
              <div className="mt-1 text-xs text-slate-600">Technical, Coding Sandbox, HR, Behavioral, Resume &amp; Company</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">PDF Reports</div>
              <div className="mt-1 text-xs text-slate-600">Downloadable question-by-question reviews</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-900">Demo + Live</div>
              <div className="mt-1 text-xs text-slate-600">Explicit Try Demo mode or live Google Gemini &amp; Supabase</div>
            </div>
          </div>
        </section>

        {/* 2. How It Works */}
        <section id="how-it-works" className="bg-white border-y border-slate-200 py-18">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-indigo-700">How It Works</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                A closed feedback loop from first draft to interview readiness
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600">
                Prepare → Practice → Evaluate → Identify Weaknesses → Improve → Track Progress → Become Interview-Ready.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-5 gap-6">
              {WORKFLOW_STEPS.map((step) => (
                <div key={step.num} className="pt-4 border-t border-slate-200">
                  <div className="font-mono tabular-nums text-xs font-semibold text-indigo-700">{step.num}.</div>
                  <h3 className="mt-2 text-base font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{step.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Platform Features (Asymmetric Bento Grid) */}
        <section id="features" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-18">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-indigo-700">Platform Features</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Every daily interview workflow in one disciplined workspace
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-6 gap-6">
            <div className="md:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
              <Mic className="w-5 h-5 text-indigo-600" />
              <h3 className="mt-3 text-lg font-semibold text-slate-900">01. AI Mock Interview Engine with Interview Memory</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Practice one question at a time in Learning Mode (instant feedback & hints) or Mock Interview Mode (realistic timed progression with consolidated final report). Your interview history prevents repeat questions and re-tests weak concepts from fresh angles.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>Text & Browser Speech-to-Text</span>
                <span aria-hidden="true">·</span>
                <span>Spoken Questions (SpeechSynthesis)</span>
                <span aria-hidden="true">·</span>
                <span>Auto-Saved Progress</span>
              </div>
            </div>

            <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
              <FileText className="w-5 h-5 text-blue-600" />
              <h3 className="mt-3 text-lg font-semibold text-slate-900">02. Resume Analyzer</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Upload PDF resumes to extract skills, projects, and missing competencies—then generate interview questions grounded strictly in your actual resume text.
              </p>
            </div>

            <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
              <TrendingUp className="w-5 h-5 text-emerald-600" />
              <h3 className="mt-3 text-lg font-semibold text-slate-900">03. Weakness Detection</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Tracks topic scores across multiple attempts to separate one-off slips from recurring misconceptions and recommends targeted revision exercises.
              </p>
            </div>

            <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
              <Star className="w-5 h-5 text-indigo-600" />
              <h3 className="mt-3 text-lg font-semibold text-slate-900">04. STAR Answer Builder</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Draft behavioral stories across Situation, Task, Action, and Result sections and receive polished versions built solely from your real experiences.
              </p>
            </div>

            <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
              <CalendarCheck className="w-5 h-5 text-blue-600" />
              <h3 className="mt-3 text-lg font-semibold text-slate-900">05. Personalized Study Planner</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Converts your daily prep minutes, target interview date, and weak topics into a concrete 7-day checklist you can complete, edit, or regenerate.
              </p>
            </div>

            <div className="md:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div>
                <Briefcase className="w-5 h-5 text-indigo-600" />
                <h3 className="mt-2 text-lg font-semibold text-slate-900">06. Job Application Tracker, Daily Challenges & Post-Interview Reflections</h3>
                <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
                  Manage applications in Kanban and List views, maintain a deduplicated daily practice streak across Technical, Coding, HR, and Aptitude prompts, and log private post-interview debriefs to generate next-round recovery plans.
                </p>
              </div>
              <Button onClick={handleLaunchDemo} disabled={demoLoading} className="shrink-0">
                Explore Demo Workspace
              </Button>
            </div>
          </div>
        </section>

        {/* 4, 5, 6. Skill Improvement, Resume-Based Prep & Readiness Section */}
        <section id="about" className="bg-white border-y border-slate-200 py-18">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
              <div>
                <p className="text-sm font-semibold text-indigo-700">Skill Improvement & Resume Grounding</p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Measure real multi-attempt progress instead of guessing what to revise
                </h2>
                <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                  Rather than labeling you weak after a single missed prompt, AI Interview Tracker stores every topic evaluation over time—surfacing whether you are improving or regressing so your next study block hits the right concept.
                </p>
                <ul className="mt-6 space-y-3 text-sm text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Resume-based questions pull strictly from your uploaded PDF skills and projects—never fabricated experience.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Transparent Interview Readiness Score out of 100 across six measurable dimensions—clearly framed as a preparation indicator, not a hiring promise.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Company-specific preparation tracks for Google, Microsoft, Amazon, TCS, Infosys, Wipro, Accenture, and custom companies with clear source attribution.</span>
                  </li>
                </ul>
              </div>

              <div className="space-y-6">
                <div className="border border-slate-200 rounded-xl p-6 bg-slate-50/50">
                  <div className="text-xs font-semibold text-slate-500">Sample Longitudinal Skill Tracking</div>
                  <div className="mt-4 divide-y divide-slate-200">
                    <div className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">JavaScript Closures</div>
                        <div className="text-xs text-slate-500">Previous 45% · Latest 75% · 3 attempts</div>
                      </div>
                      <span className="text-xs font-semibold text-emerald-700">Improving (+30%)</span>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">React Hooks & Cleanup</div>
                        <div className="text-xs text-slate-500">Previous 60% · Latest 40% · 2 attempts</div>
                      </div>
                      <span className="text-xs font-semibold text-red-700">Needs Attention (-20%)</span>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">PostgreSQL Indexing</div>
                        <div className="text-xs text-slate-500">Previous 78% · Latest 83% · 2 attempts</div>
                      </div>
                      <span className="text-xs font-semibold text-indigo-700">Strong (+5%)</span>
                    </div>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-6 bg-white">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <div className="text-xs font-medium text-slate-500">Interview Readiness Indicator (Sample)</div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5">Full Stack Developer Track</div>
                    </div>
                    <div className="font-mono tabular-nums text-2xl font-bold text-indigo-700">76 / 100</div>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Calculated transparently from Technical Skills, Conceptual Understanding, Communication, Problem Solving, Resume Alignment, and Mock Consistency.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 8. Demo Testimonials (Clearly Labeled) */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-18">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-indigo-700">Candidate Preparation Scenarios (Illustrative Demo Content)</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Built for students, freshers, and practicing engineers
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {DEMO_TESTIMONIALS.map((item) => (
              <div key={item.name} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
                <div className="space-y-3 text-sm">
                  <p className="text-slate-600 leading-relaxed">
                    <span className="font-semibold text-slate-900">Challenge: </span>
                    {item.before}
                  </p>
                  <p className="text-slate-700 leading-relaxed">
                    <span className="font-semibold text-emerald-700">Preparation outcome: </span>
                    {item.outcome}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <div className="text-sm font-semibold text-slate-900">{item.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{item.role}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 9. FAQ Section */}
        <section className="bg-white border-t border-slate-200 py-18">
          <div className="max-w-3xl mx-auto px-4 sm:px-6">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-center">
              Frequently Asked Questions
            </h2>
            <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
              {FAQS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={faq.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="text-sm sm:text-base font-semibold text-slate-900">{faq.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && <p className="pb-4 text-sm text-slate-600 leading-relaxed">{faq.a}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* 10. Quiet Footer */}
      <footer className="bg-slate-900 text-slate-400 py-10 border-t border-slate-800">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-sm">
          <div>
            <div className="font-display font-bold text-white">AI Interview Tracker</div>
            <p className="mt-1 text-xs text-slate-400">
              Structured interview preparation platform. Readiness metrics measure practice progress and do not guarantee hiring outcomes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
            <Link to="/login" className="hover:text-white transition-colors">Login</Link>
            <Link to="/register" className="hover:text-white transition-colors">Create Account</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
