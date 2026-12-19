import React from 'react';

const GREEN = 'bg-emerald-50 text-emerald-700';
const AMBER = 'bg-amber-50 text-amber-700';
const RED = 'bg-rose-50 text-rose-700';

const STYLES = {
  Active: GREEN,
  Present: GREEN,
  Pending: AMBER,
  Late: AMBER,
  Inactive: RED,
  Absent: RED,
  Important: RED,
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