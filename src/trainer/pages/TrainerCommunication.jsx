import React, { useEffect, useMemo, useState } from 'react';
import {
  MessageSquare,
  Plus,
  Search,
  Send,
  UserCheck,
  Bell,
} from 'lucide-react';
import StatusPill from '../components/StatusPill';
import {
  ERP_SYNC_EVENT,
  loadErpSyncState,
  normalizeTrainerIdentity,
  publishSyncedAnnouncement,
  submitSyncedStudentQuery,
} from '../../utils/erpSyncStore';

const INITIAL_NOTICES = [
  {
    id: 'CM-7001',
    subject: 'Weekend Code Review Clinic',
    audience: 'Full Stack Batch FS-24',
    channel: 'Portal',
    status: 'Active',
    updated: 'Updated today',
  },
  {
    id: 'CM-7002',
    subject: 'Internship Diary Submission Deadline',
    audience: 'Final Year Interns',
    channel: 'Email & Portal',
    status: 'Active',
    updated: 'Updated yesterday',
  },
  {
    id: 'CM-7003',
    subject: 'Mock Interview Slots',
    audience: 'Data Analytics Batch DA-12',
    channel: 'Portal',
    status: 'Pending',
    updated: 'Updated 2 days ago',
  },
];

const QUERY_STATUS_STYLE = {
  Open: 'bg-amber-100 text-amber-800',
  Answered: 'bg-emerald-100 text-emerald-700',
  Closed: 'bg-slate-200 text-slate-600',
};

export default function TrainerCommunication({ loggedInUser }) {
  const [tab, setTab] = useState('queries');
  const [syncState, setSyncState] = useState(() => loadErpSyncState());
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [composerOpen, setComposerOpen] = useState(false);
  const [form, setForm] = useState({
    category: 'Profile Update',
    subject: '',
    message: '',
  });
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState('');

  // Local batch notices state
  const [notices, setNotices] = useState(INITIAL_NOTICES);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [noticeForm, setNoticeForm] = useState({
    subject: '',
    audience: 'Full Stack Batch FS-24',
    channel: 'Portal',
  });

  useEffect(() => {
    const refresh = () => setSyncState(loadErpSyncState());
    window.addEventListener(ERP_SYNC_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const trainerProfile = useMemo(() => {
    const baseName = loggedInUser?.name || 'Prof. Siddharth Gokhale';
    const baseEmail = (loggedInUser?.email || 'siddharth.trainer@apexacademy.edu').toLowerCase();
    const list = syncState.trainerProfiles || [];
    const match = list.find(
      (t) =>
        (t.email && t.email.toLowerCase() === baseEmail) ||
        normalizeTrainerIdentity(t.name) === normalizeTrainerIdentity(baseName),
    );
    return {
      name: match?.name || baseName,
      email: match?.email || baseEmail,
      phone: match?.phone || '+91 98230 55441',
      specialization: match?.specialization || 'Java & Backend',
      branch: match?.branch || loggedInUser?.branch || 'Pune',
    };
  }, [syncState.trainerProfiles, loggedInUser]);

  const trainerQueries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (syncState.studentQueries || [])
      .filter((item) => item.requesterRole === 'Trainer / Mentor')
      .filter((item) => {
        if (statusFilter !== 'All' && item.status !== statusFilter) return false;
        if (!q) return true;
        return (
          (item.subject || '').toLowerCase().includes(q) ||
          (item.message || '').toLowerCase().includes(q) ||
          (item.category || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.submittedOn || '').localeCompare(a.submittedOn || ''));
  }, [syncState.studentQueries, statusFilter, search]);

  const handleSubmitQuery = (e) => {
    e.preventDefault();
    if (!form.subject.trim() || form.message.trim().length < 5) {
      setFormError('Please enter a subject and clear details for Super Admin.');
      return;
    }
    submitSyncedStudentQuery({
      requesterRole: 'Trainer / Mentor',
      requesterEmail: trainerProfile.email,
      studentId: trainerProfile.email,
      studentName: trainerProfile.name,
      branch: trainerProfile.branch,
      category: form.category,
      subject: form.subject.trim(),
      message: form.message.trim(),
    });
    setSyncState(loadErpSyncState());
    setForm({ category: 'Profile Update', subject: '', message: '' });
    setFormError('');
    setComposerOpen(false);
    setToast('Query sent to Super Admin. Replies will appear here.');
  };

  const handleAddNotice = (e) => {
    e.preventDefault();
    if (!noticeForm.subject.trim()) return;
    const subj = noticeForm.subject.trim();
    const aud = noticeForm.audience.trim() || 'All Batches';
    publishSyncedAnnouncement({
      title: subj,
      category: 'Batch Notice',
      audience: 'Students',
      branch: trainerProfile.branch || 'All Branches',
      postedBy: trainerProfile.name,
      message: `${aud} (${noticeForm.channel}): ${subj}`,
    });
    setNotices((prev) => [
      {
        id: `CM-${7001 + prev.length}`,
        subject: subj,
        audience: aud,
        channel: noticeForm.channel,
        status: 'Active',
        updated: 'Synced to Students just now',
      },
      ...prev,
    ]);
    setNoticeForm({
      subject: '',
      audience: 'Full Stack Batch FS-24',
      channel: 'Portal',
    });
    setNoticeOpen(false);
    setToast('Batch notice synced to Students.');
  };

  const openCount = trainerQueries.filter((q) => q.status === 'Open').length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A]">
            Messages &amp; Admin Queries
          </h1>
          <p className="text-sm text-slate-500">
            Ask Super Admin for profile or course updates, and share batch notices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'queries' ? (
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setComposerOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              <Plus size={15} />
              {composerOpen ? 'Close Query Form' : 'Add Query'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setNoticeOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              <Plus size={15} />
              New Notice
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Synced Trainer Profile Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#142B4A] font-bold text-white">
            <UserCheck size={18} />
          </div>
          <div>
            <p className="font-bold text-[#142B4A] text-sm">{trainerProfile.name}</p>
            <p className="text-slate-500">
              {trainerProfile.email} · {trainerProfile.phone} · {trainerProfile.specialization} · {trainerProfile.branch} Branch
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[#F3F6FB] px-3 py-1 text-[11px] font-semibold text-[#3478C8]">
          Synced with Admin Profile
        </span>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('queries')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'queries'
              ? 'bg-[#142B4A] text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:text-[#142B4A]'
          }`}
        >
          <MessageSquare size={15} />
          Queries to Admin ({openCount} open)
        </button>
        <button
          type="button"
          onClick={() => setTab('notices')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'notices'
              ? 'bg-[#142B4A] text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:text-[#142B4A]'
          }`}
        >
          <Bell size={15} />
          Batch Notices ({notices.length})
        </button>
      </div>

      {tab === 'queries' && (
        <div className="space-y-4">
          {/* Filter + Search */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
            <div className="flex flex-wrap gap-1.5">
              {['All', 'Open', 'Answered', 'Closed'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    statusFilter === st
                      ? 'bg-[#142B4A] text-white'
                      : 'bg-[#F3F6FB] text-slate-600 hover:text-[#142B4A]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <div className="relative w-60 max-w-full">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search your queries..."
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB]/70 py-2 pl-9 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8] focus:bg-white"
              />
            </div>
          </div>

          {/* Inline Add Query Form */}
          {composerOpen && (
            <form
              onSubmit={handleSubmitQuery}
              className="rounded-2xl border border-[#8EC5F5] bg-white p-5 space-y-3 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#142B4A]">
                  Ask Super Admin
                </h3>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-[#142B4A]"
                >
                  Cancel
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Topic
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, category: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#142B4A]"
                  >
                    <option value="Profile Update">Profile Update</option>
                    <option value="Course Assignment">Course Assignment</option>
                    <option value="Batch Schedule">Batch Schedule</option>
                    <option value="Technical Support">Technical Support</option>
                    <option value="Administrative">Administrative</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Subject *
                  </label>
                  <input
                    type="text"
                    value={form.subject}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, subject: e.target.value }))
                    }
                    placeholder="e.g., Update my specialization or phone number"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#142B4A]"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                  Your question *
                </label>
                <textarea
                  rows={3}
                  value={form.message}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, message: e.target.value }))
                  }
                  placeholder="Write your query clearly for Super Admin..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#142B4A]"
                  required
                />
              </div>
              {formError && (
                <p className="text-xs font-semibold text-rose-600">{formError}</p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
                >
                  <Send size={14} />
                  Send Query
                </button>
              </div>
            </form>
          )}

          {/* Clean Query Cards */}
          {trainerQueries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <MessageSquare size={28} className="mx-auto text-[#3478C8]" />
              <p className="mt-2 text-sm font-semibold text-[#142B4A]">
                No queries submitted yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Need Super Admin to update your profile or course assignment? Click Add Query above.
              </p>
              {!composerOpen && (
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
                >
                  <Plus size={14} />
                  Add Query
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {trainerQueries.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#142B4A]">
                        {q.subject}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {q.category} · {q.submittedOn}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        QUERY_STATUS_STYLE[q.status] || 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {q.status}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{q.message}</p>
                  {q.response ? (
                    <div className="rounded-xl bg-[#F3F6FB] p-3 text-xs">
                      <p className="font-semibold text-[#3478C8]">
                        {q.respondedBy || 'Super Admin'}
                      </p>
                      <p className="mt-0.5 text-[#142B4A]">{q.response}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Waiting for reply from Super Admin.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'notices' && (
        <div className="space-y-4">
          {noticeOpen && (
            <form
              onSubmit={handleAddNotice}
              className="rounded-2xl border border-slate-200 bg-white p-4 grid gap-3 sm:grid-cols-3"
            >
              <input
                type="text"
                value={noticeForm.subject}
                onChange={(e) =>
                  setNoticeForm((f) => ({ ...f, subject: e.target.value }))
                }
                placeholder="Notice subject..."
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                required
              />
              <input
                type="text"
                value={noticeForm.audience}
                onChange={(e) =>
                  setNoticeForm((f) => ({ ...f, audience: e.target.value }))
                }
                placeholder="Audience batch..."
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white"
                >
                  Post Notice
                </button>
                <button
                  type="button"
                  onClick={() => setNoticeOpen(false)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Audience</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {notices.map((n) => (
                  <tr key={n.id} className="border-b border-slate-100">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#142B4A]">{n.subject}</p>
                      <p className="text-xs text-slate-400">{n.updated}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {n.audience}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {n.channel}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill status={n.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
