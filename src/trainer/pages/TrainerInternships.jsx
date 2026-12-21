import { useEffect, useState } from 'react';
import { BookCheck, CheckCircle2, Mail, Send, XCircle } from 'lucide-react';
import {
  ERP_SYNC_EVENT,
  loadErpSyncState,
  reviewSyncedDiaryEntry,
  shareVerifiedDiariesToCollege,
} from '../../utils/erpSyncStore';

const STATUS_PILL = {
  Verified: 'bg-emerald-100 text-emerald-700',
  Pending: 'bg-amber-100 text-amber-700',
  Rejected: 'bg-rose-100 text-rose-700',
  Sent: 'bg-emerald-100 text-emerald-700',
};

export default function TrainerInternships() {
  const [syncState, setSyncState] = useState(() => loadErpSyncState());
  const [tab, setTab] = useState('diary');
  const [statusFilter, setStatusFilter] = useState('All');
  const [commentDrafts, setCommentDrafts] = useState({});
  const [selectedIds, setSelectedIds] = useState([]);
  const [shareForm, setShareForm] = useState({
    collegeName: 'Pune Institute of Computer Technology',
    staffName: 'Prof. Madhuri Joshi',
    staffEmail: 'madhuri.joshi@pict.edu.example',
    notes: '',
  });
  const [toast, setToast] = useState('');
  const [shareError, setShareError] = useState('');

  useEffect(() => {
    const sync = () => setSyncState(loadErpSyncState());
    window.addEventListener(ERP_SYNC_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const entries = syncState.diaryEntries || [];
  const shares = syncState.verifiedDiaryShares || [];
  const verifiedEntries = entries.filter((e) => e.status === 'Verified');
  const pendingCount = entries.filter((e) => e.status === 'Pending').length;

  const visibleEntries = entries.filter(
    (e) => statusFilter === 'All' || e.status === statusFilter,
  );

  const handleReview = (entry, status) => {
    const comment = (commentDrafts[entry.id] ?? entry.mentorComment ?? '').trim();
    reviewSyncedDiaryEntry(entry.id, { status, mentorComment: comment });
    setSyncState(loadErpSyncState());
    setToast(`Diary entry "${entry.title}" marked ${status} and student notified.`);
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleShare = (e) => {
    e.preventDefault();
    setShareError('');
    if (!shareForm.collegeName.trim() || !shareForm.staffName.trim() || !shareForm.staffEmail.includes('@')) {
      setShareError('College name, staff name, and a valid college staff email are required.');
      return;
    }
    try {
      const created = shareVerifiedDiariesToCollege({
        entryIds: selectedIds,
        collegeName: shareForm.collegeName,
        staffName: shareForm.staffName,
        staffEmail: shareForm.staffEmail,
        notes: shareForm.notes,
        sharedBy: 'Trainer / Mentor',
      });
      setSyncState(loadErpSyncState());
      setSelectedIds([]);
      setShareForm((p) => ({ ...p, notes: '' }));
      setToast(
        `Shared ${created.entryIds.length} verified diary record(s) directly with ${created.staffName}.`,
      );
    } catch (err) {
      setShareError(err.message);
    }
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

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Total Diary Entries</p>
          <p className="mt-1 text-2xl font-bold text-[#142B4A]">{entries.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Pending Verification</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Verified Entries</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{verifiedEntries.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Shared to College Staff</p>
          <p className="mt-1 text-2xl font-bold text-[#3478C8]">{shares.length}</p>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('diary')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'diary'
              ? 'bg-[#142B4A] text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <BookCheck className="h-3.5 w-3.5" />
          Daily Diary Tracking ({pendingCount} pending)
        </button>
        <button
          type="button"
          onClick={() => setTab('sharing')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
            tab === 'sharing'
              ? 'bg-[#142B4A] text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Mail className="h-3.5 w-3.5" />
          Verified Diary Sharing ({verifiedEntries.length} ready)
        </button>
      </div>

      {/* Section 1: Daily Diary Tracking */}
      {tab === 'diary' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {['All', 'Pending', 'Verified', 'Rejected'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                  statusFilter === st
                    ? 'bg-[#3478C8] text-white'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {visibleEntries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#142B4A]">{entry.title}</h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        STATUS_PILL[entry.status] || 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {entry.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {entry.studentName || 'Rohan Deshmukh'} ({entry.studentId || 'STL-2026-0142'}) ·{' '}
                    {entry.organization || 'Streamline Tech Labs'} · Date: {entry.date} ·{' '}
                    {entry.hours} hrs
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-xl bg-[#F3F6FB] p-3 text-slate-700">
                  <strong>Work Description:</strong> {entry.activity}
                </div>
                <div className="rounded-xl bg-[#F3F6FB] p-3 text-slate-700">
                  <strong>Key Learning:</strong> {entry.learning}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={commentDrafts[entry.id] ?? entry.mentorComment ?? ''}
                  onChange={(e) =>
                    setCommentDrafts({ ...commentDrafts, [entry.id]: e.target.value })
                  }
                  placeholder="Trainer verification note / feedback..."
                  className="min-w-60 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#142B4A]"
                />
                <button
                  type="button"
                  onClick={() => handleReview(entry, 'Verified')}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verify &amp; Approve
                </button>
                <button
                  type="button"
                  onClick={() => handleReview(entry, 'Rejected')}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Section 2: Verified Diary Sharing */}
      {tab === 'sharing' && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-3">
            {/* Select Verified Records */}
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#142B4A]">
                    Select Verified Internship Diary Records
                  </h3>
                  <p className="text-xs text-slate-500">
                    Only Verified records are eligible to share with the student&apos;s college staff.
                  </p>
                </div>
                {verifiedEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(
                        selectedIds.length === verifiedEntries.length
                          ? []
                          : verifiedEntries.map((v) => v.id),
                      )
                    }
                    className="text-xs font-semibold text-[#3478C8] hover:underline"
                  >
                    {selectedIds.length === verifiedEntries.length ? 'Clear all' : 'Select all verified'}
                  </button>
                )}
              </div>

              {verifiedEntries.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No Verified diary entries available yet. Verify entries in Daily Diary Tracking first.
                </p>
              ) : (
                <div className="space-y-2">
                  {verifiedEntries.map((v) => {
                    const checked = selectedIds.includes(v.id);
                    return (
                      <label
                        key={v.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition-colors ${
                          checked
                            ? 'border-[#3478C8] bg-[#8EC5F5]/15'
                            : 'border-slate-200 bg-white hover:bg-[#F3F6FB]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(v.id)}
                          className="mt-1"
                        />
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-[#142B4A]">
                              {v.title} ({v.date})
                            </span>
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Verified · {v.hours} hrs
                            </span>
                          </div>
                          <p className="mt-1 text-slate-600">{v.activity}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* College Staff Sharing Form */}
            <form
              onSubmit={handleShare}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3 h-fit"
            >
              <h3 className="text-sm font-bold text-[#142B4A]">
                Send to College Staff
              </h3>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                  College / Institution *
                </label>
                <input
                  type="text"
                  value={shareForm.collegeName}
                  onChange={(e) => setShareForm({ ...shareForm, collegeName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#142B4A]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                  College Staff Name *
                </label>
                <input
                  type="text"
                  value={shareForm.staffName}
                  onChange={(e) => setShareForm({ ...shareForm, staffName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#142B4A]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                  College Staff Email *
                </label>
                <input
                  type="email"
                  value={shareForm.staffEmail}
                  onChange={(e) => setShareForm({ ...shareForm, staffEmail: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#142B4A]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                  Notes for College Coordinator
                </label>
                <textarea
                  rows={2}
                  value={shareForm.notes}
                  onChange={(e) => setShareForm({ ...shareForm, notes: e.target.value })}
                  placeholder="Optional remark..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#142B4A]"
                />
              </div>
              {shareError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {shareError}
                </p>
              )}
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#142B4A] py-2.5 text-xs font-semibold text-white hover:bg-[#3478C8]"
              >
                <Send className="h-3.5 w-3.5" />
                Share {selectedIds.length || ''} Verified Record(s)
              </button>
            </form>
          </div>

          {/* Sharing History */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-[#142B4A]">
              Verified Diary Sharing History
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F3F6FB] font-semibold uppercase text-[#142B4A]">
                    <th className="px-4 py-2.5">Share ID</th>
                    <th className="px-4 py-2.5">College &amp; Staff</th>
                    <th className="px-4 py-2.5">Verified Records Sent</th>
                    <th className="px-4 py-2.5">Sent On</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shares.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-semibold text-[#142B4A]">{s.id}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#142B4A]">{s.staffName}</p>
                        <p className="text-slate-500">
                          {s.collegeName} ({s.staffEmail})
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {s.entryTitles.join(', ')}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{s.sharedOn}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            STATUS_PILL[s.status] || 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
