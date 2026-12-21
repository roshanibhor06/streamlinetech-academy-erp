import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileText,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { getAcademics } from '../api/academicsApi';
import { getBranches } from '../api/superAdminApi';
import { OVERVIEW_SEED } from '../data/overviewMock';
import { loadErpSyncState } from '../../../utils/erpSyncStore';

const REPORT_CATEGORIES = [
  { id: 'all', label: 'Complete Report' },
  { id: 'branches', label: 'Branches' },
  { id: 'trainers', label: 'Trainers' },
  { id: 'students', label: 'Students' },
  { id: 'courses', label: 'Courses' },
  { id: 'placements', label: 'Placements' },
];

const PERIOD_OPTIONS = [
  { id: 'month', label: 'This Month (Dec 2026)' },
  { id: 'quarter', label: 'Last 90 Days (Q4 2026)' },
  { id: 'year', label: 'Full Academic Year 2026' },
];

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const lakh = (n) => `₹${(Number(n || 0) / 100000).toFixed(1)}L`;

function DonutSummaryChart({ items, centerLabel, centerValue }) {
  const total = items.reduce((sum, item) => sum + item.value, 0) || 1;
  const radius = 50;
  const circ = 2 * Math.PI * radius;
  const segments = items.reduce((acc, item) => {
    const dash = (item.value / total) * circ;
    const prevEnd = acc.length ? acc[acc.length - 1].end : 0;
    acc.push({ ...item, dash, offset: prevEnd, end: prevEnd + dash });
    return acc;
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
        <svg viewBox="0 0 130 130" className="h-36 w-36 -rotate-90">
          <circle
            cx="65"
            cy="65"
            r={radius}
            fill="none"
            stroke="#F3F6FB"
            strokeWidth="16"
          />
          {segments.map((seg) => (
            <circle
              key={seg.label}
              cx="65"
              cy="65"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth="16"
              strokeDasharray={`${seg.dash} ${circ - seg.dash}`}
              strokeDashoffset={-seg.offset}
            />
          ))}
        </svg>
        <div className="absolute text-center">
          <p className="text-lg font-bold text-[#142B4A]">{centerValue}</p>
          <p className="text-[10px] font-medium text-slate-500">{centerLabel}</p>
        </div>
      </div>

      <div className="flex-1 space-y-2 min-w-[170px]">
        {items.map((item) => {
          const pct = total ? Math.round((item.value / total) * 100) : 0;
          return (
            <div key={item.label} className="flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-2 text-[#142B4A]">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.label}
              </span>
              <span className="font-semibold text-slate-600">
                {item.value} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ReportsBIPage({ branchId, branchName }) {
  const [category, setCategory] = useState('branches');
  const [period, setPeriod] = useState('year');
  const [academics, setAcademics] = useState({ students: [], trainers: [], courses: [] });
  const [branches, setBranches] = useState([]);
  const [industries] = useState(() => loadErpSyncState().industries);
  const [generatedAt, setGeneratedAt] = useState(() => new Date());
  const [reportSeq, setReportSeq] = useState(1);

  useEffect(() => {
    Promise.all([getAcademics(), getBranches()]).then(([a, b]) => {
      setAcademics(a);
      setBranches(b);
    });
  }, []);

  const scopedStudents = useMemo(
    () =>
      academics.students.filter(
        (s) => branchId == null || Number(s.branch_id) === Number(branchId),
      ),
    [academics.students, branchId],
  );
  const scopedTrainers = useMemo(
    () =>
      academics.trainers.filter(
        (t) => branchId == null || Number(t.branch_id) === Number(branchId),
      ),
    [academics.trainers, branchId],
  );
  const scopedCourses = useMemo(
    () =>
      academics.courses.filter(
        (c) =>
          branchId == null ||
          c.branch_ids.some((id) => Number(id) === Number(branchId)),
      ),
    [academics.courses, branchId],
  );

  const branchCards = useMemo(() => {
    return branches
      .filter((b) => branchId == null || Number(b.id) === Number(branchId))
      .map((b) => {
        const overviewBranch =
          OVERVIEW_SEED.branches.find((ob) => Number(ob.id) === Number(b.id)) || {};
        return {
          id: b.id,
          name: b.name,
          students: overviewBranch.students || 420,
          trainers: overviewBranch.trainers || 10,
          courses: scopedCourses.filter((c) => c.branch_ids?.includes(Number(b.id))).length || 4,
          revenue: overviewBranch.revenue || 2400000,
          status: b.status || 'Active',
        };
      });
  }, [branches, branchId, scopedCourses]);

  const placementBars = useMemo(() => {
    return industries.map((ind) => ({
      name: ind.name,
      sector: ind.sector || 'Technology',
      placed:
        !branchName || branchName === 'All Branches'
          ? Object.values(ind.branchPlacements || {}).reduce((s, n) => s + Number(n || 0), 0)
          : Number(ind.branchPlacements?.[branchName] || 0),
      openings: ind.activeOpenings || 0,
      status: ind.status || 'Active',
    }));
  }, [industries, branchName]);

  const branchLabelOf = (id) =>
    branches.find((b) => Number(b.id) === Number(id))?.name || 'Pune';

  const totalBranchRevenue = useMemo(
    () => branchCards.reduce((s, b) => s + Number(b.revenue || 0), 0),
    [branchCards],
  );
  const totalBranchStudents = useMemo(
    () => branchCards.reduce((s, b) => s + Number(b.students || 0), 0),
    [branchCards],
  );

  const avgAttendance = useMemo(() => {
    if (!scopedStudents.length) return 0;
    return Math.round(
      scopedStudents.reduce((s, st) => s + Number(st.attendance || 0), 0) /
        scopedStudents.length,
    );
  }, [scopedStudents]);

  const avgTrainerRating = useMemo(() => {
    if (!scopedTrainers.length) return '0.0';
    const avg =
      scopedTrainers.reduce((s, t) => s + Number(t.rating || 0), 0) /
      scopedTrainers.length;
    return avg.toFixed(1);
  }, [scopedTrainers]);

  const totalCourseEnrolled = useMemo(
    () => scopedCourses.reduce((s, c) => s + Number(c.students || 0), 0),
    [scopedCourses],
  );

  const totalPlaced = useMemo(
    () => placementBars.reduce((s, p) => s + Number(p.placed || 0), 0),
    [placementBars],
  );
  const totalOpenings = useMemo(
    () => placementBars.reduce((s, p) => s + Number(p.openings || 0), 0),
    [placementBars],
  );

  // Build overall summary metrics, findings, and end-of-report chart series for the active report
  const reportSummary = useMemo(() => {
    const scopeText = branchName || 'All Branches';
    if (category === 'branches') {
      const topBranch = [...branchCards].sort((a, b) => b.revenue - a.revenue)[0];
      return {
        kpis: [
          ['Branches Covered', branchCards.length],
          ['Total Students', totalBranchStudents.toLocaleString('en-IN')],
          ['Total Revenue', lakh(totalBranchRevenue)],
          ['Avg Revenue / Branch', lakh(branchCards.length ? totalBranchRevenue / branchCards.length : 0)],
        ],
        highlights: [
          topBranch
            ? `Highest revenue contributor: ${topBranch.name} (${lakh(topBranch.revenue)}, ${topBranch.students} students).`
            : 'No branch data available.',
          `Consolidated academy revenue across ${scopeText} stands at ${inr(totalBranchRevenue)}.`,
          `Average student-to-trainer ratio across active branches is ${Math.round(totalBranchStudents / Math.max(1, branchCards.reduce((s, b) => s + b.trainers, 0)))}:1.`,
        ],
        barTitle: 'Revenue by Branch',
        bars: branchCards.map((b) => ({
          label: b.name,
          value: b.revenue,
          display: lakh(b.revenue),
          color: '#3478C8',
        })),
        donutTitle: 'Student Share by Branch',
        donutCenterValue: totalBranchStudents.toLocaleString('en-IN'),
        donutCenterLabel: 'students',
        donut: branchCards.map((b, i) => ({
          label: b.name,
          value: b.students,
          color: ['#142B4A', '#3478C8', '#8EC5F5'][i % 3],
        })),
      };
    }

    if (category === 'trainers') {
      const activeTrainers = scopedTrainers.filter((t) => t.status === 'Active');
      const inactiveTrainers = scopedTrainers.length - activeTrainers.length;
      const totalTrainerStudents = scopedTrainers.reduce((s, t) => s + Number(t.students || 0), 0);
      const topRated = [...scopedTrainers].sort((a, b) => b.rating - a.rating)[0];
      return {
        kpis: [
          ['Total Trainers', scopedTrainers.length],
          ['Active Trainers', activeTrainers.length],
          ['Students Mentored', totalTrainerStudents],
          ['Average Rating', `${avgTrainerRating} / 5`],
        ],
        highlights: [
          topRated
            ? `Top-rated trainer: ${topRated.name} (${topRated.specialization}) at ${topRated.rating}/5 across ${topRated.batches} batches.`
            : 'No trainer records found.',
          `${activeTrainers.length} trainers are active; ${inactiveTrainers} trainer(s) are currently marked inactive.`,
          `Total mentoring load is ${totalTrainerStudents} student enrollments across ${scopedTrainers.reduce((s, t) => s + Number(t.batches || 0), 0)} batches.`,
        ],
        barTitle: 'Students Assigned per Trainer',
        bars: scopedTrainers.map((t) => ({
          label: t.name.split(' ')[0],
          value: t.students,
          display: `${t.students} (${t.rating}/5)`,
          color: t.status === 'Active' ? '#3478C8' : '#94A3B8',
        })),
        donutTitle: 'Trainer Availability Breakdown',
        donutCenterValue: scopedTrainers.length,
        donutCenterLabel: 'trainers',
        donut: [
          { label: 'Active', value: activeTrainers.length, color: '#3478C8' },
          { label: 'Inactive', value: inactiveTrainers, color: '#CBD5E1' },
        ],
      };
    }

    if (category === 'students') {
      const high = scopedStudents.filter((s) => s.attendance >= 85).length;
      const mid = scopedStudents.filter((s) => s.attendance >= 75 && s.attendance < 85).length;
      const low = scopedStudents.filter((s) => s.attendance < 75).length;
      const activeCount = scopedStudents.filter((s) => s.status === 'Active').length;
      return {
        kpis: [
          ['Students in Report', scopedStudents.length],
          ['Active Students', activeCount],
          ['Avg. Attendance', `${avgAttendance}%`],
          ['Below 75% Attendance', low],
        ],
        highlights: [
          `Overall student attendance average in ${scopeText} is ${avgAttendance}%.`,
          `${high} student(s) maintain 85%+ attendance, while ${low} student(s) are below the 75% attendance threshold and require follow-up.`,
          `${scopedStudents.filter((s) => s.status === 'Completed').length} student(s) have completed their track and ${scopedStudents.filter((s) => s.status === 'Dropped').length} dropped.`,
        ],
        barTitle: 'Attendance % by Student',
        bars: scopedStudents.map((s) => ({
          label: s.name.split(' ')[0],
          value: s.attendance,
          display: `${s.attendance}%`,
          color: s.attendance < 75 ? '#EF4444' : '#3478C8',
        })),
        donutTitle: 'Attendance Tier Distribution',
        donutCenterValue: `${avgAttendance}%`,
        donutCenterLabel: 'avg att.',
        donut: [
          { label: '85%+ (Strong)', value: high, color: '#10B981' },
          { label: '75–84% (Regular)', value: mid, color: '#3478C8' },
          { label: 'Below 75% (At-Risk)', value: low, color: '#EF4444' },
        ],
      };
    }

    if (category === 'courses') {
      const activeCourses = scopedCourses.filter((c) => c.status === 'Active');
      const topCourse = [...scopedCourses].sort((a, b) => b.students - a.students)[0];
      const estRevenue = scopedCourses.reduce(
        (s, c) => s + Number(c.fee || 0) * Number(c.students || 0),
        0,
      );
      return {
        kpis: [
          ['Total Courses', scopedCourses.length],
          ['Active Courses', activeCourses.length],
          ['Total Enrollments', totalCourseEnrolled.toLocaleString('en-IN')],
          ['Projected Fee Value', lakh(estRevenue)],
        ],
        highlights: [
          topCourse
            ? `Most enrolled course: ${topCourse.name} with ${topCourse.students} students (Fee ${inr(topCourse.fee)}).`
            : 'No courses found.',
          `${activeCourses.length} of ${scopedCourses.length} courses are currently active for admission in ${scopeText}.`,
          `Average course fee across the catalog is ${inr(Math.round(scopedCourses.reduce((s, c) => s + Number(c.fee || 0), 0) / Math.max(1, scopedCourses.length)))}.`,
        ],
        barTitle: 'Course-wise Student Enrollment',
        bars: scopedCourses.map((c) => ({
          label: c.name,
          value: c.students,
          display: `${c.students} (${inr(c.fee)})`,
          color: c.status === 'Active' ? '#142B4A' : '#94A3B8',
        })),
        donutTitle: 'Course Status Summary',
        donutCenterValue: scopedCourses.length,
        donutCenterLabel: 'courses',
        donut: [
          { label: 'Active Courses', value: activeCourses.length, color: '#3478C8' },
          { label: 'Inactive Courses', value: scopedCourses.length - activeCourses.length, color: '#CBD5E1' },
        ],
      };
    }

    if (category === 'placements') {
      const topPartner = [...placementBars].sort((a, b) => b.placed - a.placed)[0];
      return {
        kpis: [
          ['Hiring Partners', placementBars.length],
          ['Total Students Placed', totalPlaced],
          ['Active Openings', totalOpenings],
          ['Avg. Placements / Partner', (totalPlaced / Math.max(1, placementBars.length)).toFixed(1)],
        ],
        highlights: [
          topPartner
            ? `Leading recruiter in ${scopeText}: ${topPartner.name} with ${topPartner.placed} student placements.`
            : 'No placement records found.',
          `${totalOpenings} job/internship openings are currently active across ${placementBars.length} industry partners.`,
          `Overall placement intake stands at ${totalPlaced} placed candidates for the selected scope.`,
        ],
        barTitle: `Placements by Industry Partner (${scopeText})`,
        bars: placementBars.map((p) => ({
          label: p.name,
          value: p.placed,
          display: `${p.placed} placed · ${p.openings} open`,
          color: '#10B981',
        })),
        donutTitle: 'Placed vs Active Openings',
        donutCenterValue: totalPlaced + totalOpenings,
        donutCenterLabel: 'roles',
        donut: [
          { label: 'Students Placed', value: totalPlaced, color: '#10B981' },
          { label: 'Active Openings', value: totalOpenings, color: '#3478C8' },
        ],
      };
    }

    // Complete Academy Consolidated Report ('all')
    return {
      kpis: [
        ['Active Branches', branchCards.length],
        ['Total Students', totalBranchStudents.toLocaleString('en-IN')],
        ['Total Revenue', lakh(totalBranchRevenue)],
        ['Students Placed', totalPlaced],
      ],
      highlights: [
        `Consolidated academy report for ${scopeText}: ${branchCards.length} branch(es), ${scopedCourses.length} course(s), ${scopedTrainers.length} trainer(s), and ${placementBars.length} industry partner(s).`,
        `Total branch revenue stands at ${inr(totalBranchRevenue)} with an average tracked student attendance of ${avgAttendance}%.`,
        `Placement ecosystem includes ${totalPlaced} placed candidates and ${totalOpenings} active openings.`,
      ],
      barTitle: 'Monthly Revenue Trend (Overall Academy)',
      bars: OVERVIEW_SEED.revenueByMonth.map((m) => ({
        label: m.month,
        value: m.amount,
        display: lakh(m.amount),
        color: '#3478C8',
      })),
      donutTitle: 'Academy Capacity Overview',
      donutCenterValue: scopedCourses.filter((c) => c.status === 'Active').length,
      donutCenterLabel: 'active courses',
      donut: [
        { label: 'Active Trainers', value: scopedTrainers.filter((t) => t.status === 'Active').length, color: '#142B4A' },
        { label: 'Hiring Partners', value: placementBars.length, color: '#3478C8' },
        { label: 'Active Courses', value: scopedCourses.filter((c) => c.status === 'Active').length, color: '#8EC5F5' },
      ],
    };
  }, [
    category,
    branchName,
    branchCards,
    totalBranchRevenue,
    totalBranchStudents,
    scopedTrainers,
    avgTrainerRating,
    scopedStudents,
    avgAttendance,
    scopedCourses,
    totalCourseEnrolled,
    placementBars,
    totalPlaced,
    totalOpenings,
  ]);

  const handleGenerateReport = () => {
    setGeneratedAt(new Date());
    setReportSeq((n) => n + 1);
  };

  const exportCsv = () => {
    let rows = [];
    if (category === 'branches' || category === 'all') {
      rows.push(['=== BRANCHES SUMMARY ===']);
      rows.push(['Branch', 'Students', 'Trainers', 'Active Courses', 'Revenue', 'Status']);
      branchCards.forEach((b) => rows.push([b.name, b.students, b.trainers, b.courses, b.revenue, b.status]));
    }
    if (category === 'trainers' || category === 'all') {
      rows.push(['=== TRAINERS SUMMARY ===']);
      rows.push(['Trainer', 'Email', 'Branch', 'Specialization', 'Batches', 'Students', 'Rating', 'Status']);
      scopedTrainers.forEach((t) =>
        rows.push([t.name, t.email, branchLabelOf(t.branch_id), t.specialization, t.batches, t.students, t.rating, t.status]),
      );
    }
    if (category === 'students' || category === 'all') {
      rows.push(['=== STUDENTS SUMMARY ===']);
      rows.push(['Student', 'Email', 'Branch', 'Course', 'Batch', 'Attendance %', 'Status']);
      scopedStudents.forEach((s) =>
        rows.push([s.name, s.email, branchLabelOf(s.branch_id), s.course, s.batch, s.attendance, s.status]),
      );
    }
    if (category === 'courses' || category === 'all') {
      rows.push(['=== COURSES & FEES ===']);
      rows.push(['Course', 'Duration (Wks)', 'Tuition Fee', 'Reg Fee', 'Exam Fee', 'Total Fee', 'Enrolled', 'Status']);
      scopedCourses.forEach((c) =>
        rows.push([c.name, c.duration_weeks, c.tuitionFee, c.registrationFee, c.examFee, c.fee, c.students, c.status]),
      );
    }
    if (category === 'placements' || category === 'all') {
      rows.push(['=== PLACEMENTS SUMMARY ===']);
      rows.push(['Company', 'Sector', 'Placed', 'Active Openings', 'Status']);
      placementBars.forEach((p) => rows.push([p.name, p.sector, p.placed, p.openings, p.status]));
    }

    rows.push([]);
    rows.push(['=== OVERALL REPORT SUMMARY ===']);
    reportSummary.kpis.forEach(([k, v]) => rows.push([k, v]));
    reportSummary.highlights.forEach((h, i) => rows.push([`Key Finding ${i + 1}`, h]));

    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `streamline-detailed-${category}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxBarValue = Math.max(1, ...reportSummary.bars.map((b) => Number(b.value || 0)));
  const activeCategoryLabel = REPORT_CATEGORIES.find((c) => c.id === category)?.label || 'Report';
  const activePeriodLabel = PERIOD_OPTIONS.find((p) => p.id === period)?.label || 'Academic Year 2026';

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          {REPORT_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                category === c.id
                  ? 'bg-[#142B4A] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-[#F3F6FB]'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Report period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-lg border border-slate-200 bg-[#F3F6FB] px-3 py-1.5 text-xs font-semibold text-[#142B4A] outline-none focus:border-[#3478C8]"
          >
            {PERIOD_OPTIONS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleGenerateReport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#142B4A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#3478C8]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Generate Detailed Report
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-[#F3F6FB]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3478C8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#142B4A]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Generated Detailed Report Document */}
      <div className="space-y-6 rounded-2xl border border-[#E2E8F0] bg-white p-6">
        {/* Report Masthead */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3F6FB] text-[#3478C8]">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#142B4A]">
                Detailed {activeCategoryLabel} Report
              </h2>
              <p className="text-xs text-slate-500">
                Branch Scope: <strong className="text-[#142B4A]">{branchName || 'All Branches'}</strong> · Period: {activePeriodLabel}
              </p>
            </div>
          </div>
          <div className="text-right text-xs text-slate-500">
            <p className="font-semibold text-[#142B4A]">
              Report Ref: RPT-2026-{String(reportSeq).padStart(3, '0')}
            </p>
            <p>Generated: {generatedAt.toLocaleString('en-IN')}</p>
          </div>
        </div>

        {/* 1. Detailed Record Tables */}
        {(category === 'branches' || category === 'all') && (
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-[#142B4A]">Branch-wise Performance Breakdown</h3>
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="bg-[#F3F6FB] font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Branch</th>
                    <th className="px-4 py-2.5">Students</th>
                    <th className="px-4 py-2.5">Trainers</th>
                    <th className="px-4 py-2.5">Active Courses</th>
                    <th className="px-4 py-2.5">Revenue</th>
                    <th className="px-4 py-2.5">Revenue Share</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {branchCards.map((b) => {
                    const share = totalBranchRevenue
                      ? Math.round((b.revenue / totalBranchRevenue) * 100)
                      : 0;
                    return (
                      <tr key={b.name}>
                        <td className="px-4 py-2.5 font-semibold text-[#142B4A]">{b.name}</td>
                        <td className="px-4 py-2.5 text-slate-600">{b.students.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-2.5 text-slate-600">{b.trainers}</td>
                        <td className="px-4 py-2.5 text-slate-600">{b.courses}</td>
                        <td className="px-4 py-2.5 font-semibold text-[#142B4A]">{inr(b.revenue)}</td>
                        <td className="px-4 py-2.5 text-[#3478C8] font-semibold">{share}%</td>
                        <td className="px-4 py-2.5">
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">
                            {b.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {(category === 'trainers' || category === 'all') && (
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-[#142B4A]">Trainer Workload &amp; Performance Details</h3>
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-[#F3F6FB] font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Trainer</th>
                    <th className="px-4 py-2.5">Branch</th>
                    <th className="px-4 py-2.5">Specialization</th>
                    <th className="px-4 py-2.5">Batches</th>
                    <th className="px-4 py-2.5">Students</th>
                    <th className="px-4 py-2.5">Avg. Load / Batch</th>
                    <th className="px-4 py-2.5">Rating</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {scopedTrainers.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-[#142B4A]">{t.name}</p>
                        <p className="text-[11px] text-slate-400">{t.email}</p>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{branchLabelOf(t.branch_id)}</td>
                      <td className="px-4 py-2.5 text-slate-600">{t.specialization}</td>
                      <td className="px-4 py-2.5 text-slate-600">{t.batches}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#142B4A]">{t.students}</td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {Math.round(t.students / Math.max(1, t.batches))} students
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[#3478C8]">{t.rating} / 5</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            t.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {(category === 'students' || category === 'all') && (
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-[#142B4A]">Student Academic &amp; Attendance Roster</h3>
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-[#F3F6FB] font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5">Branch</th>
                    <th className="px-4 py-2.5">Course</th>
                    <th className="px-4 py-2.5">Batch</th>
                    <th className="px-4 py-2.5">Attendance</th>
                    <th className="px-4 py-2.5">Standing</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {scopedStudents.map((s) => {
                    const standing =
                      s.attendance >= 85 ? 'Strong' : s.attendance >= 75 ? 'Regular' : 'Needs Follow-up';
                    return (
                      <tr key={s.id}>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-[#142B4A]">{s.name}</p>
                          <p className="text-[11px] text-slate-400">{s.email}</p>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{branchLabelOf(s.branch_id)}</td>
                        <td className="px-4 py-2.5 text-slate-600">{s.course}</td>
                        <td className="px-4 py-2.5 text-slate-600">{s.batch}</td>
                        <td className="px-4 py-2.5 font-semibold text-[#142B4A]">{s.attendance}%</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold ${
                              s.attendance >= 85
                                ? 'bg-emerald-100 text-emerald-700'
                                : s.attendance >= 75
                                ? 'bg-sky-100 text-sky-700'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {standing}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{s.status}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {(category === 'courses' || category === 'all') && (
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-[#142B4A]">Course Catalog, Fee Structure &amp; Enrollment Details</h3>
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="bg-[#F3F6FB] font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Course</th>
                    <th className="px-4 py-2.5">Duration</th>
                    <th className="px-4 py-2.5">Tuition Fee</th>
                    <th className="px-4 py-2.5">Reg. + Exam Fee</th>
                    <th className="px-4 py-2.5">Total Fee</th>
                    <th className="px-4 py-2.5">Enrolled</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {scopedCourses.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5 font-semibold text-[#142B4A]">{c.name}</td>
                      <td className="px-4 py-2.5 text-slate-600">{c.duration_weeks} wks</td>
                      <td className="px-4 py-2.5 text-slate-600">{inr(c.tuitionFee)}</td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {inr((c.registrationFee || 0) + (c.examFee || 0))}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[#142B4A]">{inr(c.fee)}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#3478C8]">{c.students}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            c.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {(category === 'placements' || category === 'all') && (
          <section className="space-y-2.5">
            <h3 className="text-sm font-bold text-[#142B4A]">Industry Partners &amp; Placement Details</h3>
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="bg-[#F3F6FB] font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Industry Partner</th>
                    <th className="px-4 py-2.5">Sector</th>
                    <th className="px-4 py-2.5">Students Placed</th>
                    <th className="px-4 py-2.5">Active Openings</th>
                    <th className="px-4 py-2.5">Share of Placements</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {placementBars.map((p) => {
                    const share = totalPlaced ? Math.round((p.placed / totalPlaced) * 100) : 0;
                    return (
                      <tr key={p.name}>
                        <td className="px-4 py-2.5 font-semibold text-[#142B4A]">{p.name}</td>
                        <td className="px-4 py-2.5 text-slate-600">{p.sector}</td>
                        <td className="px-4 py-2.5 font-semibold text-emerald-700">{p.placed}</td>
                        <td className="px-4 py-2.5 text-[#3478C8] font-semibold">{p.openings}</td>
                        <td className="px-4 py-2.5 text-slate-600">{share}%</td>
                        <td className="px-4 py-2.5">
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* 2. End-of-Report: Overall Summary & Graphical Representation */}
        <section className="space-y-5 border-t-2 border-[#E2E8F0] pt-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#3478C8]">
              End-of-Report Conclusion
            </p>
            <h3 className="text-base font-bold text-[#142B4A]">
              Overall Report Summary &amp; Graphical Representation
            </h3>
          </div>

          {/* Summary KPI Strip */}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {reportSummary.kpis.map(([label, value]) => (
              <div key={label} className="rounded-xl bg-[#F3F6FB] p-4">
                <p className="text-xs font-medium text-slate-500">{label}</p>
                <p className="mt-1 text-2xl font-bold text-[#142B4A]">{value}</p>
              </div>
            ))}
          </div>

          {/* Executive Key Findings */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F3F6FB]/60 p-4">
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#142B4A]">
              Overall Summary &amp; Key Takeaways
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              {reportSummary.highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          {/* Graphical Representation */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-7 space-y-3">
              <h4 className="text-sm font-bold text-[#142B4A]">{reportSummary.barTitle}</h4>
              <div className="space-y-2.5">
                {reportSummary.bars.map((bar) => {
                  const pct = Math.round((Number(bar.value || 0) / maxBarValue) * 100);
                  return (
                    <div key={bar.label} className="space-y-1">
                      <div className="flex justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-[#142B4A]">{bar.label}</span>
                        <span className="shrink-0 font-semibold text-slate-600">{bar.display}</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#F3F6FB]">
                        <div
                          className="h-2.5 rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: bar.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5 space-y-3">
              <h4 className="text-sm font-bold text-[#142B4A]">{reportSummary.donutTitle}</h4>
              <DonutSummaryChart
                items={reportSummary.donut}
                centerValue={reportSummary.donutCenterValue}
                centerLabel={reportSummary.donutCenterLabel}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
