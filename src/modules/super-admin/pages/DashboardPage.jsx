import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { getOverview } from '../api/superAdminApi';

const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');
const lakh = (n) => '₹' + (n / 100000).toFixed(1) + 'L';

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const TYPE_STYLES = {
  'Branch Expense': 'bg-[#3478C8]/15 text-[#3478C8]',
  'Trainer Claim': 'bg-violet-100 text-violet-700',
  'New CA Details': 'bg-indigo-100 text-indigo-700',
  'Branch Access Request': 'bg-sky-100 text-sky-700',
  Leave: 'bg-emerald-100 text-emerald-700',
};

export default function DashboardPage({ user, onNavigate }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getOverview()
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const firstName = (user?.name || 'Admin').split(' ')[0];
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  if (error) return <p className="text-sm font-medium text-rose-600">{error}</p>;
  if (!data) return <p className="text-sm text-slate-500">Loading dashboard...</p>;

  const { kpis } = data;
  const kpiCards = [
    { label: 'Total Students', value: kpis.students.toLocaleString('en-IN'), note: '+12.5% this month' },
    { label: 'Active Batches', value: kpis.activeBatches, note: '+6 new batches' },
    { label: 'Active Trainers', value: kpis.trainers, note: 'across all branches' },
    { label: 'Total Revenue', value: lakh(kpis.revenue), note: '+8.2% this month' },
    { label: 'Branches', value: kpis.branches, note: 'all active' },
    { label: 'Pending Approvals', value: kpis.pendingApprovals, note: 'needs your attention' },
  ];

  const maxRevenue = Math.max(...data.revenueByMonth.map((m) => m.amount));

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#3478C8]">{today}</p>
        <h2 className="mt-1 text-2xl font-bold text-[#142B4A]">
          {getGreeting()}, {firstName}!
        </h2>
        <p className="text-sm text-slate-500">
          Here&apos;s what&apos;s happening across all modules and branches today.
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpiCards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className="mt-1 text-3xl font-bold text-[#142B4A]">{c.value}</p>
            <p className="mt-1 text-xs font-medium text-emerald-600">{c.note}</p>
          </div>
        ))}
      </div>

      {/* Module summaries */}
      <div>
        <h3 className="mb-3 text-lg font-semibold text-[#142B4A]">Module overview</h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.modules.map((m) => (
            <div key={m.id} className="flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <h4 className="text-base font-bold text-[#142B4A]">{m.title}</h4>
              <div className="mt-3 grid flex-1 grid-cols-2 gap-3">
                {m.stats.map((s) => (
                  <div key={s.label} className="rounded-xl bg-[#F3F6FB] p-3">
                    <p className="text-[11px] text-slate-500">{s.label}</p>
                    <p className="mt-0.5 text-lg font-bold text-[#142B4A]">{s.value}</p>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onNavigate?.(m.navTo)}
                className="mt-4 flex items-center gap-1.5 self-start text-sm font-semibold text-[#3478C8] hover:underline"
              >
                View details <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Revenue chart + approvals */}
      <div className="grid gap-4 xl:grid-cols-5">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm xl:col-span-3">
          <h3 className="text-lg font-semibold text-[#142B4A]">Revenue trend</h3>
          <p className="mb-4 text-xs text-slate-400">Last 6 months, all branches</p>
          <div className="flex h-44 items-end gap-3 border-b border-[#E2E8F0] pb-0">
            {data.revenueByMonth.map((m) => (
              <div
                key={m.month}
                className="flex-1 rounded-t-lg bg-[#3478C8] transition-colors hover:bg-[#142B4A]"
                style={{ height: `${(m.amount / maxRevenue) * 100}%` }}
                title={`${m.month}: ${inr(m.amount)}`}
              />
            ))}
          </div>
          <div className="mt-2 flex gap-3">
            {data.revenueByMonth.map((m) => (
              <div key={m.month} className="flex-1 text-center">
                <p className="text-xs font-semibold text-[#142B4A]">{m.month}</p>
                <p className="text-[11px] text-slate-400">{lakh(m.amount)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-[#142B4A]">Pending approvals</h3>
            <button
              type="button"
              onClick={() => onNavigate?.('approvals')}
              className="text-sm font-semibold text-[#3478C8] hover:underline"
            >
              View all
            </button>
          </div>
          <ul className="mt-3 divide-y divide-[#E2E8F0]">
            {data.approvals.map((a) => (
              <li key={a.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      TYPE_STYLES[a.type] || 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {a.type}
                  </span>
                  {a.amount != null && (
                    <span className="text-sm font-semibold text-[#142B4A]">{inr(a.amount)}</span>
                  )}
                </div>
                <p className="mt-1 text-sm font-semibold text-[#142B4A]">{a.title}</p>
                <p className="text-xs text-slate-400">by {a.requested_by}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Branch comparison */}
      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="p-5 pb-3">
          <h3 className="text-lg font-semibold text-[#142B4A]">Branch comparison</h3>
          <p className="text-xs text-slate-400">Students, batches and revenue by branch</p>
        </div>
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-[#F3F6FB] text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Branch</th>
              <th className="px-5 py-3">Students</th>
              <th className="px-5 py-3">Batches</th>
              <th className="px-5 py-3">Revenue</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {data.branches.map((b) => (
              <tr key={b.id}>
                <td className="px-5 py-3 font-semibold text-[#142B4A]">{b.name}</td>
                <td className="px-5 py-3 text-slate-600">{b.students.toLocaleString('en-IN')}</td>
                <td className="px-5 py-3 text-slate-600">{b.batches}</td>
                <td className="px-5 py-3 text-slate-600">{lakh(b.revenue)}</td>
                <td className="px-5 py-3">
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    {b.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Recent activity */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
        <h3 className="text-lg font-semibold text-[#142B4A]">Recent activity</h3>
        <p className="mb-3 text-xs text-slate-400">Latest updates across all modules</p>
        <ul className="divide-y divide-[#E2E8F0]">
          {data.activity.map((a) => (
            <li key={a.id} className="flex items-center justify-between py-3">
              <div>
                <p className="text-sm font-semibold text-[#142B4A]">{a.title}</p>
                <p className="text-xs text-slate-400">{a.meta}</p>
              </div>
              <span className="text-xs text-slate-400">{a.time}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}