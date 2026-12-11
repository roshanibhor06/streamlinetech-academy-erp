import React from 'react';
import { Users, CheckCircle2, FileText, TrendingUp } from 'lucide-react';

const STATS = [
  { label: 'My Students', value: '86', note: 'Across 3 batches', icon: Users },
  { label: 'Attendance', value: '91.4%', note: '+2.4% this week', icon: CheckCircle2 },
  { label: 'Pending Reviews', value: '12', note: 'Assignments to grade', icon: FileText },
  { label: 'Avg. Score', value: '82%', note: '+4% this month', icon: TrendingUp },
];

export default function Dashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B4A]">Good morning, Trainer!</h1>
        <p className="text-sm text-slate-500">
          Here's what's happening across your workspace today.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {STATS.map((s) => (
          <div
            key={s.label}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <s.icon size={22} />
            </div>
            <div>
              <p className="text-xs text-slate-500">{s.label}</p>
              <p className="text-2xl font-bold text-[#142B4A]">{s.value}</p>
              <p className="text-xs text-emerald-600">{s.note}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}