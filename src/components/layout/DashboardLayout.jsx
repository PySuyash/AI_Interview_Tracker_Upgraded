import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Mic,
  TrendingUp,
  Star,
  Building2,
  CalendarCheck,
  Briefcase,
  Flame,
  BookOpen,
  BarChart3,
  Settings,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Bell,
  LogOut,
  ChevronDown,
  User as UserIcon,
  Sun,
  Moon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { apiRequest } from '../../services/api.js';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/interview', label: 'Mock Interview', icon: Mic },
      { to: '/resume', label: 'Resume Analyzer', icon: FileText },
      { to: '/skills', label: 'Skill Map & Weakness', icon: TrendingUp },
    ],
  },
  {
    label: 'AI Coaching',
    items: [
      { to: '/star-builder', label: 'STAR Builder', icon: Star },
      { to: '/companies', label: 'Company Prep', icon: Building2 },
      { to: '/study-planner', label: 'Study Planner', icon: CalendarCheck },
      { to: '/daily-challenge', label: 'Daily Challenge', icon: Flame },
    ],
  },
  {
    label: 'Career & Insights',
    items: [
      { to: '/applications', label: 'Job Tracker', icon: Briefcase },
      { to: '/reflections', label: 'Post-Interview Log', icon: BookOpen },
      { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard',
  '/interview': 'AI Mock Interview',
  '/resume': 'Resume Analyzer',
  '/skills': 'Interactive Skill Map & Weakness',
  '/star-builder': 'STAR Answer Builder',
  '/companies': 'Company-Specific Prep',
  '/study-planner': 'AI Study Planner',
  '/daily-challenge': 'Daily Interview Challenge',
  '/applications': 'Job Application Tracker',
  '/reflections': 'Post-Interview Reflection',
  '/analytics': 'Analytics & Readiness',
  '/settings': 'Profile & Settings',
  '/admin': 'Admin Console',
};

export default function DashboardLayout() {
  const { user, isDemoUser, serverStatus, logout, exitDemoMode, switchMode } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const location = useLocation();
  const navigate = useNavigate();

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    apiRequest('/api/notifications')
      .then((res) => {
        if (active) setNotifications(res.notifications || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const handleMarkNotificationsRead = async () => {
    try {
      await apiRequest('/api/notifications/mark-read', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // ignore
    }
  };

  const handleSignOut = () => {
    navigate('/');
    setTimeout(() => logout(), 0);
  };

  const handleExitDemo = () => {
    navigate('/');
    setTimeout(() => exitDemoMode(), 0);
  };

  const basePath = '/' + (location.pathname.split('/')[1] || 'dashboard');
  const currentBreadcrumb = ROUTE_TITLES[basePath] || 'Workspace';

  const initials = (user?.full_name || user?.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const renderNavContent = (isDrawer = false) => (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200 select-none">
      <div className={`flex items-center justify-between h-16 px-4 border-b border-slate-800 ${collapsed && !isDrawer ? 'justify-center px-2' : ''}`}>
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-md cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
            AI
          </span>
          {(!collapsed || isDrawer) && (
            <span className="font-display font-bold text-sm text-white tracking-normal whitespace-nowrap">
              AI Interview Tracker
            </span>
          )}
        </button>
        {isDrawer ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation drawer"
            className="p-1.5 text-slate-400 hover:text-white rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="p-1.5 text-slate-400 hover:text-white rounded-md cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )
        )}
      </div>

      {collapsed && !isDrawer && (
        <div className="flex justify-center py-2 border-b border-slate-800">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="p-1.5 text-slate-400 hover:text-white rounded-md cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      <nav aria-label="Primary sidebar navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {(!collapsed || isDrawer) && (
              <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-400">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={collapsed && !isDrawer ? item.label : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors duration-150 ${
                        collapsed && !isDrawer ? 'justify-center' : ''
                      } ${
                        isActive
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {(!collapsed || isDrawer) && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}

        {user?.role === 'admin' && (
          <div>
            {(!collapsed || isDrawer) && (
              <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-400">Administration</div>
            )}
            <NavLink
              to="/admin"
              title={collapsed && !isDrawer ? 'Admin Console' : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors duration-150 ${
                  collapsed && !isDrawer ? 'justify-center' : ''
                } ${isActive ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`
              }
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              {(!collapsed || isDrawer) && <span className="truncate">Admin Console</span>}
            </NavLink>
          </div>
        )}
      </nav>

      {(!collapsed || isDrawer) && (
        <div className="p-3 border-t border-slate-800 text-xs text-slate-400">
          <div className="font-medium text-slate-200 truncate">{user?.target_job_role || 'Full Stack Developer'}</div>
          <div className="mt-0.5 text-slate-400 truncate">
            {isDemoUser
              ? 'Demo Sample Profile · Mock Data'
              : serverStatus.supabaseConfigured
                ? 'Live Account · Connected'
                : 'Personal Account · Local Data'}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 border-r border-slate-800 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-xl">{renderNavContent(true)}</div>
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-slate-900/50"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">Workspace</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">{currentBreadcrumb}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Mode Switcher */}
            <div className="hidden sm:flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  if (!isDemoUser) return;
                  navigate('/login');
                  setTimeout(() => switchMode('live'), 0);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  !isDemoUser ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Live Mode
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isDemoUser) return;
                  switchMode('demo');
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  isDemoUser ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Demo Mode
              </button>
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-mono tabular-nums flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
                    <span className="text-sm font-semibold text-slate-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkNotificationsRead}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-slate-500 text-center">No notifications yet.</div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className={`px-4 py-3 text-xs ${n.is_read ? 'bg-white' : 'bg-indigo-50/40'}`}>
                          <div className="font-semibold text-slate-900">{n.title}</div>
                          <p className="mt-0.5 text-slate-600 leading-relaxed">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                aria-label="Account menu"
                className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center justify-center">
                  {initials}
                </span>
                <span className="hidden md:block text-sm font-medium text-slate-800 max-w-[130px] truncate">
                  {user?.full_name || 'Candidate'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-xl shadow-lg z-40 py-1.5">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <div className="text-sm font-semibold text-slate-900 truncate">{user?.full_name}</div>
                    <div className="text-xs text-slate-500 truncate">{user?.email}</div>
                    <div className="mt-1 text-[11px] font-medium text-indigo-700">
                      {isDemoUser ? 'Demo Sample Data' : 'Personal Account'} · {user?.role === 'admin' ? 'Admin' : 'Candidate'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left cursor-pointer"
                  >
                    <UserIcon className="w-4 h-4 text-slate-500" />
                    Profile & Settings
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-700 hover:bg-red-50 text-left cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {isDemoUser ? (
          <div
            role="status"
            className="bg-indigo-50/70 border-b border-indigo-100 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-900"
          >
            <span>
              <strong>DEMO MODE — Sample data, not your personal information.</strong>
            </span>
            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="font-semibold text-indigo-700 hover:text-indigo-900 underline underline-offset-2 whitespace-nowrap cursor-pointer"
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={handleExitDemo}
                className="font-semibold text-slate-700 hover:text-slate-900 underline underline-offset-2 whitespace-nowrap cursor-pointer"
              >
                Exit Demo
              </button>
            </div>
          </div>
        ) : !serverStatus.geminiConfigured ? (
          <div className="bg-amber-50/90 border-b border-amber-200 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <span>
              <strong>Gemini AI Not Configured</strong> — Add <code className="font-mono">GEMINI_API_KEY</code> in <code className="font-mono">server/.env</code> to enable live AI interviews and evaluations.
            </span>
            <button
              type="button"
              onClick={() => switchMode('demo')}
              className="font-semibold text-amber-900 hover:underline underline-offset-2 whitespace-nowrap cursor-pointer"
            >
              Try Demo Mode
            </button>
          </div>
        ) : null}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <motion.div
            key={`${user?.id || 'anon'}-${location.pathname}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
