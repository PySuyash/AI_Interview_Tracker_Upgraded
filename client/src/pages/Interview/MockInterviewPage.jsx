import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Mic,
  MicOff,
  Volume2,
  SkipForward,
  Send,
  Square,
  Lightbulb,
  Clock,
  CheckCircle2,
  Sparkles,
  Play,
  AlertCircle,
  Code2,
  Terminal,
  ChevronDown,
  ChevronUp,
  Info,
  XCircle,
  Bot,
} from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { runJsTestCasesInSandbox } from '../../utils/codingSandbox.js';
import {
  Button,
  Surface,
  PageHeader,
  ScoreBar,
  ConfirmDialog,
} from '../../components/ui/UiKit.jsx';

const PRESET_ROLES = [
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Java Developer',
  'Python Developer',
  'Data Analyst',
  'Software Engineer',
  'Custom role',
];

const INTERVIEW_TYPES = [
  'Technical Interview',
  'Coding Interview',
  'HR Interview',
  'Behavioral Interview',
  'Resume-Based Interview',
  'Company-Specific Practice',
];

function InterviewerAvatar({ isSpeaking, isThinking, statusLabel, introText, source }) {
  const active = isSpeaking || isThinking;
  return (
    <div className="flex items-start gap-3.5 p-4 rounded-xl bg-indigo-50/50 border border-indigo-200/80">
      <div className="relative shrink-0">
        <div className="w-11 h-11 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-xs">
          <Bot className="w-5 h-5" />
        </div>
        {active && (
          <motion.span
            aria-hidden="true"
            className="absolute -inset-1 rounded-full border-2 border-indigo-400"
            animate={{ scale: [1, 1.15, 1], opacity: [0.8, 0.25, 0.8] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-900">AI Technical Interviewer</span>
            <span className="text-[11px] font-medium text-indigo-700">
              · {source === 'demo' ? 'Demo Mode' : 'Google Gemini'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-700">
            <div className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
              {[0.35, 0.75, 1, 0.6, 0.45].map((h, i) => (
                <motion.span
                  key={i}
                  className="w-0.5 rounded-full bg-indigo-600"
                  animate={
                    active
                      ? { height: [`${Math.round(h * 5)}px`, `${Math.round(h * 14)}px`, `${Math.round(h * 5)}px`] }
                      : { height: '4px' }
                  }
                  transition={
                    active
                      ? { duration: 0.75, repeat: Infinity, delay: i * 0.1, ease: 'easeInOut' }
                      : { duration: 0.2 }
                  }
                />
              ))}
            </div>
            <span>{statusLabel}</span>
          </div>
        </div>
        {introText && (
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">{introText}</p>
        )}
      </div>
    </div>
  );
}

function ExpandableFeedbackSection({ title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-3 bg-slate-50/70 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-slate-100/70 transition-colors"
      >
        <span className="text-xs font-semibold text-slate-900">{title}</span>
        {open ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
      </button>
      {open && <div className="p-4 bg-white">{children}</div>}
    </div>
  );
}

export default function MockInterviewPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [resumes, setResumes] = useState([]);
  const [recentSessions, setRecentSessions] = useState([]);
  const [activeInterview, setActiveInterview] = useState(null);
  const [starting, setStarting] = useState(false);

  // Configuration state
  const [roleSelect, setRoleSelect] = useState(
    PRESET_ROLES.includes(user?.target_job_role) ? user.target_job_role : 'Full Stack Developer'
  );
  const [customRole, setCustomRole] = useState('');
  const [interviewType, setInterviewType] = useState(
    searchParams.get('type') || user?.preferred_interview_category || 'Technical Interview'
  );
  const [companyName, setCompanyName] = useState(searchParams.get('company') || '');
  const [jobDescription, setJobDescription] = useState('');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [questionCount, setQuestionCount] = useState(5);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [mode, setMode] = useState('learning');
  const [answerMode, setAnswerMode] = useState('text');
  const [adaptiveMode, setAdaptiveMode] = useState(true);
  const [resumeId, setResumeId] = useState(searchParams.get('resumeId') || '');

  // Active interview UI state
  const [answerText, setAnswerText] = useState('');
  const [codeText, setCodeText] = useState('');
  const [sandboxRunning, setSandboxRunning] = useState(false);
  const [sandboxOutput, setSandboxOutput] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [latestFeedback, setLatestFeedback] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [questionStartedAt, setQuestionStartedAt] = useState(Date.now());
  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [addingFollowUp, setAddingFollowUp] = useState(false);
  const [loadingNextQuestion, setLoadingNextQuestion] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Voice & Audio state
  const [isListening, setIsListening] = useState(false);
  const [usedVoiceForCurrent, setUsedVoiceForCurrent] = useState(false);
  const [recordAudioConsent, setRecordAudioConsent] = useState(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState(null);
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const speechSupported =
    typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    Promise.all([apiRequest('/api/resumes'), apiRequest('/api/interviews')])
      .then(([resRes, intRes]) => {
        setResumes(resRes.resumes || []);
        const list = intRes.interviews || [];
        setRecentSessions(list);

        const resumeSessionId = searchParams.get('resumeSession');
        if (resumeSessionId) {
          const found = list.find((i) => i.id === resumeSessionId && i.status === 'in_progress');
          if (found) {
            hydrateSession(found);
          }
        }
      })
      .catch(() => {});
  }, [searchParams]);

  const hydrateSession = (session) => {
    setActiveInterview(session);
    const elapsedSec = Math.floor((Date.now() - new Date(session.started_at).getTime()) / 1000);
    const totalSec = (session.duration_minutes || 30) * 60;
    setSecondsLeft(Math.max(60, totalSec - elapsedSec));
    setQuestionStartedAt(Date.now());
    setLatestFeedback(null);
    setAnswerText('');
    setSandboxOutput(null);
    setShowHint(false);
    setSubmitError('');
  };

  const currentQuestion = activeInterview
    ? activeInterview.questions.find((q) => !q.answered_at) || null
    : null;

  // Populate starter code whenever a new coding question loads
  useEffect(() => {
    if (currentQuestion?.coding_problem) {
      setCodeText(currentQuestion.coding_problem.starter_code || '');
      setSandboxOutput(null);
    } else {
      setCodeText('');
      setSandboxOutput(null);
    }
  }, [currentQuestion?.id]);

  // Timer countdown
  useEffect(() => {
    if (!activeInterview || activeInterview.status !== 'in_progress') return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeInterview]);

  // Cleanup speech & recorder on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try { mediaRecorderRef.current.stop(); } catch {}
      }
      if (ttsSupported) {
        try { window.speechSynthesis.cancel(); } catch {}
      }
    };
  }, [ttsSupported]);

  const answeredCount = activeInterview
    ? activeInterview.questions.filter((q) => Boolean(q.answered_at)).length
    : 0;

  const totalQuestionTarget = activeInterview
    ? Math.max(activeInterview.target_question_count || activeInterview.question_count || 5, activeInterview.questions.length)
    : 5;

  const handleStartInterview = async (e) => {
    e.preventDefault();
    const finalRole = roleSelect === 'Custom role' ? customRole.trim() : roleSelect;
    if (!finalRole || finalRole.length < 2) {
      toast.error('Please enter a target job role.');
      return;
    }

    setStarting(true);
    try {
      const res = await apiRequest('/api/interviews', {
        method: 'POST',
        body: {
          job_role: finalRole,
          experience_level: user?.experience_level || 'Fresher',
          technical_skills: user?.technical_skills || [],
          job_description: jobDescription.trim(),
          interview_type: interviewType,
          company_name: companyName.trim(),
          difficulty,
          mode,
          answer_mode: answerMode,
          adaptive_mode: adaptiveMode,
          question_count: Number(questionCount),
          duration_minutes: Number(durationMinutes),
          resume_id: resumeId || null,
        },
      });
      hydrateSession(res.interview);
      toast.success(
        adaptiveMode
          ? 'Interactive adaptive interview started.'
          : `Interview started with ${res.interview.questions.length} tailored questions.`
      );
    } catch (err) {
      toast.error(err.message || 'Could not start interview.');
    } finally {
      setStarting(false);
    }
  };

  const speakCurrentQuestion = () => {
    if (!ttsSupported || !currentQuestion) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(currentQuestion.question_text);
    utter.rate = 0.98;
    utter.onstart = () => setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const toggleSpeechRecognition = async () => {
    if (!speechSupported) {
      toast.info('Speech recognition is unavailable in this browser. Type your answer directly.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
        setIsRecordingAudio(false);
      }
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    let finalBuffer = answerText ? `${answerText.trim()} ` : '';

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalBuffer += `${transcript} `;
        } else {
          interim += transcript;
        }
      }
      setAnswerText(`${finalBuffer}${interim}`.trimStart());
      setUsedVoiceForCurrent(true);
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === 'not-allowed') {
        toast.error('Microphone permission denied. You can continue typing your answer.');
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);

    if (recordAudioConsent && navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          setRecordedAudioUrl(URL.createObjectURL(blob));
          stream.getTracks().forEach((t) => t.stop());
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
        setIsRecordingAudio(true);
      } catch {
        toast.info('Audio recording skipped; live transcript remains active.');
      }
    }
  };

  const handleRunSandboxTests = async () => {
    if (!currentQuestion?.coding_problem) return null;
    setSandboxRunning(true);
    setSubmitError('');
    try {
      const output = await runJsTestCasesInSandbox({
        code: codeText,
        functionName: currentQuestion.coding_problem.function_name,
        testCases: currentQuestion.coding_problem.test_cases || [],
        timeoutMs: 2000,
      });
      setSandboxOutput(output);
      return output;
    } finally {
      setSandboxRunning(false);
    }
  };

  const handleSubmitAnswer = async (skipped = false) => {
    if (!activeInterview || !currentQuestion) return;

    const isCoding = Boolean(currentQuestion.coding_problem);
    if (!skipped && !isCoding && !answerText.trim()) {
      setSubmitError('Please write or dictate your answer before submitting, or click Skip Question.');
      return;
    }
    if (!skipped && isCoding && !codeText.trim()) {
      setSubmitError('Please write your JavaScript solution before submitting, or click Skip Question.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      let testResultsPayload;
      if (isCoding && !skipped) {
        const latestRun = sandboxOutput || (await handleRunSandboxTests());
        testResultsPayload = latestRun?.results || [];
      }

      const durationSeconds = Math.round((Date.now() - questionStartedAt) / 1000);
      const res = await apiRequest(`/api/interviews/${activeInterview.id}/answer`, {
        method: 'POST',
        body: {
          question_id: currentQuestion.id,
          answer: skipped ? '' : isCoding ? codeText.trim() : answerText.trim(),
          code: isCoding && !skipped ? codeText.trim() : undefined,
          language: isCoding ? currentQuestion.coding_problem.language || 'javascript' : undefined,
          test_results: testResultsPayload,
          skipped,
          duration_seconds: durationSeconds,
          used_voice: usedVoiceForCurrent,
        },
      });

      setActiveInterview(res.interview);
      setRecordedAudioUrl(null);
      setUsedVoiceForCurrent(false);

      if (activeInterview.mode === 'learning' && !skipped && res.evaluation) {
        setLatestFeedback({
          questionId: currentQuestion.id,
          questionText: currentQuestion.question_text,
          evaluation: res.evaluation,
          voiceMetrics: res.question?.voice_metrics || null,
          testResults: res.question?.test_results || null,
          adaptedDifficulty: res.adaptedDifficulty || res.interview.current_difficulty,
        });
      } else {
        setLatestFeedback(null);
        setAnswerText('');
        setSandboxOutput(null);
        setShowHint(false);
        setQuestionStartedAt(Date.now());
      }
    } catch (err) {
      setSubmitError(err.message || 'Evaluation request failed. Your answer has been preserved—click Submit to retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleContinueAfterFeedback = async () => {
    if (!activeInterview) return;
    if (!currentQuestion && answeredCount < totalQuestionTarget) {
      setLoadingNextQuestion(true);
      try {
        const res = await apiRequest(`/api/interviews/${activeInterview.id}/next-question`, {
          method: 'POST',
          body: { requestFollowUp: false },
        });
        setActiveInterview(res.interview);
      } catch (err) {
        toast.error(err.message || 'Could not generate next question. Please try again.');
        return;
      } finally {
        setLoadingNextQuestion(false);
      }
    }
    setLatestFeedback(null);
    setAnswerText('');
    setSandboxOutput(null);
    setShowHint(false);
    setQuestionStartedAt(Date.now());
  };

  const handleRequestFollowUp = async () => {
    if (!activeInterview || !latestFeedback) return;
    setAddingFollowUp(true);
    try {
      const res = await apiRequest(`/api/interviews/${activeInterview.id}/next-question`, {
        method: 'POST',
        body: { requestFollowUp: true, previousQuestionId: latestFeedback.questionId },
      });
      setActiveInterview(res.interview);
      setLatestFeedback(null);
      setAnswerText('');
      setSandboxOutput(null);
      setShowHint(false);
      setQuestionStartedAt(Date.now());
      toast.success('Follow-up question added to test deeper understanding.');
    } catch (err) {
      toast.error(err.message || 'Could not generate follow-up question.');
    } finally {
      setAddingFollowUp(false);
    }
  };

  const handleCompleteInterview = async () => {
    if (!activeInterview) return;
    setCompleting(true);
    try {
      await apiRequest(`/api/interviews/${activeInterview.id}/complete`, { method: 'POST' });
      toast.success('Interview completed! Generating your full AI performance report.');
      navigate(`/interview/${activeInterview.id}/report`);
    } catch (err) {
      toast.error(err.message || 'Could not finalize interview.');
    } finally {
      setCompleting(false);
      setEndDialogOpen(false);
    }
  };

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // ==========================================
  // VIEW 1: INTERVIEW CONFIGURATION & RESUME SESSIONS
  // ==========================================
  if (!activeInterview) {
    const inProgressList = recentSessions.filter((s) => s.status === 'in_progress');
    return (
      <div className="space-y-6">
        <PageHeader
          title="AI Mock Interview Engine"
          subtitle="Configure an interactive technical, coding sandbox, behavioral, HR, resume-based, or company-specific session powered by structured 6-criterion evaluation."
        />

        {inProgressList.length > 0 && (
          <Surface className="p-5 bg-indigo-50/40 border-indigo-200">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Resume Interrupted Interview Session</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {inProgressList[0].job_role} · {inProgressList[0].interview_type} ·{' '}
                  {inProgressList[0].questions.filter((q) => q.answered_at).length}/{inProgressList[0].target_question_count || inProgressList[0].question_count} answered
                </p>
              </div>
              <Button size="sm" onClick={() => hydrateSession(inProgressList[0])}>
                <Play className="w-3.5 h-3.5" />
                Resume Session
              </Button>
            </div>
          </Surface>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Surface className="lg:col-span-8 p-6">
            <form onSubmit={handleStartInterview} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="int-role" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Job Role
                  </label>
                  <select
                    id="int-role"
                    value={roleSelect}
                    onChange={(e) => setRoleSelect(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {PRESET_ROLES.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="int-type" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Interview Category
                  </label>
                  <select
                    id="int-type"
                    value={interviewType}
                    onChange={(e) => setInterviewType(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {INTERVIEW_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              {roleSelect === 'Custom role' && (
                <div>
                  <label htmlFor="int-custom-role" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Custom Job Role Title
                  </label>
                  <input
                    id="int-custom-role"
                    type="text"
                    required
                    value={customRole}
                    onChange={(e) => setCustomRole(e.target.value)}
                    placeholder="e.g., DevOps Engineer, Android Kotlin Developer"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              {interviewType === 'Company-Specific Practice' && (
                <div>
                  <label htmlFor="int-company" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Target Company
                  </label>
                  <input
                    id="int-company"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Google, Microsoft, Amazon, TCS, Infosys, or custom company"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              {resumes.length > 0 && (
                <div>
                  <label htmlFor="int-resume" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Link Resume Context (optional, recommended for Resume-Based interviews)
                  </label>
                  <select
                    id="int-resume"
                    value={resumeId}
                    onChange={(e) => setResumeId(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">None (use role + interview memory)</option>
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>{r.file_name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="int-jd" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Target Job Description (optional)
                </label>
                <textarea
                  id="int-jd"
                  rows={2}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste key responsibilities or required tech stack to tailor generated questions..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="int-diff" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Starting Difficulty
                  </label>
                  <select
                    id="int-diff"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option>Beginner</option>
                    <option>Intermediate</option>
                    <option>Advanced</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="int-count" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Question Count
                  </label>
                  <select
                    id="int-count"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {[3, 5, 10, 15].map((c) => (
                      <option key={c} value={c}>{c} Questions</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="int-dur" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Duration
                  </label>
                  <select
                    id="int-dur"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {[15, 30, 45, 60].map((m) => (
                      <option key={m} value={m}>{m} Minutes</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-2">Session Mode</span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setMode('learning')}
                      className={`py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        mode === 'learning' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Learning Mode
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('mock')}
                      className={`py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        mode === 'mock' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Mock Interview Mode
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {mode === 'learning'
                      ? 'Instant 6-criterion feedback, hints, and sample answers after every response.'
                      : 'Realistic uninterrupted progression with consolidated AI report at the end.'}
                  </p>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-2">Answer Mode</span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setAnswerMode('text')}
                      className={`py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        answerMode === 'text' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Text Input
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnswerMode('voice')}
                      className={`py-2 px-3 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        answerMode === 'voice' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Voice + Text
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {speechSupported
                      ? 'Browser Speech-to-Text and spoken prompts available with full text editing.'
                      : 'Speech recognition unavailable in this browser—full text fallback enabled.'}
                  </p>
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adaptiveMode}
                  onChange={(e) => setAdaptiveMode(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">Adaptive Conversational Interviewer:</strong> Dynamically generates each next question from your previous answers and adjusts difficulty in real time.
                </span>
              </label>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end">
                <Button type="submit" size="lg" disabled={starting}>
                  {interviewType === 'Coding Interview' ? <Code2 className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {starting ? 'Generating Personalized Question...' : 'Start Interview'}
                </Button>
              </div>
            </form>
          </Surface>

          {/* 6-Criterion Evaluation Rubric & Past Sessions Sidebar */}
          <div className="lg:col-span-4 space-y-6">
            <Surface className="p-5">
              <h2 className="text-sm font-semibold text-slate-900">6-Criterion AI Evaluation Rubric</h2>
              <p className="text-xs text-slate-500 mt-1">
                Every answer is evaluated with structured JSON scoring—approximate AI assessments to guide revision, never guaranteed judgments.
              </p>
              <div className="mt-4 space-y-2 text-xs">
                {[
                  ['Technical Accuracy', '25%'],
                  ['Conceptual Understanding', '20%'],
                  ['Completeness', '15%'],
                  ['Relevance', '15%'],
                  ['Communication Clarity', '15%'],
                  ['Problem Solving', '10%'],
                ].map(([label, weight]) => (
                  <div key={label} className="flex justify-between py-1.5 border-b border-slate-100 last:border-none">
                    <span className="text-slate-700 font-medium">{label}</span>
                    <span className="font-mono tabular-nums font-semibold text-indigo-700">{weight}</span>
                  </div>
                ))}
              </div>
            </Surface>

            <Surface className="p-5">
              <h2 className="text-sm font-semibold text-slate-900 mb-3">Recent Interviews</h2>
              {recentSessions.length === 0 ? (
                <p className="text-xs text-slate-500">No sessions completed yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentSessions.slice(0, 4).map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">{s.job_role}</div>
                        <div className="text-[11px] text-slate-500">{s.interview_type} · {s.current_difficulty || s.difficulty}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          s.status === 'completed' ? navigate(`/interview/${s.id}/report`) : hydrateSession(s)
                        }
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 whitespace-nowrap cursor-pointer"
                      >
                        {s.status === 'completed' ? `${s.overall_score ?? 0}% · Report` : 'Resume'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Surface>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW 2: DISTRACTION-FREE INTERVIEW SESSION
  // ==========================================
  const allAnswered = !currentQuestion && !latestFeedback;
  const progressPct = Math.round((answeredCount / Math.max(1, totalQuestionTarget)) * 100);
  const currentDiff = activeInterview.current_difficulty || activeInterview.difficulty;
  const isCodingQuestion = Boolean(currentQuestion?.coding_problem);

  const avatarStatus = submitting
    ? 'Evaluating your response...'
    : addingFollowUp
    ? 'Preparing follow-up probe...'
    : completing
    ? 'Compiling final report...'
    : isSpeaking
    ? 'Speaking question aloud'
    : latestFeedback
    ? 'Feedback ready'
    : 'Listening for your answer';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Compact Session Top Bar */}
      <Surface className="p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-slate-500">
            {activeInterview.job_role} · {activeInterview.interview_type} ·{' '}
            <span className="font-semibold text-indigo-700">Level: {currentDiff}</span> ·{' '}
            {activeInterview.mode === 'learning' ? 'Learning Mode' : 'Mock Interview Mode'}
          </div>
          <div className="mt-1 flex items-center gap-3">
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
              Question {Math.min(answeredCount + (latestFeedback ? 0 : 1), totalQuestionTarget)} of {totalQuestionTarget}
            </span>
            <div className="w-36 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-600 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-mono tabular-nums text-sm font-semibold text-slate-800 px-3 py-1.5 rounded-lg bg-slate-100">
            <Clock className="w-4 h-4 text-slate-500" />
            <span>{formatTimer(secondsLeft)}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setEndDialogOpen(true)}>
            <Square className="w-3.5 h-3.5 text-red-600" />
            End Interview
          </Button>
        </div>
      </Surface>

      {/* AI Interviewer Avatar with Speaking / Thinking Indicator */}
      <InterviewerAvatar
        isSpeaking={isSpeaking}
        isThinking={submitting || addingFollowUp || completing}
        statusLabel={avatarStatus}
        introText={
          latestFeedback
            ? `Review the structured feedback below. Next adapted difficulty: ${latestFeedback.adaptedDifficulty || currentDiff}.`
            : currentQuestion?.interviewer_intro || 'Take a moment to structure your thoughts, then answer clearly.'
        }
        source={activeInterview.generation_source}
      />

      {/* All questions completed prompt */}
      {allAnswered ? (
        <Surface className="p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">All Questions Completed</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            You have completed every question in this session. Generate your consolidated AI performance report, skill updates, and downloadable PDF summary.
          </p>
          <Button size="lg" onClick={handleCompleteInterview} disabled={completing}>
            {completing ? 'Generating Final Report...' : 'View Final Interview Report'}
          </Button>
        </Surface>
      ) : latestFeedback ? (
        /* Expandable Advanced 6-Criterion AI Feedback UI */
        <Surface className="p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-indigo-700">
                Immediate Feedback · {latestFeedback.evaluation.evaluation_source === 'demo' ? 'Demo Mode Evaluator' : 'Google Gemini AI Evaluator'}
              </div>
              <h2 className="mt-1 text-base font-semibold text-slate-900 leading-snug">{latestFeedback.questionText}</h2>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs text-slate-500">Overall Score</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-indigo-700">
                {latestFeedback.evaluation.overall_score ?? latestFeedback.evaluation.total_score}%
              </div>
            </div>
          </div>

          {/* Honest AI Score Disclaimer */}
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
            <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <span>
              {latestFeedback.evaluation.score_disclaimer ||
                'AI-generated scores are approximate assessments meant to guide practice and are not guaranteed objective judgments.'}
            </span>
          </div>

          {/* All 6 Criterion Score Bars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <ScoreBar label="Technical Accuracy" score={latestFeedback.evaluation.technical_accuracy} />
            <ScoreBar label="Conceptual Understanding" score={latestFeedback.evaluation.conceptual_understanding} />
            <ScoreBar label="Completeness" score={latestFeedback.evaluation.completeness ?? latestFeedback.evaluation.total_score} />
            <ScoreBar label="Relevance" score={latestFeedback.evaluation.relevance} />
            <ScoreBar label="Communication Clarity" score={latestFeedback.evaluation.communication_clarity ?? latestFeedback.evaluation.clarity_structure} />
            <ScoreBar label="Problem Solving" score={latestFeedback.evaluation.problem_solving ?? latestFeedback.evaluation.total_score} />
          </div>

          {/* Expandable Detailed Feedback Sections */}
          <div className="space-y-3">
            <ExpandableFeedbackSection title="Detailed AI Assessment & Strengths / Weaknesses" defaultOpen={true}>
              <div className="space-y-4">
                {latestFeedback.evaluation.detailed_feedback && (
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {latestFeedback.evaluation.detailed_feedback}
                  </p>
                )}

                {latestFeedback.voiceMetrics && (
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-wrap gap-x-6 gap-y-1.5">
                    <span><strong>Words:</strong> {latestFeedback.voiceMetrics.wordCount}</span>
                    <span><strong>Duration:</strong> {latestFeedback.voiceMetrics.durationSeconds}s</span>
                    <span><strong>Pace:</strong> {latestFeedback.voiceMetrics.wordsPerMinute ? `${latestFeedback.voiceMetrics.wordsPerMinute} WPM (${latestFeedback.voiceMetrics.paceLabel})` : 'Not measured'}</span>
                    <span><strong>Filler Words:</strong> {latestFeedback.voiceMetrics.fillerWordCount}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-xs font-semibold text-emerald-800">Strengths</h3>
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-700 list-disc pl-4">
                      {(latestFeedback.evaluation.strengths || latestFeedback.evaluation.what_did_well || []).map((w, i) => <li key={i}>{w}</li>)}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-amber-800">Weaknesses</h3>
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-700 list-disc pl-4">
                      {(latestFeedback.evaluation.weaknesses || latestFeedback.evaluation.what_was_missing || []).map((m, i) => <li key={i}>{m}</li>)}
                    </ul>
                  </div>
                </div>
              </div>
            </ExpandableFeedbackSection>

            <ExpandableFeedbackSection title="Concept Audit: Correct, Missing & Incorrect Statements" defaultOpen={true}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <h3 className="font-semibold text-emerald-800">Correct Concepts Identified</h3>
                  <ul className="mt-1.5 space-y-1 text-slate-700 list-disc pl-4">
                    {(latestFeedback.evaluation.correct_concepts || []).length ? (
                      latestFeedback.evaluation.correct_concepts.map((c, i) => <li key={i}>{c}</li>)
                    ) : (
                      <li className="list-none text-slate-500">None explicitly highlighted.</li>
                    )}
                  </ul>
                </div>
                <div>
                  <h3 className="font-semibold text-amber-800">Missing Concepts</h3>
                  <ul className="mt-1.5 space-y-1 text-slate-700 list-disc pl-4">
                    {(latestFeedback.evaluation.missing_concepts || latestFeedback.evaluation.what_was_missing || []).length ? (
                      (latestFeedback.evaluation.missing_concepts || latestFeedback.evaluation.what_was_missing).map((c, i) => <li key={i}>{c}</li>)
                    ) : (
                      <li className="list-none text-slate-500">Core expected concepts covered.</li>
                    )}
                  </ul>
                </div>
              </div>
              {(latestFeedback.evaluation.incorrect_statements || latestFeedback.evaluation.incorrect_concepts || []).length > 0 && (
                <div className="mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900">
                  <strong className="block mb-1">Incorrect Statements Flagged:</strong>
                  <ul className="list-disc pl-4 space-y-1">
                    {(latestFeedback.evaluation.incorrect_statements || latestFeedback.evaluation.incorrect_concepts).map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
              )}
            </ExpandableFeedbackSection>

            <ExpandableFeedbackSection title="Suggested Improved Answer & Complexity Review" defaultOpen={false}>
              <div className="space-y-3">
                {(latestFeedback.evaluation.time_complexity || latestFeedback.evaluation.space_complexity) && (
                  <div className="flex flex-wrap gap-4 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg p-3">
                    {latestFeedback.evaluation.time_complexity && <span>Time: {latestFeedback.evaluation.time_complexity}</span>}
                    {latestFeedback.evaluation.space_complexity && <span>Space: {latestFeedback.evaluation.space_complexity}</span>}
                  </div>
                )}
                {latestFeedback.evaluation.code_quality_notes?.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-slate-900">Code Quality Notes</div>
                    <ul className="mt-1 text-xs text-slate-700 list-disc pl-4 space-y-1">
                      {latestFeedback.evaluation.code_quality_notes.map((n, i) => <li key={i}>{n}</li>)}
                    </ul>
                  </div>
                )}
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {latestFeedback.evaluation.suggested_improved_answer || latestFeedback.evaluation.improved_sample_answer}
                </p>
              </div>
            </ExpandableFeedbackSection>
          </div>

          {latestFeedback.evaluation.follow_up_question && (
            <div className="p-3.5 rounded-lg bg-indigo-50/60 border border-indigo-200 text-xs text-indigo-950">
              <strong>Suggested Follow-Up Probe: </strong>
              {latestFeedback.evaluation.follow_up_question}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <Button variant="secondary" onClick={handleRequestFollowUp} disabled={addingFollowUp || loadingNextQuestion}>
              <Sparkles className="w-4 h-4 text-indigo-600" />
              {addingFollowUp ? 'Generating Follow-Up...' : 'Ask Probing Follow-Up Question'}
            </Button>
            {currentQuestion || answeredCount < totalQuestionTarget ? (
              <Button onClick={handleContinueAfterFeedback} disabled={loadingNextQuestion}>
                {loadingNextQuestion ? 'Generating Next Question...' : 'Continue to Next Question'}
              </Button>
            ) : (
              <Button onClick={handleCompleteInterview} disabled={completing}>
                {completing ? 'Finalizing...' : 'Finish & View Consolidated Report'}
              </Button>
            )}
          </div>
        </Surface>
      ) : (
        /* Active Single-Question Focus Panel (Standard OR Coding Sandbox) */
        <Surface className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-indigo-700">
                {currentQuestion.topic} · {currentQuestion.question_type} · {currentQuestion.difficulty}
                {currentQuestion.is_follow_up ? ' · Follow-Up Probe' : ''}
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
                {currentQuestion.question_text}
              </h2>
            </div>

            {ttsSupported && (
              <Button variant="secondary" size="sm" onClick={speakCurrentQuestion} aria-label="Read question aloud">
                <Volume2 className="w-4 h-4" />
                Listen
              </Button>
            )}
          </div>

          {activeInterview.mode === 'learning' && currentQuestion.hints?.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {showHint ? 'Hide Hint' : 'Show Hint'}
              </button>
              {showHint && (
                <div className="mt-2 p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-xs text-amber-900">
                  {currentQuestion.hints.join(' ')}
                </div>
              )}
            </div>
          )}

          {isCodingQuestion ? (
            /* Coding Interview Workbench with Isolated Client-Side Web Worker Sandbox */
            <div className="space-y-4">
              {Boolean(currentQuestion.coding_problem.constraints?.length) && (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                  <strong className="text-slate-900">Constraints: </strong>
                  {Array.isArray(currentQuestion.coding_problem.constraints)
                    ? currentQuestion.coding_problem.constraints.join(' · ')
                    : currentQuestion.coding_problem.constraints}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label htmlFor="coding-solution-editor" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Code2 className="w-4 h-4 text-indigo-600" />
                    JavaScript Solution ({currentQuestion.coding_problem.function_name})
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={handleRunSandboxTests}
                    disabled={sandboxRunning}
                  >
                    <Terminal className="w-3.5 h-3.5" />
                    {sandboxRunning ? 'Running Tests...' : 'Run Test Cases (Browser Sandbox)'}
                  </Button>
                </div>
                <textarea
                  id="coding-solution-editor"
                  rows={10}
                  spellCheck={false}
                  value={codeText}
                  onChange={(e) => {
                    setCodeText(e.target.value);
                    setSandboxOutput(null);
                  }}
                  className="w-full px-4 py-3 font-mono text-xs sm:text-sm bg-slate-900 text-slate-100 border border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                />
              </div>

              {/* Test Cases & Sandbox Results Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Test Cases ({(currentQuestion.coding_problem.test_cases || []).length})</span>
                  {sandboxOutput && !sandboxOutput.fatalError && (
                    <span className="font-mono text-indigo-700">
                      {sandboxOutput.results.filter((r) => r.passed).length}/{sandboxOutput.results.length} Passed
                    </span>
                  )}
                </div>

                {sandboxOutput?.fatalError && (
                  <div role="alert" className="p-3 bg-red-50 border-b border-red-200 text-xs text-red-800 flex items-start gap-2">
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{sandboxOutput.fatalError}</span>
                  </div>
                )}

                <div className="divide-y divide-slate-100">
                  {(sandboxOutput?.results?.length
                    ? sandboxOutput.results
                    : currentQuestion.coding_problem.test_cases || []
                  ).map((tc, i) => (
                    <div key={i} className="px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                      <div className="font-mono space-y-0.5">
                        <div className="font-sans font-semibold text-slate-900">{tc.label || `Case ${i + 1}`}</div>
                        <div className="text-slate-600">Input: {tc.input_json}</div>
                        <div className="text-slate-600">Expected: {tc.expected_json}</div>
                        {tc.actual_json !== undefined && (
                          <div className={tc.passed ? 'text-emerald-700' : 'text-red-700'}>
                            Actual: {tc.actual_json} {tc.error ? `(${tc.error})` : ''}
                          </div>
                        )}
                      </div>
                      {tc.passed !== undefined ? (
                        <span
                          className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-md ${
                            tc.passed ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {tc.passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                          {tc.passed ? `Pass (${tc.durationMs ?? 0}ms)` : 'Fail'}
                        </span>
                      ) : (
                        <span className="text-slate-400">Not run</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {submitError && (
                <div role="alert" className="flex items-start gap-2 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}
            </div>
          ) : (
            /* Standard Text + Voice Answer Panel */
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-slate-100">
                <div className="flex items-center gap-3">
                  <Button
                    variant={isListening ? 'danger' : 'secondary'}
                    size="sm"
                    onClick={toggleSpeechRecognition}
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    {isListening ? 'Stop Dictation' : 'Voice Answer (Mic)'}
                  </Button>
                  {isListening && (
                    <span className="text-xs font-semibold text-red-700">
                      Microphone active {isRecordingAudio ? '· Recording audio' : '· Live transcribing'}
                    </span>
                  )}
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recordAudioConsent}
                    onChange={(e) => setRecordAudioConsent(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Consent to local audio recording for self-playback
                </label>
              </div>

              {recordedAudioUrl && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-3">
                  <span className="text-xs font-medium text-slate-700">Recorded take:</span>
                  <audio controls src={recordedAudioUrl} className="h-8 flex-1" />
                </div>
              )}

              <div>
                <label htmlFor="interview-answer-input" className="block text-xs font-semibold text-slate-700 mb-2">
                  Your Answer {usedVoiceForCurrent ? '(Live editable transcript)' : ''}
                </label>
                <textarea
                  id="interview-answer-input"
                  rows={7}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Explain the core mechanism clearly, provide a concrete example, and discuss key edge cases or trade-offs..."
                  className="w-full px-4 py-3 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                />
                {submitError && (
                  <div role="alert" className="mt-2 flex items-start gap-2 text-xs text-red-700">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button variant="ghost" onClick={() => handleSubmitAnswer(true)} disabled={submitting}>
              <SkipForward className="w-4 h-4" />
              Skip Question
            </Button>
            <Button onClick={() => handleSubmitAnswer(false)} disabled={submitting}>
              <Send className="w-4 h-4" />
              {submitting
                ? 'Evaluating with AI...'
                : isCodingQuestion
                ? 'Submit Code for AI Review'
                : 'Submit Answer'}
            </Button>
          </div>
        </Surface>
      )}

      <ConfirmDialog
        open={endDialogOpen}
        title="End Interview Early?"
        message="Finishing now will compile all answered questions into your final AI interview report. You cannot resume once completed."
        confirmLabel="Finish & Generate Report"
        loading={completing}
        onConfirm={handleCompleteInterview}
        onCancel={() => setEndDialogOpen(false)}
      />
    </div>
  );
}
