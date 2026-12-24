import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Megaphone, MessageSquare, Send, ShieldCheck, UserCog, XCircle } from 'lucide-react';
import {
  decideCARequest,
  ERP_SYNC_EVENT,
  loadErpSyncState,
  publishSyncedAnnouncement,
  respondToSyncedStudentQuery,
} from '../../../utils/erpSyncStore';

const inputClass =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]';

const STATUS_PILL = {
  Open: 'bg-amber-100 text-amber-700',
  Pending: 'bg-amber-100 text-amber-700',
  Answered: 'bg-emerald-100 text-emerald-700',
  Approved: 'bg-emerald-100 text-emerald-700',
  Closed: 'bg-slate-200 text-slate-600',
  Rejected: 'bg-rose-100 text-rose-700',
};

export default function CommunicationPage({ branchName, onEditProfile }) {
  const [syncState, setSyncState] = useState(() => loadErpSyncState());
  const [tab, setTab] = useState('queries');
  const [toast, setToast] = useState('');

  // Announcement form
  const [annForm, setAnnForm] = useState({
    title: '',
    category: 'Academic',
    audience: 'Students',
    branch: branchName || 'All Branches',
    message: '',
  });

  // Query response drafts & WhatsApp-style inbox state
  const [replyDrafts, setReplyDrafts] = useState({});
  const [caRemarkDrafts, setCaRemarkDrafts] = useState({});
  const [selectedQueryId, setSelectedQueryId] = useState(null);
  const [querySearch, setQuerySearch] = useState('');
  const [queryStatusFilter, setQueryStatusFilter] = useState('All');

  useEffect(() => {
    const sync = () => setSyncState(loadErpSyncState());
    window.addEventListener(ERP_SYNC_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const matchesBranch = (b) =>
    !branchName ||
    branchName === 'All Branches' ||
    !b ||
    b === 'All Branches' ||
    b.toLowerCase() === branchName.toLowerCase();

  const queries = useMemo(
    () => syncState.studentQueries.filter((q) => matchesBranch(q.branch)),
    [syncState.studentQueries, branchName],
  );
  const announcements = useMemo(
    () => syncState.announcements.filter((a) => matchesBranch(a.branch)),
    [syncState.announcements, branchName],
  );
  const caRequests = useMemo(
    () => syncState.caRequests.filter((r) => matchesBranch(r.branch)),
    [syncState.caRequests, branchName],
  );

  const openQueryCount = queries.filter((q) => q.status === 'Open').length;
  const pendingCACount = caRequests.filter((r) => r.status === 'Pending').length;

  const handlePublishAnnouncement = (e) => {
    e.preventDefault();
    if (!annForm.title.trim() || !annForm.message.trim()) return;
    publishSyncedAnnouncement({
      ...annForm,
      postedBy: 'Super Admin',
    });
    setSyncState(loadErpSyncState());
    setAnnForm({
      title: '',
      category: 'Academic',
      audience: 'Students',
      branch: branchName || 'All Branches',
      message: '',
    });
    setToast('Announcement published and pushed to connected role notifications.');
  };

  const handleSendReply = (q, nextStatus = 'Answered') => {
    const text = (replyDrafts[q.id] ?? q.response ?? '').trim();
    if (!text) return;
    respondToSyncedStudentQuery(q.id, {
      response: text,
      status: nextStatus,
      respondedBy: 'Super Admin',
    });
    setReplyDrafts((prev) => ({ ...prev, [q.id]: '' }));
    setSyncState(loadErpSyncState());
    setToast(`Response sent to ${q.studentName || 'Student'}.`);
  };

  const visibleQueries = useMemo(() => {
    const searchLower = querySearch.trim().toLowerCase();
    return queries.filter((q) => {
      if (queryStatusFilter !== 'All' && q.status !== queryStatusFilter) return false;
      if (!searchLower) return true;
      return (
        (q.subject || '').toLowerCase().includes(searchLower) ||
        (q.studentName || '').toLowerCase().includes(searchLower) ||
        (q.message || '').toLowerCase().includes(searchLower)
      );
    });
  }, [queries, querySearch, queryStatusFilter]);

  const activeQuery =
    visibleQueries.find((q) => q.id === selectedQueryId) ||
    visibleQueries[0] ||
    null;

  const handleCADecision = (req, decision) => {
    decideCARequest(req.id, {
      status: decision,
      reviewRemark: caRemarkDrafts[req.id] || `${decision} by Admin`,
      reviewedBy: 'Super Admin',
    });
    setSyncState(loadErpSyncState());
    setToast(`CA request "${req.name}" marked ${decision} and Accountant notified.`);
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('queries')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'queries'
              ? 'bg-[#142B4A] text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Queries ({openQueryCount} open)
        </button>
        <button
          type="button"
          onClick={() => setTab('announcements')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'announcements'
              ? 'bg-[#142B4A] text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Megaphone className="h-3.5 w-3.5" />
          Announcements &amp; Broadcasts ({announcements.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('ca-requests')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'ca-requests'
              ? 'bg-[#142B4A] text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          CA Change / Add Requests ({pendingCACount} pending)
        </button>
      </div>

      {/* Tab 1: Student Queries (WhatsApp-style inbox) */}
      {tab === 'queries' && (
        <div className="grid overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:grid-cols-12" style={{ minHeight: '460px' }}>
          {/* Left thread list */}
          <div className="flex flex-col border-b border-[#E2E8F0] lg:col-span-5 lg:border-r lg:border-b-0">
            <div className="space-y-2.5 border-b border-[#E2E8F0] p-3.5">
              <input
                type="search"
                value={querySearch}
                onChange={(e) => setQuerySearch(e.target.value)}
                placeholder="Search user or subject..."
                className="w-full rounded-lg border border-[#E2E8F0] bg-[#F3F6FB] px-3 py-1.5 text-xs text-[#142B4A] outline-none focus:border-[#3478C8] focus:bg-white"
              />
              <div className="flex flex-wrap gap-1.5">
                {['All', 'Open', 'Answered', 'Closed'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setQueryStatusFilter(st)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                      queryStatusFilter === st
                        ? 'bg-[#142B4A] text-white'
                        : 'bg-[#F3F6FB] text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
              {visibleQueries.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No student messages match this filter.
                </div>
              ) : (
                visibleQueries.map((q) => {
                  const isSelected = activeQuery?.id === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setSelectedQueryId(q.id)}
                      className={`w-full px-4 py-3 text-left transition-colors ${
                        isSelected
                          ? 'border-l-4 border-[#3478C8] bg-[#F3F6FB]'
                          : 'border-l-4 border-transparent hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-[#142B4A]">
                          {q.studentName || 'User'}{' '}
                          <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600">
                            {q.requesterRole || 'Student'}
                          </span>
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            STATUS_PILL[q.status] || 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {q.status}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-[#142B4A]">
                        {q.subject}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="truncate pr-2">{q.category} · {q.branch || 'Pune'}</span>
                        <span className="shrink-0">{q.submittedOn}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right chat thread */}
          <div className="flex flex-col justify-between bg-[#F3F6FB] lg:col-span-7">
            {!activeQuery ? (
              <div className="m-auto p-8 text-center">
                <MessageSquare className="mx-auto mb-2 h-8 w-8 text-[#3478C8]" />
                <p className="text-sm font-semibold text-[#142B4A]">Select a student message</p>
                <p className="mt-1 text-xs text-slate-500">
                  Choose a thread from the left to read and reply right here.
                </p>
              </div>
            ) : (
              <>
                {/* Thread header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-5 py-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-[#142B4A]">{activeQuery.subject}</h4>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          STATUS_PILL[activeQuery.status] || 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {activeQuery.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {activeQuery.requesterRole || 'Student'} · {activeQuery.studentName || 'User'} ({activeQuery.studentId || 'STL-2026-0142'}) · {activeQuery.branch || 'Pune'} · {activeQuery.category}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {onEditProfile && (
                      <button
                        type="button"
                        onClick={() => onEditProfile(activeQuery)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#3478C8] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#142B4A]"
                      >
                        <UserCog className="h-3.5 w-3.5" />
                        Edit Profile
                      </button>
                    )}
                    {activeQuery.status !== 'Closed' && (
                      <button
                        type="button"
                        onClick={() => handleSendReply(activeQuery, 'Closed')}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Close thread
                      </button>
                    )}
                  </div>
                </div>

                {/* Chat bubbles */}
                <div className="flex-1 space-y-3 overflow-y-auto p-5">
                  <div className="flex flex-col items-start">
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm text-[#142B4A]">
                      {activeQuery.message}
                    </div>
                    <span className="mt-1 text-[11px] text-slate-400">
                      {activeQuery.studentName || 'Student'} · {activeQuery.submittedOn}
                    </span>
                  </div>

                  {activeQuery.response ? (
                    <div className="flex flex-col items-end">
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#3478C8] px-4 py-2.5 text-sm text-white">
                        {activeQuery.response}
                      </div>
                      <span className="mt-1 text-[11px] text-slate-400">
                        {activeQuery.respondedBy || 'Super Admin'}
                      </span>
                    </div>
                  ) : (
                    <div className="flex justify-center pt-2">
                      <span className="rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-xs text-slate-500">
                        No reply sent yet. Write your answer below.
                      </span>
                    </div>
                  )}
                </div>

                {/* Bottom compose bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendReply(activeQuery, 'Answered');
                  }}
                  className="flex items-center gap-2 border-t border-[#E2E8F0] bg-white px-4 py-3"
                >
                  <input
                    type="text"
                    value={replyDrafts[activeQuery.id] ?? ''}
                    onChange={(e) =>
                      setReplyDrafts({ ...replyDrafts, [activeQuery.id]: e.target.value })
                    }
                    placeholder="Type a reply to the student..."
                    className="flex-1 rounded-full border border-[#E2E8F0] bg-[#F3F6FB] px-4 py-2 text-xs text-[#142B4A] outline-none focus:border-[#3478C8] focus:bg-white"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Announcements */}
      {tab === 'announcements' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <form
            onSubmit={handlePublishAnnouncement}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-3 h-fit"
          >
            <h3 className="text-sm font-bold text-[#142B4A]">
              Publish Announcement &amp; Notification
            </h3>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Title *</label>
              <input
                className={inputClass}
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                placeholder="e.g. Placement Drive Orientation"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Audience</label>
                <select
                  className={inputClass}
                  value={annForm.audience}
                  onChange={(e) => setAnnForm({ ...annForm, audience: e.target.value })}
                >
                  <option value="Students">Students</option>
                  <option value="Trainers">Trainers</option>
                  <option value="All">All Roles</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Branch</label>
                <select
                  className={inputClass}
                  value={annForm.branch}
                  onChange={(e) => setAnnForm({ ...annForm, branch: e.target.value })}
                >
                  <option value="All Branches">All Branches</option>
                  <option value="Pune">Pune</option>
                  <option value="Nashik">Nashik</option>
                  <option value="Bangalore">Bangalore</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Category</label>
              <select
                className={inputClass}
                value={annForm.category}
                onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })}
              >
                <option>Academic</option>
                <option>Administrative</option>
                <option>Event</option>
                <option>General</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Message *</label>
              <textarea
                rows={3}
                className={inputClass}
                value={annForm.message}
                onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })}
                placeholder="Write announcement details..."
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#142B4A] py-2.5 text-xs font-semibold text-white hover:bg-[#3478C8]"
            >
              Publish &amp; Notify
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#142B4A]">{a.title}</h4>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="rounded-full bg-[#8EC5F5]/25 px-2.5 py-0.5 font-semibold text-[#142B4A]">
                      {a.audience || 'Students'}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600">
                      {a.branch || 'All Branches'}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">{a.message}</p>
                <p className="mt-2 text-[11px] text-slate-400">
                  Posted by {a.postedBy} · {a.date} · {a.category}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: CA Requests from Accountant */}
      {tab === 'ca-requests' && (
        <div className="space-y-4">
          {caRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No CA approval requests submitted for this branch scope.
            </div>
          ) : (
            caRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#142B4A]">
                        {req.name} ({req.firm_name})
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_PILL[req.status] || 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {req.status}
                      </span>
                      <span className="rounded-full bg-[#F3F6FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#3478C8]">
                        {req.requestType}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Reg: {req.reg_number} · Email: {req.email} · Branch: {req.branch} ·
                      Requested by {req.requestedBy} on {req.requestedOn}
                    </p>
                  </div>
                </div>

                {req.reason && (
                  <p className="rounded-xl bg-[#F3F6FB] p-3 text-xs text-slate-700">
                    <strong>Reason:</strong> {req.reason}
                  </p>
                )}

                {req.status === 'Pending' ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={caRemarkDrafts[req.id] ?? ''}
                      onChange={(e) =>
                        setCaRemarkDrafts({ ...caRemarkDrafts, [req.id]: e.target.value })
                      }
                      placeholder="Optional Admin review remark..."
                      className="min-w-56 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#142B4A]"
                    />
                    <button
                      type="button"
                      onClick={() => handleCADecision(req, 'Approved')}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve CA
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCADecision(req, 'Rejected')}
                      className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Decision: <strong className="text-[#142B4A]">{req.status}</strong> by{' '}
                    {req.reviewedBy || 'Super Admin'} on {req.reviewedOn}
                    {req.reviewRemark ? ` — "${req.reviewRemark}"` : ''}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
