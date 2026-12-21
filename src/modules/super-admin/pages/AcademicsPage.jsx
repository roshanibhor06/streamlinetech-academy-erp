import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { getAcademics } from '../api/academicsApi';
import { getBranches } from '../api/superAdminApi';

const TABS = ['Students', 'Trainers', 'Courses'];

const STATUS_OPTIONS = {
  Students: ['Active', 'Completed', 'Dropped'],
  Trainers: ['Active', 'Inactive'],
  Courses: ['Active', 'Inactive'],
};

const STATUS_STYLES = {
  Active: 'bg-emerald-100 text-emerald-700',
  Completed: 'bg-[#3478C8]/15 text-[#3478C8]',
  Dropped: 'bg-rose-100 text-rose-700',
  Inactive: 'bg-slate-200 text-slate-600',
};

const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');

function StatusPill({ status }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
        STATUS_STYLES[status] || 'bg-slate-100 text-slate-600'
      }`}
    >
      {status}
    </span>
  );
}

function AttendanceBar({ value }) {
  const color = value < 75 ? 'bg-rose-500' : value < 85 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 rounded-full bg-[#F3F6FB]">
        <div className={`h-2 rounded-full ${color}`} style={{ width: `${value}%` }} />
      </div>
      <span className="text-xs font-semibold text-[#142B4A]">{value}%</span>
    </div>
  );
}

export default function AcademicsPage({ branchId }) {
  const [data, setData] = useState(null);
  const [branches, setBranches] = useState([]);
  const [error, setError] = useState('');

  const [tab, setTab] = useState('Students');
  const [branchFilter, setBranchFilter] = useState(branchId == null ? 'All' : String(branchId));
  const [statusFilter, setStatusFilter] = useState('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([getAcademics(), getBranches()])
      .then(([d, b]) => {
        if (cancelled) return;
        setData(d);
        setBranches(b);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const branchName = (id) => branches.find((b) => b.id === id)?.name || '-';

  const changeTab = (t) => {
    setTab(t);
    setStatusFilter('All');
    setQuery('');
  };

  const branchData = useMemo(() => {
    if (!data || branchId == null) return data;
    return {
      students: data.students.filter((item) => Number(item.branch_id) === Number(branchId)),
      trainers: data.trainers.filter((item) => Number(item.branch_id) === Number(branchId)),
      courses: data.courses.filter((item) => item.branch_ids.some((id) => Number(id) === Number(branchId))),
    };
  }, [data, branchId]);

  const summary = useMemo(() => {
    if (!data) return [];
    const activeStudents = branchData.students.filter((s) => s.status === 'Active');
    const avgAttendance = activeStudents.length
      ? Math.round(activeStudents.reduce((sum, s) => sum + s.attendance, 0) / activeStudents.length)
      : 0;
    const lowAttendance = activeStudents.filter((s) => s.attendance < 75).length;
    return [
      { label: 'Active Students', value: activeStudents.length },
      { label: 'Active Trainers', value: branchData.trainers.filter((t) => t.status === 'Active').length },
      { label: 'Active Courses', value: branchData.courses.filter((c) => c.status === 'Active').length },
      { label: 'Avg. Attendance', value: `${avgAttendance}%` },
      { label: 'Low Attendance (<75%)', value: lowAttendance },
    ];
  }, [data, branchData]);

  const rows = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    const matchBranch = (item) => {
      if (branchFilter === 'All') return true;
      const id = Number(branchFilter);
      if (tab === 'Courses') return item.branch_ids.includes(id);
      return item.branch_id === id;
    };
    const matchStatus = (item) => statusFilter === 'All' || item.status === statusFilter;
    const matchQuery = (item) => {
      if (!q) return true;
      const text =
        tab === 'Students'
          ? `${item.name} ${item.email} ${item.course}`
          : tab === 'Trainers'
          ? `${item.name} ${item.email} ${item.specialization}`
          : item.name;
      return text.toLowerCase().includes(q);
    };
    const list = tab === 'Students' ? data.students : tab === 'Trainers' ? data.trainers : data.courses;
    return list.filter((i) => matchBranch(i) && matchStatus(i) && matchQuery(i));
  }, [data, tab, branchFilter, statusFilter, query]);

  if (error) return <p className="text-sm font-medium text-rose-600">{error}</p>;
  if (!data) return <p className="text-sm text-slate-500">Loading academics...</p>;

  const th = 'px-5 py-3';
  const td = 'px-5 py-3';

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-slate-500">
          Students, trainers and courses across all branches.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {summary.map((s) => (
          <div key={s.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{s.label}</p>
            <p className="mt-1 text-3xl font-bold text-[#142B4A]">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => changeTab(t)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                tab === t
                  ? 'bg-[#142B4A] text-white'
                  : 'border border-[#E2E8F0] bg-white text-[#142B4A] hover:bg-[#F3F6FB]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56 max-w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${tab.toLowerCase()}...`}
              className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-8 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8]"
            />
          </div>
          {branchId == null && (
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#142B4A] outline-none focus:border-[#3478C8]"
            >
              <option value="All">All branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#142B4A] outline-none focus:border-[#3478C8]"
          >
            <option value="All">All status</option>
            {STATUS_OPTIONS[tab].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-[#F3F6FB] text-xs uppercase tracking-wide text-slate-500">
            {tab === 'Students' && (
              <tr>
                <th className={th}>Student</th>
                <th className={th}>Course</th>
                <th className={th}>Branch</th>
                <th className={th}>Attendance</th>
                <th className={th}>Status</th>
              </tr>
            )}
            {tab === 'Trainers' && (
              <tr>
                <th className={th}>Trainer</th>
                <th className={th}>Specialization</th>
                <th className={th}>Branch</th>
                <th className={th}>Students</th>
                <th className={th}>Rating</th>
                <th className={th}>Status</th>
              </tr>
            )}
            {tab === 'Courses' && (
              <tr>
                <th className={th}>Course</th>
                <th className={th}>Duration</th>
                <th className={th}>Fee</th>
                <th className={th}>Students</th>
                <th className={th}>Branches</th>
                <th className={th}>Status</th>
              </tr>
            )}
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {rows.length === 0 && (
              <tr>
                <td colSpan={tab === 'Students' ? 5 : tab === 'Trainers' ? 6 : 6} className="px-5 py-10 text-center text-slate-400">
                  No records match your filters.
                </td>
              </tr>
            )}

            {tab === 'Students' &&
              rows.map((s) => (
                <tr key={s.id} className="hover:bg-[#F3F6FB]/60">
                  <td className={td}>
                    <p className="font-semibold text-[#142B4A]">{s.name}</p>
                    <p className="text-xs text-slate-400">{s.email}</p>
                  </td>
                  <td className={`${td} text-slate-600`}>{s.course}</td>
                  <td className={`${td} text-slate-600`}>{branchName(s.branch_id)}</td>
                  <td className={td}>
                    <AttendanceBar value={s.attendance} />
                  </td>
                  <td className={td}>
                    <StatusPill status={s.status} />
                  </td>
                </tr>
              ))}

            {tab === 'Trainers' &&
              rows.map((t) => (
                <tr key={t.id} className="hover:bg-[#F3F6FB]/60">
                  <td className={td}>
                    <p className="font-semibold text-[#142B4A]">{t.name}</p>
                    <p className="text-xs text-slate-400">{t.email}</p>
                  </td>
                  <td className={`${td} text-slate-600`}>{t.specialization}</td>
                  <td className={`${td} text-slate-600`}>{branchName(t.branch_id)}</td>
                  <td className={`${td} text-slate-600`}>{t.students}</td>
                  <td className={`${td} font-semibold text-[#142B4A]`}>{t.rating.toFixed(1)}</td>
                  <td className={td}>
                    <StatusPill status={t.status} />
                  </td>
                </tr>
              ))}

            {tab === 'Courses' &&
              rows.map((c) => (
                <tr key={c.id} className="hover:bg-[#F3F6FB]/60">
                  <td className={`${td} font-semibold text-[#142B4A]`}>{c.name}</td>
                  <td className={`${td} text-slate-600`}>{c.duration_weeks} weeks</td>
                  <td className={`${td} text-slate-600`}>{inr(c.fee)}</td>
                  <td className={`${td} text-slate-600`}>{c.students.toLocaleString('en-IN')}</td>
                  <td className={`${td} text-slate-600`}>
                    {c.branch_ids.length ? c.branch_ids.map(branchName).join(', ') : '-'}
                  </td>
                  <td className={td}>
                    <StatusPill status={c.status} />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-slate-400">Showing {rows.length} {tab.toLowerCase()}.</p>
    </div>
  );
}