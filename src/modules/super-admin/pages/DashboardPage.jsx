import { useEffect, useState } from 'react';
import { getAcademics } from '../api/academicsApi';
import { getBranches, getOverview } from '../api/superAdminApi';
import { getBranchHealthMetrics, getUnifiedTaskQueue } from '../../../utils/erpAggregators';
import { ERP_SYNC_EVENT, loadErpSyncState } from '../../../utils/erpSyncStore';
import TaskApprovalQueue from '../../../components/common/TaskApprovalQueue';

const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');
const lakh = (n) => '₹' + (n / 100000).toFixed(1) + 'L';

function getGreeting(date) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage({ user, onNavigate, branchId, branchName }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [now] = useState(() => new Date());
  const [syncTick, setSyncTick] = useState(0);

  useEffect(() => {
    const refresh = () => setSyncTick((t) => t + 1);
    window.addEventListener(ERP_SYNC_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getOverview(), getBranches(), getAcademics()])
      .then(([overview, branches, academics]) => {
        if (cancelled) return;
        const branchDetails = overview.branches;
        const activeCourses = academics.courses.filter((course) => course.status === 'Active');
        setData({
          ...overview,
          kpis: {
            ...overview.kpis,
            activeCourses: activeCourses.length,
            branches: branches.length,
          },
          branches: branches.map((branch) => {
            const summary = branchDetails.find((item) => Number(item.id) === Number(branch.id));
            return {
              ...summary,
              ...branch,
              courses: activeCourses.filter((course) =>
                course.branch_ids.some((id) => Number(id) === Number(branch.id)),
              ).length,
              students: summary?.students || 0,
              trainers: summary?.trainers || 0,
              revenue: summary?.revenue || 0,
              status: branch.status || (branch.is_active === 0 || branch.is_active === false ? 'Inactive' : 'Active'),
            };
          }),
        });
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const firstName = (user?.name || 'Admin').split(' ')[0];
  const today = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  if (error) return <p className="text-sm font-medium text-rose-600">{error}</p>;
  if (!data) return <p className="text-sm text-slate-500">Loading dashboard...</p>;

  const activeBranch = branchId == null
    ? null
    : data.branches.find((branch) => Number(branch.id) === Number(branchId));
  void syncTick;
  const syncState = loadErpSyncState();
  const branchHealth = getBranchHealthMetrics(branchName || 'All Branches');
  const liveTasks = getUnifiedTaskQueue({ role: 'Super Admin', branch: branchName || 'All Branches' });
  const pendingSyncedCount = liveTasks.filter((t) => t.status === 'Pending' || t.status === 'In Review').length;
  const branchApprovals = branchId == null
    ? data.approvals
    : data.approvals.filter((approval) => Number(approval.branch_id) === Number(branchId));
  const syncedNotificationsActivity = (syncState.notifications || []).slice(0, 4).map((n) => ({
    id: n.id,
    title: n.title,
    meta: n.message,
    time: n.time || 'Recent',
  }));
  const branchActivity =
    syncedNotificationsActivity.length > 0
      ? syncedNotificationsActivity
      : branchId == null
        ? data.activity
        : data.activity.filter((activity) => Number(activity.branch_id) === Number(branchId));
  const kpis = branchId == null
    ? { ...data.kpis, pendingApprovals: Math.max(data.kpis.pendingApprovals, pendingSyncedCount) }
    : {
        students: activeBranch?.students || 0,
        activeCourses: activeBranch?.courses || 0,
        trainers: activeBranch?.trainers || 0,
        revenue: activeBranch?.revenue || 0,
        branches: activeBranch ? 1 : 0,
        pendingApprovals: branchApprovals.length + pendingSyncedCount,
      };
  const kpiCards = [
    { label: 'Total Students', value: kpis.students.toLocaleString('en-IN'), note: branchId == null ? 'View student profiles' : `at ${branchName}`, navTo: 'student-intelligence' },
    { label: 'Active Courses', value: kpis.activeCourses, note: `${kpis.trainers} trainers · ${kpis.branches} ${kpis.branches === 1 ? 'branch' : 'branches'}`, navTo: 'courses' },
    { label: branchId == null ? 'Total Revenue' : 'Branch Revenue', value: lakh(kpis.revenue), note: branchId == null ? 'All branches combined' : `for ${branchName}`, navTo: 'finance' },
    { label: 'Pending Approvals', value: kpis.pendingApprovals, note: kpis.pendingApprovals ? 'Needs your review' : 'All caught up', navTo: 'approvals' },
  ];

  const maxRevenue = Math.max(...data.revenueByMonth.map((m) => m.amount), 1);

  return (
    <div className="space-y-5">
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#3478C8]">{today}</p>
          <h2 className="mt-0.5 text-xl font-bold text-[#142B4A]">
            {getGreeting(now)}, {firstName}
          </h2>
          <p className="text-sm text-slate-500">
            {branchName ? `Today's summary for ${branchName}.` : "Today's summary across all branches."}
          </p>
        </div>
      </div>

      {/* Essential KPI cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => onNavigate?.(c.navTo)}
            className="rounded-xl border border-[#E2E8F0] bg-white p-4 text-left transition-colors hover:border-[#3478C8]"
          >
            <p className="text-xs font-medium text-slate-500">{c.label}</p>
            <p className="mt-1 text-2xl font-bold text-[#142B4A]">{c.value}</p>
            <p className="mt-1 text-xs text-[#3478C8]">{c.note}</p>
          </button>
        ))}
      </div>

      {/* Branch Health Overview + Cross-Module Queue */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-[#142B4A]">
              Academy &amp; Branch Health ({branchName || 'All Branches'})
            </h3>
            <p className="text-xs text-slate-500">Live syllabus completion, trainer workload, evaluations &amp; placements</p>
          </div>
          <span className="text-xs font-semibold text-[#3478C8]">
            {branchHealth.studentsPerTrainer}:1 student-to-trainer ratio
          </span>
        </div>
        <div className="mt-3 grid gap-3 grid-cols-2 sm:grid-cols-4 text-xs">
          <div className="rounded-xl bg-[#F3F6FB] p-3">
            <span className="text-slate-500">Syllabus Completion</span>
            <p className="mt-1 text-lg font-bold text-[#142B4A]">{branchHealth.courseCompletionPct}%</p>
          </div>
          <div className="rounded-xl bg-[#F3F6FB] p-3">
            <span className="text-slate-500">Pending Evaluations</span>
            <p className="mt-1 text-lg font-bold text-amber-700">{branchHealth.pendingEvaluations}</p>
          </div>
          <div className="rounded-xl bg-[#F3F6FB] p-3">
            <span className="text-slate-500">Active Placements</span>
            <p className="mt-1 text-lg font-bold text-emerald-700">{branchHealth.placementsCount}</p>
          </div>
          <div className="rounded-xl bg-[#F3F6FB] p-3">
            <span className="text-slate-500">Attendance Alerts</span>
            <p className="mt-1 text-lg font-bold text-rose-700">{branchHealth.lowAttendanceAlerts}</p>
          </div>
        </div>
      </div>

      {/* Daily priority: Pending approvals + Recent updates */}
      <div className="grid gap-4 lg:grid-cols-2">
        <TaskApprovalQueue
          role="Super Admin"
          branch={branchName || 'All Branches'}
          title="Live Cross-Role Approvals & Queries"
          onNavigate={onNavigate}
          maxItems={5}
        />

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h3 className="text-base font-semibold text-[#142B4A]">Recent updates</h3>
          <p className="text-xs text-slate-500">Latest activity across the academy</p>
          {branchActivity.length === 0 ? (
            <p className="mt-4 rounded-lg bg-[#F3F6FB] px-3.5 py-3 text-sm text-slate-500">
              No recent activity for this branch yet.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#E2E8F0]">
              {branchActivity.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#142B4A]">{a.title}</p>
                    <p className="truncate text-xs text-slate-400">{a.meta}</p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">{a.time}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Revenue trend + Branch summary */}
      <div className="grid gap-4 xl:grid-cols-5">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 xl:col-span-2">
          <h3 className="text-base font-semibold text-[#142B4A]">Revenue trend</h3>
          <p className="mb-4 text-xs text-slate-500">Last 6 months</p>
          <div className="flex h-40 items-end gap-2.5 border-b border-[#E2E8F0] pb-0">
            {data.revenueByMonth.map((m) => (
              <div
                key={m.month}
                className="flex-1 rounded-t-md bg-[#3478C8] transition-colors hover:bg-[#142B4A]"
                style={{ height: `${(m.amount / maxRevenue) * 100}%` }}
                title={`${m.month}: ${inr(m.amount)}`}
              />
            ))}
          </div>
          <div className="mt-2 flex gap-2.5">
            {data.revenueByMonth.map((m) => (
              <div key={m.month} className="flex-1 text-center">
                <p className="text-xs font-semibold text-[#142B4A]">{m.month}</p>
                <p className="text-[11px] text-slate-400">{lakh(m.amount)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white xl:col-span-3">
          <div className="p-5 pb-3">
            <h3 className="text-base font-semibold text-[#142B4A]">Branches</h3>
            <p className="text-xs text-slate-500">Students, courses and revenue by location</p>
          </div>
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="bg-[#F3F6FB] text-xs font-semibold text-slate-500">
              <tr>
                <th className="px-5 py-2.5">Branch</th>
                <th className="px-5 py-2.5">Students</th>
                <th className="px-5 py-2.5">Courses</th>
                <th className="px-5 py-2.5">Revenue</th>
                <th className="px-5 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {(branchId == null ? data.branches : data.branches.filter((branch) => Number(branch.id) === Number(branchId))).map((b) => (
                <tr key={b.id}>
                  <td className="px-5 py-3 font-medium text-[#142B4A]">{b.name}</td>
                  <td className="px-5 py-3 text-slate-600">{b.students.toLocaleString('en-IN')}</td>
                  <td className="px-5 py-3 text-slate-600">{b.courses}</td>
                  <td className="px-5 py-3 text-slate-600">{lakh(b.revenue)}</td>
                  <td className="px-5 py-3">
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                      {b.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}