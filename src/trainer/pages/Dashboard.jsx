import React from 'react';
import { Users, CheckCircle2, FileText, TrendingUp } from 'lucide-react';

const STATS = [
  { label: 'My Students', value: '86', note: 'Across 5 batches', icon: Users },
  { label: 'Attendance', value: '91.4%', note: '+2.4% this week', icon: CheckCircle2 },
  { label: 'Pending Reviews', value: '12', note: 'Assignments to grade', icon: FileText },
  { label: 'Avg. Score', value: '82%', note: '+4% this month', icon: TrendingUp },
];

const BATCH_ATTENDANCE = [
  { batch: 'Full Stack Batch FS-24', value: 92 },
  { batch: 'Data Analytics Batch DA-12', value: 88 },
  { batch: 'UI/UX Batch UX-07', value: 79 },
  { batch: 'Cloud & DevOps Batch CD-05', value: 94 },
  { batch: 'Data Analytics Batch DA-09', value: 71 },
];

const WEEKLY = [
  { day: 'Mon', value: 90 },
  { day: 'Tue', value: 93 },
  { day: 'Wed', value: 88 },
  { day: 'Thu', value: 91 },
  { day: 'Fri', value: 85 },
  { day: 'Sat', value: 78 },
];

const barColor = (v) =>
  v >= 85 ? 'bg-emerald-500' : v >= 75 ? 'bg-amber-400' : 'bg-rose-500';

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

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-[#142B4A]">Attendance by batch</h2>
          <p className="text-xs text-slate-500">Average student attendance this month</p>
          <div className="mt-5 space-y-4">
            {BATCH_ATTENDANCE.map((b) => (
              <div key={b.batch}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-semibold text-[#142B4A]">{b.batch}</span>
                  <span className="text-slate-500">{b.value}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100">
                  <div
                    className={`h-2.5 rounded-full ${barColor(b.value)}`}
                    style={{ width: `${b.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> 85% and above
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-400" /> 75% to 84%
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" /> Below 75%
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-[#142B4A]">Weekly attendance trend</h2>
          <p className="text-xs text-slate-500">Average attendance across all batches</p>
          <div className="mt-5 flex items-end gap-4">
            {WEEKLY.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">{d.value}%</span>
                <div className="flex h-44 w-full items-end rounded-lg bg-slate-50">
                  <div
                    className={`w-full rounded-lg ${barColor(d.value)}`}
                    style={{ height: `${d.value}%` }}
                  />
                </div>
                <span className="text-xs text-slate-500">{d.day}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}