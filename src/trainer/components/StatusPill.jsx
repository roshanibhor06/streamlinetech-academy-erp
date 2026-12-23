import React from 'react';

const STYLES = {
  Active: 'bg-emerald-50 text-emerald-700',
  Verified: 'bg-emerald-50 text-emerald-700',
  Pending: 'bg-amber-50 text-amber-700',
  'Sent for Verification': 'bg-amber-50 text-amber-700',
  Inactive: 'bg-rose-50 text-rose-700',
  'Needs Revision': 'bg-rose-50 text-rose-700',
  Closed: 'bg-slate-100 text-slate-600',
};

export default function StatusPill({ status }) {
  const style = STYLES[status] || 'bg-slate-100 text-slate-700';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${style}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}