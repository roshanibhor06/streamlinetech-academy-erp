import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { STUDENTS_SEED } from '../data/academicsMock';
import Student360Profile from '../../../components/common/Student360Profile';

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

      {/* Detailed Student 360° Analytics Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-[#142B4A]">
                  Student 360° Intelligence Profile
                </h3>
                <p className="text-xs text-slate-500">
                  Live unified student view across attendance, assignments, projects, coding arena, internships &amp; placements.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#142B4A]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <Student360Profile
              studentId={selected.studentCode}
              studentName={selected.name}
              studentEmail={selected.email}
              fallbackStudent={{
                id: selected.studentCode,
                name: selected.name,
                email: selected.email,
                branch: selected.branchName,
                course: selected.course,
                batch: selected.batch,
                attendancePct: selected.attendance,
                status: selected.status,
              }}
              viewerRole="Super Admin"
            />
          </div>
        </div>
      )}
    </div>
  );
}
