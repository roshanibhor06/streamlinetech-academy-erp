import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Plus, Search, X } from 'lucide-react';
import { COURSES } from '../data/courses';
import { STUDENTS as INITIAL_STUDENTS } from '../data/students';
import StatusPill from '../components/StatusPill';
import FormModal from '../components/FormModal';
import Student360Profile from '../../components/common/Student360Profile';
import { ERP_SYNC_EVENT } from '../../utils/erpSyncStore';

const ENRICHED_INITIAL = [
  {
    id: 'STL-2026-0142',
    name: 'Rohan Deshmukh',
    course: 'Full Stack Development',
    batch: 'Full Stack Batch FS-24',
    branch: 'Pune',
    attendance: 88,
    score: 84,
    email: 'rohan.deshmukh@mail.com',
    status: 'Active',
  },
  ...INITIAL_STUDENTS.map((s, idx) => ({
    ...s,
    batch:
      s.course === 'Full Stack Development'
        ? 'Full Stack Batch FS-24'
        : s.course === 'Data Analytics'
          ? idx % 2 === 0
            ? 'Data Analytics Batch DA-09'
            : 'Data Analytics Batch DA-12'
          : s.course === 'UI/UX Design'
            ? 'UI/UX Batch UX-07'
            : 'Cloud & DevOps Batch CD-05',
    attendance: 78 + ((idx * 5) % 19),
    score: 74 + ((idx * 7) % 21),
    email: `${s.name.toLowerCase().replace(/\s+/g, '.')}@mail.com`,
  })),
];

function mergeSyncedAdmissions(baseList) {
  try {
    const raw = window.localStorage.getItem('erp_super_admin_admissions_v1');
    const admissions = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(admissions) || !admissions.length) return baseList;
    const seen = new Set(baseList.map((s) => s.id));
    const extras = admissions
      .filter((a) => a && a.id && !seen.has(a.id))
      .map((a) => ({
        id: a.id,
        name: a.fullName || a.name || 'New Student',
        course: a.course || 'Full Stack Development',
        batch: a.batch || 'Full Stack Batch FS-24',
        branch: a.branch || 'Pune',
        attendance: 90,
        score: 82,
        email: a.email || 'student@mail.com',
        status: a.status || 'Active',
      }));
    return [...extras, ...baseList];
  } catch {
    return baseList;
  }
}

export default function Students() {
  const [students, setStudents] = useState(() => mergeSyncedAdmissions(ENRICHED_INITIAL));
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', status: 'Active' });

  useEffect(() => {
    const refresh = () => setStudents((prev) => mergeSyncedAdmissions(prev));
    window.addEventListener(ERP_SYNC_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const batchCards = COURSES.map((b) => {
    const members = students.filter((s) => s.batch === b.name);
    const avgAtt = members.length
      ? Math.round(members.reduce((sum, m) => sum + m.attendance, 0) / members.length)
      : 0;
    const avgScore = members.length
      ? Math.round(members.reduce((sum, m) => sum + m.score, 0) / members.length)
      : 0;
    return {
      ...b,
      count: members.length,
      avgAtt,
      avgScore,
    };
  });

  const batchStudents = students.filter((s) => {
    if (selectedBatch && s.batch !== selectedBatch.name) return false;
    const q = search.trim().toLowerCase();
    return (
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.id.toLowerCase().includes(q) ||
      s.course.toLowerCase().includes(q)
    );
  });

  const handleAddStudent = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !selectedBatch) return;
    const created = {
      id: `ST-${24100 + students.length}`,
      name: form.name.trim(),
      email: form.email.trim() || 'student@mail.com',
      course: selectedBatch.course,
      batch: selectedBatch.name,
      branch: selectedBatch.branch,
      attendance: 85,
      score: 80,
      status: form.status,
    };
    setStudents((prev) => [created, ...prev]);
    setForm({ name: '', email: '', status: 'Active' });
    setAddOpen(false);
  };

  return (
    <div className="space-y-5">
      {!selectedBatch ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#142B4A]">
                Batch-wise Student Categorization
              </h2>
              <p className="text-xs text-slate-500">
                Select a batch card to inspect enrolled students and their academic profiles.
              </p>
            </div>
            <span className="rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#142B4A]">
              {batchCards.length} Batches · {students.length} Students
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {batchCards.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setSelectedBatch(b);
                  setSearch('');
                }}
                className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition-all hover:border-[#3478C8] hover:shadow-md space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8EC5F5]/30 text-[#142B4A]">
                      <BookOpen className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-[11px] font-semibold text-[#3478C8]">{b.id}</p>
                      <h3 className="text-sm font-bold text-[#142B4A] group-hover:text-[#3478C8]">
                        {b.name}
                      </h3>
                    </div>
                  </div>
                  <StatusPill status={b.status} />
                </div>

                <div className="text-xs text-slate-600">
                  <p className="font-semibold text-[#142B4A]">{b.course}</p>
                  <p className="text-slate-500">Branch: {b.branch}</p>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F3F6FB] p-2.5 text-center text-xs">
                  <div>
                    <b className="text-[#142B4A]">{b.count}</b>
                    <div className="text-[10px] text-slate-500">Students</div>
                  </div>
                  <div>
                    <b className="text-[#3478C8]">{b.avgAtt}%</b>
                    <div className="text-[10px] text-slate-500">Avg. Att.</div>
                  </div>
                  <div>
                    <b className="text-emerald-700">{b.avgScore}%</b>
                    <div className="text-[10px] text-slate-500">Avg. Score</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedBatch(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#142B4A] hover:bg-[#F3F6FB]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All Batches
              </button>
              <div>
                <h3 className="text-sm font-bold text-[#142B4A]">{selectedBatch.name}</h3>
                <p className="text-xs text-slate-500">
                  {selectedBatch.course} · {selectedBatch.branch} · {batchStudents.length} students
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student..."
                  className="w-48 rounded-xl border border-slate-200 bg-[#F3F6FB] pl-8 pr-3 py-1.5 text-xs text-[#142B4A] outline-none focus:border-[#3478C8] focus:bg-white"
                />
              </div>
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Student
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {batchStudents.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedStudent(s)}
                className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-[#3478C8] hover:shadow-md space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#142B4A] text-xs font-bold text-white">
                      {s.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#142B4A]">{s.name}</h4>
                      <p className="text-xs text-slate-500">{s.id}</p>
                    </div>
                  </div>
                  <StatusPill status={s.status} />
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F3F6FB] p-2.5 text-center text-xs">
                  <div>
                    <b className="text-[#3478C8]">{s.attendance}%</b>
                    <div className="text-[10px] text-slate-500">Attendance</div>
                  </div>
                  <div>
                    <b className="text-emerald-700">{s.score}%</b>
                    <div className="text-[10px] text-slate-500">Academic Score</div>
                  </div>
                </div>
              </button>
            ))}

            {batchStudents.length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                No students found in {selectedBatch.name}.
              </div>
            )}
          </div>
        </>
      )}

      {/* Individual Student Profile Modal */}
      {selectedStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#142B4A]">Student 360° Academic Profile</h3>
                <p className="text-xs text-slate-500">Live synchronized view across courses, attendance, assignments, projects &amp; internship.</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#142B4A] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <Student360Profile
              studentId={selectedStudent.id}
              studentName={selectedStudent.name}
              studentEmail={selectedStudent.email}
              fallbackStudent={selectedStudent}
              viewerRole="Trainer / Mentor"
            />
          </div>
        </div>
      )}

      {addOpen && (
        <FormModal title={`Add Student to ${selectedBatch?.name}`} onClose={() => setAddOpen(false)}>
          <form onSubmit={handleAddStudent} className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">Student Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#3478C8] px-4 py-2 font-semibold text-white"
              >
                Save Student
              </button>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}
