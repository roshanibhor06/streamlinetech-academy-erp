import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileText,
  FolderGit2,
  GraduationCap,
  ShieldCheck,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { buildStudent360Data } from '../../utils/erpAggregators';

const TABS = [
  { id: 'overview', label: 'Overview & Skills' },
  { id: 'academics', label: 'Attendance & Academics' },
  { id: 'projects', label: 'Projects & Arena' },
  { id: 'career', label: 'Internship & Placements' },
  { id: 'documents', label: 'Docs & Fees' },
  { id: 'timeline', label: 'Activity Timeline' },
];

function badgeClass(status = '') {
  const s = String(status).toLowerCase();
  if (s.includes('verif') || s.includes('approv') || s.includes('active') || s.includes('select') || s.includes('present') || s.includes('accept') || s.includes('complet')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (s.includes('reject') || s.includes('absent') || s.includes('revis') || s.includes('inactiv')) {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  if (s.includes('review') || s.includes('pend') || s.includes('shortlist') || s.includes('interview')) {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  return 'bg-sky-50 text-[#142B4A] border-sky-200';
}

/**
 * Unified role-aware Student 360-Degree Profile view.
 * Read-only view consolidating synced admission, course, attendance, assignments,
 * projects, practical arena skills, internship diaries, exam results, placements,
 * documents, permitted fee status, and real Activity Timeline.
 */
export default function Student360Profile({
  studentId,
  studentName,
  studentEmail,
  fallbackStudent = null,
  viewerRole = 'Student',
  onRequestProfileEdit = null,
}) {
  const [activeTab, setActiveTab] = useState('overview');

  const data = useMemo(
    () =>
      buildStudent360Data({
        studentId,
        studentName,
        studentEmail,
        fallbackStudent,
      }),
    [studentId, studentName, studentEmail, fallbackStudent],
  );

  const canSeeFees = viewerRole === 'Student' || viewerRole === 'Super Admin' || viewerRole === 'Branch Owner';
  const showSensitiveContact = viewerRole !== 'Industry / Company';

  const { personal, attendance, syllabus, assignments, projects, skills, internship, examResults, placements, documents, fees, timeline } = data;

  return (
    <div className="space-y-4 text-[#142B4A]">
      {/* Identity Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-[#F3F6FB] p-4">
        <div className="flex items-center gap-3.5">
          {personal.photoUrl ? (
            <img
              src={personal.photoUrl}
              alt={personal.name}
              className="h-14 w-14 rounded-2xl border border-slate-200 object-cover bg-white"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#142B4A] text-base font-bold text-white">
              {String(personal.name || 'S').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-[#142B4A]">{personal.name}</h3>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                {personal.id}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass(personal.status)}`}>
                {personal.status}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {personal.course} • Batch {personal.batch} • {personal.branch} Branch
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Assigned Trainer: <strong className="text-[#142B4A]">{personal.trainer}</strong>
              {showSensitiveContact ? ` • ${personal.email} • ${personal.phone}` : ' • Approved Industry View'}
            </p>
          </div>
        </div>

        {onRequestProfileEdit && (
          <button
            type="button"
            onClick={() => onRequestProfileEdit(personal)}
            className="rounded-xl border border-[#3478C8]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#3478C8] hover:bg-[#3478C8]/5 cursor-pointer"
          >
            {viewerRole === 'Super Admin' ? 'Edit Profile' : 'Request Profile Update'}
          </button>
        )}
      </div>

      {/* Quick KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-[11px] font-semibold text-slate-500">Attendance</p>
          <p className="mt-1 text-lg font-bold text-[#142B4A]">{attendance.percentage}%</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-[11px] font-semibold text-slate-500">Syllabus Progress</p>
          <p className="mt-1 text-lg font-bold text-[#3478C8]">{syllabus.pct}%</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-[11px] font-semibold text-slate-500">Projects / Arena</p>
          <p className="mt-1 text-lg font-bold text-[#142B4A]">
            {projects.length} proj • {skills?.summary?.arenaScore ?? 0} pts
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-[11px] font-semibold text-slate-500">Offers / Apps</p>
          <p className="mt-1 text-lg font-bold text-emerald-700">
            {placements.offers.length} offers / {placements.applications.length} apps
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#142B4A] text-white'
                : 'bg-[#F3F6FB] text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
            <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              <GraduationCap className="h-4 w-4 text-[#3478C8]" /> Academic & Enrollment
            </h4>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div><dt className="text-slate-500">Branch</dt><dd className="font-semibold">{personal.branch}</dd></div>
              <div><dt className="text-slate-500">Batch</dt><dd className="font-semibold">{personal.batch}</dd></div>
              <div><dt className="text-slate-500">Course</dt><dd className="font-semibold">{personal.course}</dd></div>
              <div><dt className="text-slate-500">Enrolled On</dt><dd className="font-semibold">{personal.enrollmentDate}</dd></div>
            </dl>
            <div className="pt-2 border-t border-slate-100">
              <p className="text-[11px] font-semibold text-slate-500 mb-1.5">Syllabus Topics Completed</p>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full rounded-full bg-[#3478C8]" style={{ width: `${syllabus.pct}%` }} />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                {syllabus.completedTopics} of {syllabus.totalTopics} topics completed
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              <Award className="h-4 w-4 text-[#3478C8]" /> Skills (Challenge Arena & Projects)
            </h4>
            <div className="space-y-2">
              {(skills?.technicalSkills || []).slice(0, 4).map((sk) => (
                <div key={sk.id} className="flex items-center justify-between text-xs">
                  <span>{sk.name}</span>
                  <span className="font-semibold text-[#3478C8]">{sk.level} ({sk.score}%)</span>
                </div>
              ))}
              {(skills?.softSkills || []).slice(0, 3).map((sk) => (
                <div key={sk.id} className="flex items-center justify-between text-xs">
                  <span>{sk.name}</span>
                  <span className="font-semibold text-emerald-700">{sk.level} ({sk.score}%)</span>
                </div>
              ))}
              {!(skills?.technicalSkills?.length || skills?.softSkills?.length) && (
                <p className="text-xs text-slate-500">Skills update automatically as the student solves Challenge Arena & Project tasks.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'academics' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">
                <CalendarCheck className="h-4 w-4 text-[#3478C8]" /> Recent Attendance & Leave Records
              </h4>
              {attendance.recentMarks.length === 0 && attendance.leaves.length === 0 ? (
                <p className="text-xs text-slate-500">Overall attendance at {attendance.percentage}%. No recent overrides or leave requests logged.</p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {attendance.recentMarks.map((m) => (
                    <div key={m.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs">
                      <span>{m.date} • {m.batch}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClass(m.status)}`}>{m.status}</span>
                    </div>
                  ))}
                  {attendance.leaves.map((l) => (
                    <div key={l.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs">
                      <span>Leave: {l.type} ({l.from} to {l.to})</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClass(l.status)}`}>{l.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">
                <BookOpen className="h-4 w-4 text-[#3478C8]" /> Assignments & Available Exam Results
              </h4>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {assignments.items.slice(0, 6).map((a) => (
                  <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs">
                    <div>
                      <p className="font-semibold text-[#142B4A]">{a.title}</p>
                      <p className="text-[11px] text-slate-500">{a.course}</p>
                    </div>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClass(a.status)}`}>
                      {a.status}{a.marks != null ? ` (${a.marks})` : ''}
                    </span>
                  </div>
                ))}
                {examResults.map((er) => (
                  <div key={er.testId || er.examCode} className="flex items-center justify-between rounded-xl border border-sky-100 bg-sky-50/50 px-3 py-2 text-xs">
                    <div>
                      <p className="font-semibold text-[#142B4A]">{er.title || er.examCode}</p>
                      <p className="text-[11px] text-slate-500">External Examination Portal</p>
                    </div>
                    <span className="font-bold text-[#3478C8]">{er.marksObtained ?? er.score ?? 'Declared'}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'projects' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
            <FolderGit2 className="h-4 w-4 text-[#3478C8]" /> Project Portfolio & Reviews
          </h4>
          {projects.length === 0 ? (
            <p className="text-xs text-slate-500">No submitted or reviewed project records found yet.</p>
          ) : (
            <div className="space-y-2">
              {projects.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-100 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#142B4A]">{p.title}</span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass(p.status)}`}>
                      {p.status} • {p.progress || 0}%
                    </span>
                  </div>
                  {(p.feedback || p.submissionNote) && (
                    <p className="mt-1 text-slate-600">{p.feedback || p.submissionNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'career' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
            <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              <UserCheck className="h-4 w-4 text-[#3478C8]" /> Internship Diary ({internship.diaries.length})
            </h4>
            {internship.diaries.length === 0 ? (
              <p className="text-xs text-slate-500">No internship diary entries recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {internship.diaries.map((d) => (
                  <div key={d.id} className="rounded-xl border border-slate-100 px-3 py-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{d.date} • {d.title || 'Daily Log'}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass(d.status || 'Pending')}`}>
                        {d.status || 'Pending'}
                      </span>
                    </div>
                    {d.mentorComment && <p className="mt-1 text-[11px] text-slate-500">Trainer: {d.mentorComment}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
            <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              <Briefcase className="h-4 w-4 text-[#3478C8]" /> Placement Applications & Offers
            </h4>
            {placements.applications.length === 0 && placements.offers.length === 0 ? (
              <p className="text-xs text-slate-500">No job or internship applications submitted yet.</p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {placements.applications.map((a) => (
                  <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs">
                    <div>
                      <p className="font-semibold">{a.opportunityTitle || a.role}</p>
                      <p className="text-[11px] text-slate-500">{a.companyName || 'Partner Company'} • {a.appliedDate}</p>
                    </div>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClass(a.stage || a.status)}`}>
                      {a.stage || a.status}
                    </span>
                  </div>
                ))}
                {placements.offers.map((o) => (
                  <div key={o.id} className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs">
                    <div>
                      <p className="font-bold text-emerald-900">Offer: {o.role} ({o.company})</p>
                      <p className="text-[11px] text-emerald-700">CTC/Stipend: {o.ctc || o.stipend || 'As per offer'}</p>
                    </div>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClass(o.status)}`}>
                      {o.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'documents' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
            <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              <FileText className="h-4 w-4 text-[#3478C8]" /> Student Documents
            </h4>
            {documents.length === 0 ? (
              <p className="text-xs text-slate-500">No uploaded resumes, submissions, or offer letters yet.</p>
            ) : (
              <div className="space-y-2">
                {documents.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs">
                    <div>
                      <p className="font-semibold text-[#142B4A]">{doc.name}</p>
                      <p className="text-[11px] text-slate-500">{doc.category}</p>
                    </div>
                    <span className="text-[11px] text-slate-400">{doc.date}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
            <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              <Wallet className="h-4 w-4 text-[#3478C8]" /> Fee Information (Read-Only)
            </h4>
            {canSeeFees ? (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Fee</span>
                  <span className="font-bold">₹{fees.totalFee.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Paid</span>
                  <span className="font-bold text-emerald-700">₹{fees.paidAmount.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Pending Balance</span>
                  <span className="font-bold text-amber-700">₹{fees.pendingAmount.toLocaleString('en-IN')}</span>
                </div>
                <p className="pt-2 border-t border-slate-100 text-[11px] text-slate-400 flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> Read-only view sourced from existing fee integration.
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Financial records are hidden for this role.</p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'timeline' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">
            <Clock className="h-4 w-4 text-[#3478C8]" /> Student Activity Timeline (Synced Records Only)
          </h4>
          {timeline.length === 0 ? (
            <p className="text-xs text-slate-500">No activity events recorded yet.</p>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {timeline.map((ev) => (
                <div key={ev.id} className="flex items-start gap-3 border-l-2 border-[#8EC5F5] pl-3">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3478C8]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#142B4A]">{ev.title}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass(ev.status)}`}>
                        {ev.status}
                      </span>
                    </div>
                    {ev.detail && <p className="mt-0.5 text-xs text-slate-600">{ev.detail}</p>}
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {ev.category}{ev.date ? ` • ${ev.date}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
