import React from 'react';

const STATUS_STYLES = {
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'CA Acknowledged': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  Partial: 'bg-[#8EC5F5]/30 text-[#142B4A] border-[#8EC5F5]',
  Sent: 'bg-[#8EC5F5]/35 text-[#142B4A] border-[#3478C8]/40',
  'Ready to Send': 'bg-[#8EC5F5]/30 text-[#142B4A] border-[#8EC5F5]',
  Open: 'bg-[#8EC5F5]/30 text-[#142B4A] border-[#8EC5F5]',

  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  'Pending Approval': 'bg-amber-50 text-amber-700 border-amber-200',
  Unanswered: 'bg-amber-50 text-amber-700 border-amber-200',
  'Missing GST Breakdown': 'bg-amber-50 text-amber-700 border-amber-200',

  Overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  'Flagged Duplicate': 'bg-rose-50 text-rose-700 border-rose-200',
  'Duplicate Warning': 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${style}`}
    >
      {status}
    </span>
  );
}
