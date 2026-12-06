import React, { useEffect, useState } from 'react';
import { Briefcase, Plus, Search, Pencil, Trash2, ExternalLink, Calendar } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Button,
  Surface,
  PageHeader,
  LoadingSkeleton,
  EmptyState,
  Modal,
  ConfirmDialog,
  StatusText,
} from '../../components/ui/UiKit.jsx';

const STATUSES = ['Wishlist', 'Applied', 'Assessment', 'Interview', 'Selected', 'Rejected'];

const EMPTY_FORM = {
  company_name: '',
  job_role: '',
  job_description: '',
  job_link: '',
  applied_date: new Date().toISOString().slice(0, 10),
  interview_date: '',
  follow_up_date: '',
  status: 'Applied',
  recruiter_notes: '',
};

export default function JobTrackerPage() {
  const toast = useToast();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('kanban');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    apiRequest('/api/applications')
      .then((res) => setApplications(res.applications || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  const filtered = applications.filter((app) => {
    const matchesSearch =
      !search.trim() ||
      app.company_name.toLowerCase().includes(search.toLowerCase()) ||
      app.job_role.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'All' || app.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const openAdd = () => {
    setEditingApp(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (app) => {
    setEditingApp(app);
    setForm({
      company_name: app.company_name || '',
      job_role: app.job_role || '',
      job_description: app.job_description || '',
      job_link: app.job_link || '',
      applied_date: app.applied_date || '',
      interview_date: app.interview_date || '',
      follow_up_date: app.follow_up_date || '',
      status: app.status || 'Applied',
      recruiter_notes: app.recruiter_notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.company_name.trim() || !form.job_role.trim()) {
      toast.error('Company name and job role are required.');
      return;
    }
    setSaving(true);
    try {
      if (editingApp) {
        const res = await apiRequest(`/api/applications/${editingApp.id}`, {
          method: 'PUT',
          body: form,
        });
        setApplications((prev) => prev.map((a) => (a.id === editingApp.id ? res.application : a)));
        toast.success('Application updated.');
      } else {
        const res = await apiRequest('/api/applications', {
          method: 'POST',
          body: form,
        });
        setApplications((prev) => [res.application, ...prev]);
        toast.success(`Added ${res.application.company_name} to Job Tracker.`);
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err.message || 'Could not save application.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (app, nextStatus) => {
    try {
      const res = await apiRequest(`/api/applications/${app.id}`, {
        method: 'PUT',
        body: { status: nextStatus },
      });
      setApplications((prev) => prev.map((a) => (a.id === app.id ? res.application : a)));
      toast.success(`${app.company_name} moved to ${nextStatus}.`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/applications/${deleteTarget.id}`, { method: 'DELETE' });
      setApplications((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      toast.success('Application removed.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleteTarget(null);
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const upcomingCount = applications.filter((a) => a.interview_date && a.interview_date >= today && a.status !== 'Rejected').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Job Application Tracker"
        subtitle="Manage your hiring pipeline across Kanban and List views with interview dates, recruiter notes, and follow-up tracking."
        actions={
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" />
            Add Application
          </Button>
        }
      />

      {/* Pipeline Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Surface className="p-4">
          <div className="text-xs text-slate-500">Total Tracked</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900">{applications.length}</div>
        </Surface>
        <Surface className="p-4">
          <div className="text-xs text-slate-500">Active Interviews</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-indigo-700">
            {applications.filter((a) => a.status === 'Interview' || a.status === 'Assessment').length}
          </div>
        </Surface>
        <Surface className="p-4">
          <div className="text-xs text-slate-500">Upcoming Dates</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-blue-700">{upcomingCount}</div>
        </Surface>
        <Surface className="p-4">
          <div className="text-xs text-slate-500">Offers / Selected</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-700">
            {applications.filter((a) => a.status === 'Selected').length}
          </div>
        </Surface>
      </div>

      {/* Search, Filter & View Mode Bar */}
      <Surface className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search applications"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company or role..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="All">All Statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="flex items-center p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              viewMode === 'kanban' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Kanban Board
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              viewMode === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            List View
          </button>
        </div>
      </Surface>

      {loading ? (
        <Surface className="p-6"><LoadingSkeleton rows={5} /></Surface>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No matching job applications"
          description="Add a role you are targeting or adjust your search filters."
          action={<Button onClick={openAdd}>Add Application</Button>}
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {STATUSES.map((status) => {
            const items = filtered.filter((a) => a.status === status);
            return (
              <Surface key={status} className="p-4 flex flex-col">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <span className="text-sm font-semibold text-slate-900">{status}</span>
                  <span className="font-mono tabular-nums text-xs text-slate-500">{items.length}</span>
                </div>
                <div className="mt-3 space-y-3 flex-1">
                  {items.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">No applications in {status}</div>
                  ) : (
                    items.map((app) => (
                      <div key={app.id} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">{app.company_name}</div>
                            <div className="text-xs text-slate-600 truncate">{app.job_role}</div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEdit(app)}
                              aria-label={`Edit ${app.company_name}`}
                              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(app)}
                              aria-label={`Delete ${app.company_name}`}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {app.interview_date && (
                          <div className="flex items-center gap-1.5 text-xs font-medium text-indigo-700">
                            <Calendar className="w-3.5 h-3.5" />
                            <span>Interview: {app.interview_date}</span>
                          </div>
                        )}
                        {app.recruiter_notes && (
                          <p className="text-xs text-slate-600 line-clamp-2">{app.recruiter_notes}</p>
                        )}

                        <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
                          <select
                            aria-label={`Move ${app.company_name} status`}
                            value={app.status}
                            onChange={(e) => handleQuickStatusChange(app, e.target.value)}
                            className="text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-700"
                          >
                            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                          {app.job_link && (
                            <a
                              href={app.job_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                            >
                              Posting
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Surface>
            );
          })}
        </div>
      ) : (
        <Surface className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50">
                <th className="py-3 px-4">Company & Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Applied</th>
                <th className="py-3 px-4">Interview Date</th>
                <th className="py-3 px-4">Follow-Up</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">{app.company_name}</div>
                    <div className="text-xs text-slate-500">{app.job_role}</div>
                  </td>
                  <td className="py-3 px-4"><StatusText status={app.status} /></td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">{app.applied_date || '—'}</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-800">{app.interview_date || '—'}</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">{app.follow_up_date || '—'}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(app)}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(app)}
                        className="text-xs font-medium text-red-600 hover:text-red-800 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Surface>
      )}

      <Modal
        open={modalOpen}
        title={editingApp ? `Edit Application · ${editingApp.company_name}` : 'Add Job Application'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="app-company" className="block text-xs font-semibold text-slate-700 mb-1">Company Name</label>
              <input
                id="app-company"
                type="text"
                required
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="app-role" className="block text-xs font-semibold text-slate-700 mb-1">Job Role</label>
              <input
                id="app-role"
                type="text"
                required
                value={form.job_role}
                onChange={(e) => setForm({ ...form, job_role: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="app-status" className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                id="app-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="app-link" className="block text-xs font-semibold text-slate-700 mb-1">Application Link (https://)</label>
              <input
                id="app-link"
                type="url"
                value={form.job_link}
                onChange={(e) => setForm({ ...form, job_link: e.target.value })}
                placeholder="https://careers.company.com/..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="app-applied" className="block text-xs font-semibold text-slate-700 mb-1">Applied Date</label>
              <input
                id="app-applied"
                type="date"
                value={form.applied_date}
                onChange={(e) => setForm({ ...form, applied_date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="app-intdate" className="block text-xs font-semibold text-slate-700 mb-1">Interview Date</label>
              <input
                id="app-intdate"
                type="date"
                value={form.interview_date}
                onChange={(e) => setForm({ ...form, interview_date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="app-followup" className="block text-xs font-semibold text-slate-700 mb-1">Follow-Up Date</label>
              <input
                id="app-followup"
                type="date"
                value={form.follow_up_date}
                onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="app-notes" className="block text-xs font-semibold text-slate-700 mb-1">Recruiter & Prep Notes</label>
            <textarea
              id="app-notes"
              rows={3}
              value={form.recruiter_notes}
              onChange={(e) => setForm({ ...form, recruiter_notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Application'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Job Application?"
        message={`Delete your application record for ${deleteTarget?.company_name} (${deleteTarget?.job_role})?`}
        confirmLabel="Delete Application"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
