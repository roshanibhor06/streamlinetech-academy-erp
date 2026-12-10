import { DASHBOARD_STATS, RECENT_ACTIVITY } from '../data/dashboardMock';

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage({ user }) {
  const firstName = (user?.name || 'Admin').split(' ')[0];
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#3478C8]">{today}</p>
        <h2 className="mt-1 text-2xl font-bold text-[#142B4A]">
          {getGreeting()}, {firstName}!
        </h2>
        <p className="text-sm text-slate-500">Here&apos;s what&apos;s happening across your workspace today.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {DASHBOARD_STATS.map((s) => (
          <div key={s.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{s.label}</p>
            <p className="mt-1 text-3xl font-bold text-[#142B4A]">{s.value}</p>
            <p className="mt-1 text-xs font-medium text-emerald-600">{s.note}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
        <h3 className="text-lg font-semibold text-[#142B4A]">Recent activity</h3>
        <p className="mb-3 text-xs text-slate-400">Latest updates in your workspace</p>
        <ul className="divide-y divide-[#E2E8F0]">
          {RECENT_ACTIVITY.map((a) => (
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