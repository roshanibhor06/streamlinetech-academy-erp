import { useMemo, useState } from 'react';
import { Award, BookOpen, CalendarCheck, GraduationCap, Search, TrendingUp, X } from 'lucide-react';
import { STUDENTS_SEED } from '../data/academicsMock';

const BRANCH_NAMES = {
  1: 'Pune',
  2: 'Nashik',
  3: 'Bangalore',
};

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function buildStudentMetrics(student) {
  const baseAtt = student.attendance || 80;
  const baseScore = Math.min(96, Math.max(52, baseAtt - 4 + (student.id % 9)));
  const attendanceTrend = MONTHS.map((_, idx) =>
    Math.min(100, Math.max(45, baseAtt - (5 - idx) * 2 + ((student.id + idx) % 4))),
  );
  const performanceTrend = MONTHS.map((_, idx) =>
    Math.min(100, Math.max(45, baseScore - (5 - idx) * 2 + ((student.id * 2 + idx) % 5))),
  );
  return {
    ...student,
    studentCode: `ST-${1800 + student.id}`,
    branchName: BRANCH_NAMES[student.branch_id] || 'Pune',
    academicScore: baseScore,
    assignmentsCompleted: 10 + (student.id % 5),
    assignmentsTotal: 14,
    projectsDone: 2 + (student.id % 2),
    arenaPoints: 450 + student.id * 65,
    attendanceTrend,
    performanceTrend,
    subjectBreakdown: [
      { label: 'Core Concepts', score: Math.min(98, baseScore + 4) },
      { label: 'Practical Labs', score: Math.min(98, baseScore + 1) },
      { label: 'Assessments', score: Math.max(48, baseScore - 3) },
      { label: 'Challenge Arena', score: Math.min(95, 62 + (student.id % 30)) },
    ],
  };
}

const PROFILES = STUDENTS_SEED.map(buildStudentMetrics);

export default function StudentIntelligencePage({ branchId, branchName }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selected, setSelected] = useState(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PROFILES.filter((s) => {
      const matchBranch = branchId == null || Number(s.branch_id) === Number(branchId);
      const matchStatus = statusFilter === 'All' || s.status === statusFilter;
      const matchQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.course.toLowerCase().includes(q) ||
        s.batch.toLowerCase().includes(q);
      return matchBranch && matchStatus && matchQuery;
    });
  }, [branchId, statusFilter, query]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search student name, ID, course or batch..."
              className="w-72 rounded-xl border border-[#E2E8F0] bg-white pl-9 pr-3 py-2 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#142B4A]"
          >
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Completed">Completed</option>
            <option value="Dropped">Dropped</option>
          </select>
        </div>

        <span className="text-xs font-semibold text-slate-500">
          Showing {visible.length} student profiles · {branchName || 'All Branches'}
        </span>
      </div>

      {/* Student Profile Cards Only */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((s) => {
          const attColor =
            s.attendance < 75
              ? 'text-rose-600'
              : s.attendance < 85
                ? 'text-amber-600'
                : 'text-emerald-700';
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelected(s)}
              className="group rounded-2xl border border-[#E2E8F0] bg-white p-5 text-left shadow-sm transition-all hover:border-[#3478C8] hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#142B4A] text-sm font-bold text-white">
                    {s.name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#142B4A] group-hover:text-[#3478C8]">
                      {s.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {s.studentCode} · {s.branchName}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    s.status === 'Active'
                      ? 'bg-emerald-100 text-emerald-700'
                      : s.status === 'Completed'
                        ? 'bg-[#3478C8]/15 text-[#3478C8]'
                        : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {s.status}
                </span>
              </div>

              <div className="mt-3 text-xs text-slate-600">
                <p className="font-semibold text-[#142B4A]">{s.course}</p>
                <p className="text-slate-500">Batch: {s.batch}</p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F3F6FB] p-2.5 text-center">
                <div>
                  <p className={`text-base font-bold ${attColor}`}>{s.attendance}%</p>
                  <p className="text-[10px] text-slate-500">Attendance</p>
                </div>
                <div>
                  <p className="text-base font-bold text-[#3478C8]">{s.academicScore}%</p>
                  <p className="text-[10px] text-slate-500">Score</p>
                </div>
                <div>
                  <p className="text-base font-bold text-[#142B4A]">{s.arenaPoints}</p>
                  <p className="text-[10px] text-slate-500">Arena Pts</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Detailed Student Analytics Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#142B4A] text-base font-bold text-white">
                  {selected.name
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#142B4A]">{selected.name}</h3>
                  <p className="text-xs text-slate-500">
                    {selected.studentCode} · {selected.email} · {selected.branchName} Branch
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Course & Batch + Indicators */}
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-[#F3F6FB] p-3">
                <p className="flex items-center gap-1 text-[11px] text-slate-500">
                  <BookOpen className="h-3.5 w-3.5 text-[#3478C8]" />
                  Course &amp; Batch
                </p>
                <p className="mt-1 text-xs font-bold text-[#142B4A]">{selected.course}</p>
                <p className="text-[11px] text-slate-500">{selected.batch}</p>
              </div>
              <div className="rounded-xl bg-[#F3F6FB] p-3">
                <p className="flex items-center gap-1 text-[11px] text-slate-500">
                  <CalendarCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Attendance
                </p>
                <p className="mt-1 text-xl font-bold text-[#142B4A]">{selected.attendance}%</p>
                <p className="text-[11px] text-slate-500">
                  {selected.attendance >= 75 ? 'Good standing' : 'Needs follow-up'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F3F6FB] p-3">
                <p className="flex items-center gap-1 text-[11px] text-slate-500">
                  <GraduationCap className="h-3.5 w-3.5 text-[#3478C8]" />
                  Academic Score
                </p>
                <p className="mt-1 text-xl font-bold text-[#3478C8]">
                  {selected.academicScore}%
                </p>
                <p className="text-[11px] text-slate-500">
                  {selected.assignmentsCompleted}/{selected.assignmentsTotal} assignments
                </p>
              </div>
              <div className="rounded-xl bg-[#F3F6FB] p-3">
                <p className="flex items-center gap-1 text-[11px] text-slate-500">
                  <Award className="h-3.5 w-3.5 text-amber-600" />
                  Projects &amp; Arena
                </p>
                <p className="mt-1 text-xl font-bold text-[#142B4A]">
                  {selected.projectsDone} Projects
                </p>
                <p className="text-[11px] text-slate-500">{selected.arenaPoints} Arena pts</p>
              </div>
            </div>

            {/* 6-Month Attendance & Academic Charts */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#142B4A]">
                  <TrendingUp className="h-3.5 w-3.5 text-[#3478C8]" />
                  6-Month Attendance Trend
                </h4>
                <div className="flex h-36 items-end justify-between gap-2 pt-2">
                  {MONTHS.map((m, idx) => {
                    const val = selected.attendanceTrend[idx];
                    return (
                      <div key={m} className="flex flex-1 flex-col items-center gap-1">
                        <span className="text-[10px] font-semibold text-slate-500">{val}%</span>
                        <div className="flex h-24 w-full items-end rounded-lg bg-[#F3F6FB] p-1">
                          <div
                            className="w-full rounded-md bg-[#3478C8]"
                            style={{ height: `${val}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-medium text-slate-600">{m}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#142B4A]">
                  <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                  6-Month Performance Trend
                </h4>
                <div className="flex h-36 items-end justify-between gap-2 pt-2">
                  {MONTHS.map((m, idx) => {
                    const val = selected.performanceTrend[idx];
                    return (
                      <div key={m} className="flex flex-1 flex-col items-center gap-1">
                        <span className="text-[10px] font-semibold text-slate-500">{val}%</span>
                        <div className="flex h-24 w-full items-end rounded-lg bg-[#F3F6FB] p-1">
                          <div
                            className="w-full rounded-md bg-[#142B4A]"
                            style={{ height: `${val}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-medium text-slate-600">{m}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Subject & Module Performance Indicators */}
            <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#142B4A]">
                Performance Indicators
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                {selected.subjectBreakdown.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#142B4A]">{item.label}</span>
                      <span className="font-bold text-[#3478C8]">{item.score}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F3F6FB]">
                      <div
                        className="h-2 rounded-full bg-emerald-500"
                        style={{ width: `${item.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
