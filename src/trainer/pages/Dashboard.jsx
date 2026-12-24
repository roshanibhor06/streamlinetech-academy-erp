import { useEffect, useState } from 'react';
import { BarChart3, BookCheck, CalendarClock, FolderKanban, GraduationCap, Users } from 'lucide-react';
import { ERP_SYNC_EVENT, loadErpSyncState } from '../../utils/erpSyncStore';
import TaskApprovalQueue from '../../components/common/TaskApprovalQueue';

const BATCH_STATS = [
  { batch: 'FS-24', course: 'Full Stack', attendance: 92, performance: 86, projects: 88 },
  { batch: 'DA-12', course: 'Data Analytics', attendance: 89, performance: 82, projects: 94 },
  { batch: 'UX-07', course: 'UI/UX Design', attendance: 84, performance: 79, projects: 72 },
  { batch: 'CD-05', course: 'Cloud & DevOps', attendance: 95, performance: 88, projects: 90 },
];

const SCORE_BANDS = [
  { label: '90–100% (Distinction)', count: 22, color: 'bg-emerald-500' },
  { label: '75–89% (First Class)', count: 41, color: 'bg-[#3478C8]' },
  { label: '60–74% (Good)', count: 17, color: 'bg-amber-500' },
  { label: 'Below 60% (Needs Mentoring)', count: 6, color: 'bg-rose-500' },
];

export default function Dashboard({ onNavigate }) {
  const [syncState, setSyncState] = useState(() => loadErpSyncState());
  const diaryEntries = syncState.diaryEntries || [];
  const assignmentSubmissions = syncState.assignmentSubmissions || [];
  const projectReviews = syncState.projectReviews || [];
  const leaveRequests = syncState.leaveRequests || [];

  useEffect(() => {
    const sync = () => setSyncState(loadErpSyncState());
    window.addEventListener(ERP_SYNC_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const verifiedDiaries = diaryEntries.filter((d) => d.status === 'Verified').length;
  const pendingDiaries = diaryEntries.filter((d) => d.status === 'Pending').length;
  const rejectedDiaries = diaryEntries.filter((d) => d.status === 'Rejected').length;
  const pendingAssignments = assignmentSubmissions.filter((s) => s.status === 'Sent for Verification').length;
  const pendingProjects = projectReviews.filter((p) => p.status === 'In Review').length;
  const pendingLeaves = leaveRequests.filter((l) => l.status === 'Pending').length;
  const diaryPct = diaryEntries.length
    ? Math.round((verifiedDiaries / diaryEntries.length) * 100)
    : 0;

  const stats = [
    { label: 'My Students', value: '86', sub: 'Across 4 active batches', icon: Users },
    { label: 'Avg. Attendance', value: '90%', sub: '+2.4% vs last month', icon: GraduationCap },
    { label: 'Project Progress', value: '86%', sub: '4 active capstone teams', icon: FolderKanban },
    { label: 'Verified Diaries', value: `${diaryPct}%`, sub: `${pendingDiaries} pending review`, icon: BookCheck },
  ];

  const totalBand = SCORE_BANDS.reduce((s, b) => s + b.count, 0);

  const pendingList = diaryEntries.filter((d) => d.status === 'Pending');

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#142B4A]">Trainer Home</h2>
        <p className="text-sm text-slate-500">
          Your daily tasks, batch attendance, and internship reviews in one place.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">{s.label}</p>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#8EC5F5]/25 text-[#3478C8]">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-1.5 text-2xl font-bold text-[#142B4A]">{s.value}</p>
              <p className="mt-1 text-[11px] text-slate-500">{s.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Daily Queue: Internship Diary Items + Score Summary */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#142B4A]">Pending Diary Reviews</h3>
              <p className="text-xs text-slate-500">Student entries waiting for verification</p>
            </div>
            <span className="rounded-full bg-[#F3F6FB] px-2.5 py-0.5 text-xs font-semibold text-[#142B4A]">
              {pendingList.length} pending
            </span>
          </div>
          {pendingList.length === 0 ? (
            <p className="rounded-lg bg-[#F3F6FB] px-3.5 py-3 text-sm text-slate-500">
              All caught up — no diary entries waiting right now.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pendingList.slice(0, 4).map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#142B4A]">
                      {entry.studentName}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {entry.batch} · {entry.date} — {entry.summary || entry.workDone}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                    Pending
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Internship Progress */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#142B4A]">Internship Diary Progress</h3>
            <p className="text-xs text-slate-500">Live status synced with student logs</p>
          </div>
          <div className="space-y-3">
            {[
              { label: 'Verified Entries', count: verifiedDiaries, color: 'bg-emerald-500' },
              { label: 'Pending Review', count: pendingDiaries, color: 'bg-amber-500' },
              { label: 'Needs Resubmission', count: rejectedDiaries, color: 'bg-rose-500' },
            ].map((row) => {
              const pct = diaryEntries.length ? Math.round((row.count / diaryEntries.length) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-[#142B4A]">{row.label}</span>
                    <span className="font-bold text-slate-700">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#F3F6FB]">
                    <div className={`h-2.5 rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Today's Teaching Schedule & Pending Review Queues */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#142B4A]">
              <CalendarClock className="h-4 w-4 text-[#3478C8]" />
              Today&apos;s Teaching &amp; Workload Summary
            </h3>
            <span className="rounded-full bg-[#F3F6FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#3478C8]">
              {pendingAssignments + pendingProjects + pendingLeaves + pendingDiaries} action items
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => onNavigate?.('trainer-assignments')}
              className="rounded-xl border border-slate-100 bg-[#F3F6FB] p-3 text-left hover:border-[#3478C8] cursor-pointer"
            >
              <p className="text-slate-500">Assignment Evaluations</p>
              <p className="mt-1 text-lg font-bold text-[#142B4A]">{pendingAssignments} pending</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('trainer-projects')}
              className="rounded-xl border border-slate-100 bg-[#F3F6FB] p-3 text-left hover:border-[#3478C8] cursor-pointer"
            >
              <p className="text-slate-500">Project Reviews</p>
              <p className="mt-1 text-lg font-bold text-[#142B4A]">{pendingProjects} in review</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('trainer-attendance')}
              className="rounded-xl border border-slate-100 bg-[#F3F6FB] p-3 text-left hover:border-[#3478C8] cursor-pointer"
            >
              <p className="text-slate-500">Leave Requests</p>
              <p className="mt-1 text-lg font-bold text-[#142B4A]">{pendingLeaves} pending</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('trainer-internships')}
              className="rounded-xl border border-slate-100 bg-[#F3F6FB] p-3 text-left hover:border-[#3478C8] cursor-pointer"
            >
              <p className="text-slate-500">Diary Verifications</p>
              <p className="mt-1 text-lg font-bold text-[#142B4A]">{pendingDiaries} pending</p>
            </button>
          </div>
          <div className="rounded-xl border border-slate-100 px-3 py-2 text-xs text-slate-600">
            <strong className="text-[#142B4A]">Batch Sessions:</strong> FS-24 (10:00 AM Lab) · DA-12 (02:00 PM SQL Clinic) · UX-07 (04:30 PM Portfolio Review)
          </div>
        </div>

        <TaskApprovalQueue
          role="Trainer / Mentor"
          title="Evaluation & Review Queue"
          onNavigate={onNavigate}
          maxItems={5}
        />
      </div>

      {/* Graphical Charts Row */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#142B4A]">
                <BarChart3 className="h-4 w-4 text-[#3478C8]" />
                Batch Attendance &amp; Performance
              </h3>
              <p className="text-xs text-slate-500">Attendance % vs Average Score %</p>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#142B4A]" /> Attendance
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#3478C8]" /> Score
              </span>
            </div>
          </div>

          <div className="flex h-44 items-end justify-around gap-4 pt-2">
            {BATCH_STATS.map((b) => (
              <div key={b.batch} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-32 w-full max-w-16 items-end justify-center gap-1.5 rounded-lg bg-[#F3F6FB] p-2">
                  <div
                    className="w-4 rounded-t-md bg-[#142B4A]"
                    style={{ height: `${b.attendance}%` }}
                    title={`Attendance: ${b.attendance}%`}
                  />
                  <div
                    className="w-4 rounded-t-md bg-[#3478C8]"
                    style={{ height: `${b.performance}%` }}
                    title={`Performance: ${b.performance}%`}
                  />
                </div>
                <div className="text-center">
                  <p className="text-xs font-bold text-[#142B4A]">{b.batch}</p>
                  <p className="text-[10px] text-slate-500">
                    {b.attendance}% / {b.performance}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#142B4A]">Student Score Bands &amp; Projects</h3>
            <p className="text-xs text-slate-500">Overall performance distribution</p>
          </div>
          <div className="space-y-2.5">
            {SCORE_BANDS.map((band) => {
              const pct = Math.round((band.count / totalBand) * 100);
              return (
                <div key={band.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-[#142B4A]">{band.label}</span>
                    <span className="text-slate-600">
                      {band.count} students ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F3F6FB]">
                    <div className={`h-2 rounded-full ${band.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="border-t border-slate-100 pt-3">
            <p className="mb-2 text-xs font-semibold text-slate-500">Project completion by batch</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {BATCH_STATS.map((b) => (
                <div key={b.batch} className="flex items-center justify-between rounded-lg bg-[#F3F6FB] px-3 py-1.5">
                  <span className="font-semibold text-[#142B4A]">{b.batch}</span>
                  <span className="font-bold text-[#3478C8]">{b.projects}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
