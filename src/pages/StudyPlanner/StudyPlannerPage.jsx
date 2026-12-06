import React, { useEffect, useState } from 'react';
import { CalendarCheck, Plus, RefreshCw, Trash2, CheckSquare, Square, Pencil } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Button,
  Surface,
  PageHeader,
  LoadingSkeleton,
  EmptyState,
  Modal,
  ConfirmDialog,
  ScoreBar,
} from '../../components/ui/UiKit.jsx';

export default function StudyPlannerPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [plans, setPlans] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  // Plan generator inputs
  const [targetRole, setTargetRole] = useState(user?.target_job_role || 'Full Stack Developer');
  const [dailyMinutes, setDailyMinutes] = useState(user?.daily_prep_minutes || 45);
  const [interviewDate, setInterviewDate] = useState('');

  // Task add/edit modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    topic: '',
    estimated_minutes: 30,
    scheduled_date: new Date().toISOString().slice(0, 10),
  });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/study-plans');
      setPlans(res.plans || []);
      setTasks(res.tasks || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleGeneratePlan = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await apiRequest('/api/study-plans', {
        method: 'POST',
        body: {
          target_role: targetRole.trim() || 'Full Stack Developer',
          daily_minutes: Number(dailyMinutes) || 45,
          interview_date: interviewDate,
        },
      });
      setPlans((prev) => [res.plan, ...prev]);
      await loadData();
      toast.success(`Generated "${res.plan.title}" targeting your weak areas.`);
    } catch (err) {
      toast.error(err.message || 'Could not generate study plan.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleTask = async (task) => {
    try {
      const res = await apiRequest(`/api/study-tasks/${task.id}`, {
        method: 'PUT',
        body: { completed: !task.completed },
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? res.task : t)));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openNewTask = () => {
    setEditingTask(null);
    setTaskForm({
      title: '',
      description: '',
      topic: 'React Hooks',
      estimated_minutes: 30,
      scheduled_date: new Date().toISOString().slice(0, 10),
    });
    setTaskModalOpen(true);
  };

  const openEditTask = (task) => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description || '',
      topic: task.topic || 'General',
      estimated_minutes: task.estimated_minutes || 30,
      scheduled_date: task.scheduled_date || new Date().toISOString().slice(0, 10),
    });
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (taskForm.title.trim().length < 2) {
      toast.error('Task title is required.');
      return;
    }
    try {
      if (editingTask) {
        const res = await apiRequest(`/api/study-tasks/${editingTask.id}`, {
          method: 'PUT',
          body: { ...taskForm, estimated_minutes: Number(taskForm.estimated_minutes) || 30 },
        });
        setTasks((prev) => prev.map((t) => (t.id === editingTask.id ? res.task : t)));
        toast.success('Study task updated.');
      } else {
        const res = await apiRequest('/api/study-tasks', {
          method: 'POST',
          body: { ...taskForm, estimated_minutes: Number(taskForm.estimated_minutes) || 30 },
        });
        setTasks((prev) => [res.task, ...prev]);
        toast.success('Custom study task added.');
      }
      setTaskModalOpen(false);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteTask = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/study-tasks/${deleteTarget.id}`, { method: 'DELETE' });
      setTasks((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      toast.success('Task deleted.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleteTarget(null);
    }
  };

  const completedCount = tasks.filter((t) => t.completed).length;
  const completionPct = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;
  const latestPlan = plans[0] || null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personalized AI Study Planner"
        subtitle="Convert your target role, weak topics, and daily available minutes into an executable daily checklist."
        actions={
          <Button variant="secondary" onClick={openNewTask}>
            <Plus className="w-4 h-4" />
            Add Custom Task
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Plan Generator Controls */}
        <Surface className="lg:col-span-4 p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Generate or Regenerate Plan</h2>
            <p className="text-xs text-slate-500 mt-1">
              Automatically prioritizes topics flagged as Needs Attention from your interview history.
            </p>
          </div>

          <form onSubmit={handleGeneratePlan} className="space-y-4">
            <div>
              <label htmlFor="sp-role" className="block text-xs font-semibold text-slate-700 mb-1">Target Role</label>
              <input
                id="sp-role"
                type="text"
                required
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="sp-mins" className="block text-xs font-semibold text-slate-700 mb-1">
                Daily Available Time (minutes)
              </label>
              <input
                id="sp-mins"
                type="number"
                min={15}
                max={300}
                value={dailyMinutes}
                onChange={(e) => setDailyMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="sp-date" className="block text-xs font-semibold text-slate-700 mb-1">
                Target Interview Date (optional)
              </label>
              <input
                id="sp-date"
                type="date"
                value={interviewDate}
                onChange={(e) => setInterviewDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <Button type="submit" disabled={generating} className="w-full">
              <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
              {generating ? 'Generating 7-Day Plan...' : 'Generate AI Study Plan'}
            </Button>
          </form>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <ScoreBar
              label="Weekly Completion"
              score={completionPct}
              meta={`${completedCount}/${tasks.length} done`}
            />
            {latestPlan && (
              <div className="text-xs text-slate-500">
                Active Plan: <strong className="text-slate-800">{latestPlan.title}</strong>
                {latestPlan.focus_topics?.length > 0 && (
                  <div className="mt-1">Focus: {latestPlan.focus_topics.join(' · ')}</div>
                )}
              </div>
            )}
          </div>
        </Surface>

        {/* Task List */}
        <Surface className="lg:col-span-8 p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Scheduled Preparation Tasks</h2>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {tasks.filter((t) => !t.completed).length} remaining
            </span>
          </div>

          {loading ? (
            <div className="mt-4"><LoadingSkeleton rows={5} /></div>
          ) : tasks.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={CalendarCheck}
                title="No study tasks scheduled"
                description="Generate a personalized AI study plan on the left or add a custom revision task."
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 mt-1">
              {tasks.map((task) => (
                <div key={task.id} className="py-4 flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleTask(task)}
                    aria-label={task.completed ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
                    className={`mt-0.5 shrink-0 cursor-pointer ${
                      task.completed ? 'text-emerald-600' : 'text-slate-400 hover:text-indigo-600'
                    }`}
                  >
                    {task.completed ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-sm font-semibold ${
                        task.completed ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {task.title}
                    </div>
                    {task.description && (
                      <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{task.description}</p>
                    )}
                    <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                      {task.topic} · {task.estimated_minutes} min · Scheduled {task.scheduled_date}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditTask(task)}
                      aria-label={`Edit "${task.title}"`}
                      className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(task)}
                      aria-label={`Delete "${task.title}"`}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>
      </div>

      <Modal
        open={taskModalOpen}
        title={editingTask ? 'Edit Study Task' : 'Add Study Task'}
        onClose={() => setTaskModalOpen(false)}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label htmlFor="task-title" className="block text-xs font-semibold text-slate-700 mb-1">Task Title</label>
            <input
              id="task-title"
              type="text"
              required
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="task-desc" className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              id="task-desc"
              rows={3}
              value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="task-topic" className="block text-xs font-semibold text-slate-700 mb-1">Topic</label>
              <input
                id="task-topic"
                type="text"
                required
                value={taskForm.topic}
                onChange={(e) => setTaskForm({ ...taskForm, topic: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="task-mins" className="block text-xs font-semibold text-slate-700 mb-1">Minutes</label>
              <input
                id="task-mins"
                type="number"
                min={5}
                max={240}
                value={taskForm.estimated_minutes}
                onChange={(e) => setTaskForm({ ...taskForm, estimated_minutes: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="task-date" className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                id="task-date"
                type="date"
                required
                value={taskForm.scheduled_date}
                onChange={(e) => setTaskForm({ ...taskForm, scheduled_date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setTaskModalOpen(false)}>Cancel</Button>
            <Button type="submit">{editingTask ? 'Save Changes' : 'Add Task'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Study Task?"
        message={`Remove "${deleteTarget?.title}" from your study planner?`}
        confirmLabel="Delete Task"
        onConfirm={handleDeleteTask}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
