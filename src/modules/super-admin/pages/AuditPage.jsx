import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, History, XCircle } from 'lucide-react';
import {
  decideAuditReport,
  ERP_SYNC_EVENT,
  loadErpSyncState,
} from '../../../utils/erpSyncStore';

const STATUS_STYLES = {
  Pending: 'bg-amber-100 text-amber-700',
  Approved: 'bg-emerald-100 text-emerald-700',
  Rejected: 'bg-rose-100 text-rose-700',
};

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export default function AuditPage({ branchName }) {
  const [reports, setReports] = useState(() => loadErpSyncState().auditReports);
  const [filter, setFilter] = useState('All');
  const [remarks, setRemarks] = useState({});
  const [toast, setToast] = useState('');

  useEffect(() => {
    const sync = () => setReports(loadErpSyncState().auditReports);
    window.addEventListener(ERP_SYNC_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const visible = useMemo(() => {
    return reports.filter((r) => {
      const matchBranch =
        !branchName ||
        branchName === 'All Branches' ||
        r.branch.toLowerCase() === branchName.toLowerCase();
      const matchStatus = filter === 'All' || r.status === filter;
      return matchBranch && matchStatus;
    });
  }, [reports, branchName, filter]);

  const handleDecision = (report, status) => {
    decideAuditReport(report.id, {
      status,
      reviewRemark: remarks[report.id] || `${status} after Admin review.`,
      reviewedBy: 'Super Admin',
    });
    setReports(loadErpSyncState().auditReports);
    setToast(`Audit report "${report.title}" marked ${status} and Accountant notified.`);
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

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {['All', 'Pending', 'Approved', 'Rejected'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold ${
                filter === st
                  ? 'bg-[#142B4A] text-white'
                  : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <span className="text-xs font-semibold text-slate-500">
          Accountant Audit Submissions · {branchName || 'All Branches'}
        </span>
      </div>

      {/* Audit Reports List */}
      <div className="space-y-4">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No submitted audit reports found for this filter.
          </div>
        ) : (
          visible.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8EC5F5]/25 text-[#142B4A]">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[#142B4A]">{r.title}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_STYLES[r.status] || 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {r.id} · Period: {r.period} · Branch: {r.branch} · Submitted by{' '}
                      {r.submittedBy} on {r.submittedOn}
                    </p>
                  </div>
                </div>

                <div className="text-right text-xs">
                  <p className="font-bold text-[#142B4A]">Audited Amount: {inr(r.totalAmount)}</p>
                  <p className={r.discrepancies > 0 ? 'text-amber-600 font-semibold' : 'text-emerald-700'}>
                    {r.discrepancies} discrepancy flag(s)
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#F3F6FB] p-3 text-xs text-slate-700">
                <strong>Findings Summary:</strong> {r.findings}
              </div>

              {/* Approval Action for Pending */}
              {r.status === 'Pending' && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={remarks[r.id] ?? ''}
                    onChange={(e) => setRemarks({ ...remarks, [r.id]: e.target.value })}
                    placeholder="Enter review comment before approving/rejecting..."
                    className="min-w-60 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#142B4A]"
                  />
                  <button
                    type="button"
                    onClick={() => handleDecision(r, 'Approved')}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve Report
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(r, 'Rejected')}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject Report
                  </button>
                </div>
              )}

              {/* Approval History Timeline */}
              {Array.isArray(r.history) && r.history.length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <History className="h-3.5 w-3.5" />
                    Status &amp; Approval History
                  </p>
                  <div className="space-y-1.5">
                    {r.history.map((h, i) => (
                      <div
                        key={`${r.id}-h-${i}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F3F6FB]/70 px-3 py-1.5 text-xs"
                      >
                        <span>
                          <strong className="text-[#142B4A]">{h.status}</strong> by {h.by}
                          {h.remark ? ` — ${h.remark}` : ''}
                        </span>
                        <span className="text-[11px] text-slate-400">{h.at}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
