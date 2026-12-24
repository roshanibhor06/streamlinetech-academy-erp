import React, { useMemo, useState } from 'react';
import { ArrowRight, ClipboardList } from 'lucide-react';
import { getUnifiedTaskQueue } from '../../utils/erpAggregators';

const STATUS_FILTERS = ['All', 'Pending', 'In Review', 'Approved', 'Rejected', 'Needs Revision', 'Completed'];

function statusPillStyle(status = '') {
  const s = String(status).toLowerCase();
  if (s === 'approved' || s === 'completed' || s === 'verified') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (s === 'rejected' || s === 'needs revision') {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  if (s === 'in review') {
    return 'bg-sky-50 text-[#3478C8] border-sky-200';
  }
  return 'bg-amber-50 text-amber-700 border-amber-200';
}

/**
 * Common non-Accountant Task & Approval Queue for Super Admin, Branch Owner,
 * Trainer, and Student dashboards.
 */
export default function TaskApprovalQueue({
  role,
  branch = 'All Branches',
  studentName = '',
  studentId = '',
  onNavigate,
  title = 'Tasks & Approvals Queue',
  maxItems = 6,
}) {
  const [statusFilter, setStatusFilter] = useState('All');

  const tasks = useMemo(
    () => getUnifiedTaskQueue({ role, branch, studentName, studentId }),
    [role, branch, studentName, studentId],
  );

  const filtered = useMemo(() => {
    const base = statusFilter === 'All'
      ? tasks
      : tasks.filter((t) => String(t.status || '').toLowerCase() === statusFilter.toLowerCase());
    return base.slice(0, maxItems);
  }, [tasks, statusFilter, maxItems]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F3F6FB] text-[#3478C8]">
            <ClipboardList className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#142B4A]">{title}</h3>
            <p className="text-[11px] text-slate-500">
              {tasks.filter((t) => t.status === 'Pending' || t.status === 'In Review').length} active item(s) across connected modules
            </p>
          </div>
        </div>
        <select
          aria-label="Filter task status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-2.5 py-1 text-xs font-semibold text-[#142B4A] outline-none"
        >
          {STATUS_FILTERS.map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-500">
          No tasks or approvals in "{statusFilter}" status.
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-[#F3F6FB]/50 px-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#142B4A] truncate">{item.title}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusPillStyle(item.status)}`}>
                    {item.status}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-600 truncate">{item.description}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  By {item.submittedBy} • Owner: {item.responsibleRole} • {item.module} • {item.date}
                </p>
              </div>

              {onNavigate && item.navTarget && (
                <button
                  type="button"
                  onClick={() => onNavigate(item.navTarget)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#3478C8] hover:border-[#3478C8] cursor-pointer"
                >
                  Open <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
