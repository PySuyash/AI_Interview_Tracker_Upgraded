import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import DashboardLayout from './components/layout/DashboardLayout.jsx';
import LandingPage from './pages/Landing/LandingPage.jsx';
import { LoginPage, RegisterPage, ForgotPasswordPage, OnboardingPage } from './pages/Auth/AuthPages.jsx';
import VerifyEmailPage from './pages/Auth/VerifyEmailPage.jsx';
import DashboardPage from './pages/Dashboard/DashboardPage.jsx';
import ResumeAnalyzerPage from './pages/Resume/ResumeAnalyzerPage.jsx';
import MockInterviewPage from './pages/Interview/MockInterviewPage.jsx';
import InterviewReportPage from './pages/Interview/InterviewReportPage.jsx';
import SkillWeaknessPage from './pages/AICoach/SkillWeaknessPage.jsx';
import StarBuilderPage from './pages/AICoach/StarBuilderPage.jsx';
import CompanyPrepPage from './pages/AICoach/CompanyPrepPage.jsx';
import StudyPlannerPage from './pages/StudyPlanner/StudyPlannerPage.jsx';
import JobTrackerPage from './pages/JobTracker/JobTrackerPage.jsx';
import DailyChallengePage from './pages/AICoach/DailyChallengePage.jsx';
import ReflectionsPage from './pages/AICoach/ReflectionsPage.jsx';
import AnalyticsPage from './pages/Analytics/AnalyticsPage.jsx';
import SettingsPage from './pages/Settings/SettingsPage.jsx';
import AdminConsolePage from './pages/Admin/AdminConsolePage.jsx';

/**
 * Strict route guard: unauthenticated visitors attempting to open protected
 * workspace routes are ALWAYS redirected to /login (never silently put into Demo Mode).
 */
function ProtectedRoute({ children, requireAdmin = false }) {
  const { isAuthenticated, user, initializing } = useAuth();
  if (initializing) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-sm text-slate-600 dark:text-slate-300">
        Loading workspace...
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (!user?.is_demo && user?.email_verified === false) {
    return <Navigate to="/verify-email" state={{ email: user.email }} replace />;
  }
  if (requireAdmin && user?.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function LandingOrExplicitDemo() {
  const { isAuthenticated, initializing } = useAuth();
  const params = new URLSearchParams(window.location.search);
  const explicitDemo = params.get('demo') === '1' || params.get('autostart') === '1';

  if (explicitDemo && initializing) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-sm text-slate-600 dark:text-slate-300">
        Launching Demo Workspace...
      </div>
    );
  }
  if (explicitDemo && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return <LandingPage />;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <BrowserRouter>
          <ToastProvider>
            <AuthProvider>
              <Routes>
                <Route path="/" element={<LandingOrExplicitDemo />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route
                  path="/onboarding"
                  element={
                    <ProtectedRoute>
                      <OnboardingPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  element={
                    <ProtectedRoute>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/resume" element={<ResumeAnalyzerPage />} />
                  <Route path="/interview" element={<MockInterviewPage />} />
                  <Route path="/interview/:id/report" element={<InterviewReportPage />} />
                  <Route path="/skills" element={<SkillWeaknessPage />} />
                  <Route path="/star-builder" element={<StarBuilderPage />} />
                  <Route path="/companies" element={<CompanyPrepPage />} />
                  <Route path="/study-planner" element={<StudyPlannerPage />} />
                  <Route path="/applications" element={<JobTrackerPage />} />
                  <Route path="/daily-challenge" element={<DailyChallengePage />} />
                  <Route path="/reflections" element={<ReflectionsPage />} />
                  <Route path="/analytics" element={<AnalyticsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute requireAdmin>
                        <AdminConsolePage />
                      </ProtectedRoute>
                    }
                  />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </AuthProvider>
          </ToastProvider>
        </BrowserRouter>
      </ThemeProvider>
    </MotionConfig>
  );
}
