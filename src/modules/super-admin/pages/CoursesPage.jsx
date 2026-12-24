import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Pencil, Plus, Power, Trash2, X } from 'lucide-react';
import {
  createCourse,
  deleteCourse,
  getAcademics,
  setCourseStatus,
  updateCourse,
} from '../api/academicsApi';
import { getBranches } from '../api/superAdminApi';

const EMPTY_FORM = {
  name: '',
  duration_weeks: '12',
  tuitionFee: '',
  registrationFee: '3000',
  examFee: '2000',
  otherFee: '0',
  installmentPlan: '3 Installments',
  description: '',
  branch_ids: [1, 2, 3],
  assignedTrainers: [],
};

const inputClass =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]';
const inr = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

export default function CoursesPage({ branchId, branchName }) {
  const [courses, setCourses] = useState([]);
  const [branches, setBranches] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [modal, setModal] = useState(null); // null | { mode: 'add' | 'edit', id?, form }
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getAcademics(), getBranches()])
      .then(([data, branchList]) => {
        if (cancelled) return;
        setCourses(data.courses);
        setTrainers(data.trainers || []);
        setBranches(branchList);
      })
      .catch((error) => !cancelled && setLoadError(error.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleCourses = useMemo(
    () =>
      courses.filter(
        (course) =>
          branchId == null ||
          course.branch_ids.some((id) => Number(id) === Number(branchId)),
      ),
    [courses, branchId],
  );

  const openAdd = () => {
    setFormError('');
    setModal({
      mode: 'add',
      form: {
        ...EMPTY_FORM,
        branch_ids:
          branchId != null
            ? [Number(branchId)]
            : branches.map((b) => Number(b.id)),
        assignedTrainers: [],
      },
    });
  };

  const openEdit = (course) => {
    setFormError('');
    setModal({
      mode: 'edit',
      id: course.id,
      form: {
        name: course.name,
        duration_weeks: String(course.duration_weeks),
        tuitionFee: String(course.tuitionFee ?? course.fee),
        registrationFee: String(course.registrationFee ?? 0),
        examFee: String(course.examFee ?? 0),
        otherFee: String(course.otherFee ?? 0),
        installmentPlan: course.installmentPlan || '3 Installments',
        description: course.description || '',
        branch_ids: [...(course.branch_ids || [])],
        assignedTrainers: [...(course.assignedTrainers || [])],
      },
    });
  };

  const toggleTrainerChoice = (trainerName) => {
    setModal((prev) => {
      const current = prev.form.assignedTrainers || [];
      const exists = current.includes(trainerName);
      const next = exists
        ? current.filter((t) => t !== trainerName)
        : [...current, trainerName];
      return { ...prev, form: { ...prev.form, assignedTrainers: next } };
    });
  };

  const toggleBranchChoice = (bId) => {
    setModal((prev) => {
      const exists = prev.form.branch_ids.includes(bId);
      const next = exists
        ? prev.form.branch_ids.filter((id) => id !== bId)
        : [...prev.form.branch_ids, bId];
      return { ...prev, form: { ...prev.form, branch_ids: next } };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!modal) return;
    if (modal.form.branch_ids.length === 0) {
      setFormError('Select at least one branch for this course.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      if (modal.mode === 'add') {
        const created = await createCourse(modal.form);
        setCourses((current) => [created, ...current]);
      } else {
        const updated = await updateCourse(modal.id, modal.form);
        setCourses((current) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
        );
      }
      setModal(null);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (course) => {
    try {
      const updated = await setCourseStatus(
        course.id,
        course.status === 'Active' ? 'Inactive' : 'Active',
      );
      setCourses((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (error) {
      setLoadError(error.message);
    }
  };

  const handleDelete = async (course) => {
    try {
      await deleteCourse(course.id);
      setCourses((current) => current.filter((item) => item.id !== course.id));
    } catch (error) {
      setLoadError(error.message);
    }
  };

  const branchLabels = (ids = []) =>
    ids
      .map((id) => branches.find((b) => Number(b.id) === Number(id))?.name)
      .filter(Boolean)
      .join(', ') || 'All Branches';

  if (loading) return <p className="text-sm text-slate-500">Loading courses...</p>;
  if (loadError && courses.length === 0) {
    return <p className="text-sm font-medium text-rose-600">{loadError}</p>;
  }

  const totalPreview = modal
    ? Number(modal.form.tuitionFee || 0) +
      Number(modal.form.registrationFee || 0) +
      Number(modal.form.examFee || 0) +
      Number(modal.form.otherFee || 0)
    : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Manage academy courses and itemized fee structures for{' '}
          <span className="font-semibold text-[#142B4A]">
            {branchName || 'All Branches'}
          </span>
          .
        </p>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#142B4A]"
        >
          <Plus className="h-4 w-4" />
          Add Course
        </button>
      </div>

      {loadError && <p className="text-sm font-medium text-rose-600">{loadError}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visibleCourses.map((course) => (
          <article
            key={course.id}
            className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8EC5F5]/30 text-[#3478C8]">
                  <BookOpen className="h-5 w-5" />
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    course.status === 'Active'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {course.status}
                </span>
              </div>

              <h3 className="mt-4 text-lg font-bold text-[#142B4A]">{course.name}</h3>
              <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                {course.description}
              </p>

              <div className="mt-3 rounded-xl bg-[#F3F6FB] p-3 text-xs space-y-1.5">
                <div className="flex justify-between font-bold text-[#142B4A]">
                  <span>Total Course Fee</span>
                  <span>{inr(course.fee)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Tuition / Reg / Exam</span>
                  <span>
                    {inr(course.tuitionFee)} / {inr(course.registrationFee)} /{' '}
                    {inr(course.examFee)}
                  </span>
                </div>
                {Number(course.otherFee) > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <span>Other Charges</span>
                    <span>{inr(course.otherFee)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-500">
                  <span>Installment Plan</span>
                  <span>{course.installmentPlan || '3 Installments'}</span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>{course.duration_weeks} weeks</span>
                <span>{course.students.toLocaleString('en-IN')} enrolled</span>
                <span className="font-medium text-[#3478C8]">
                  {branchLabels(course.branch_ids)}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                <span className="font-semibold text-[#142B4A]">Trainers: </span>
                {(course.assignedTrainers || []).length > 0
                  ? course.assignedTrainers.join(', ')
                  : 'Not assigned'}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => openEdit(course)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-[#F3F6FB]"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit &amp; Fees
              </button>
              <button
                type="button"
                onClick={() => toggleStatus(course)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-[#F3F6FB]"
              >
                <Power className="h-3.5 w-3.5" />
                {course.status === 'Active' ? 'Deactivate' : 'Restore'}
              </button>
              <button
                type="button"
                onClick={() => handleDelete(course)}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                title="Remove course"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </article>
        ))}

        {visibleCourses.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#8EC5F5] bg-white p-8 text-center text-sm text-slate-500 sm:col-span-2 xl:col-span-3">
            No courses are assigned to {branchName || 'this branch'}. Add a course to get started.
          </div>
        )}
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#142B4A]">
                {modal.mode === 'add' ? 'Add New Course & Fee Structure' : 'Modify Course & Fee Structure'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Course Name *
                  </label>
                  <input
                    className={inputClass}
                    value={modal.form.name}
                    onChange={(e) =>
                      setModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))
                    }
                    placeholder="e.g. Full Stack MERN Development"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Duration (Weeks) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    className={inputClass}
                    value={modal.form.duration_weeks}
                    onChange={(e) =>
                      setModal((p) => ({
                        ...p,
                        form: { ...p.form, duration_weeks: e.target.value },
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Installment Plan
                  </label>
                  <select
                    className={inputClass}
                    value={modal.form.installmentPlan}
                    onChange={(e) =>
                      setModal((p) => ({
                        ...p,
                        form: { ...p.form, installmentPlan: e.target.value },
                      }))
                    }
                  >
                    <option>Full Payment</option>
                    <option>2 Installments</option>
                    <option>3 Installments</option>
                    <option>4 Installments</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#142B4A]">
                    Fee Structure Breakdown
                  </p>
                  <span className="text-sm font-bold text-[#3478C8]">
                    Total: {inr(totalPreview)}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Tuition Fee (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      className={inputClass}
                      value={modal.form.tuitionFee}
                      onChange={(e) =>
                        setModal((p) => ({
                          ...p,
                          form: { ...p.form, tuitionFee: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Registration Fee (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      className={inputClass}
                      value={modal.form.registrationFee}
                      onChange={(e) =>
                        setModal((p) => ({
                          ...p,
                          form: { ...p.form, registrationFee: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Exam Fee (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      className={inputClass}
                      value={modal.form.examFee}
                      onChange={(e) =>
                        setModal((p) => ({
                          ...p,
                          form: { ...p.form, examFee: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Lab / Other Fee (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      className={inputClass}
                      value={modal.form.otherFee}
                      onChange={(e) =>
                        setModal((p) => ({
                          ...p,
                          form: { ...p.form, otherFee: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                  Assigned Branches
                </label>
                <div className="flex flex-wrap gap-2">
                  {branches.map((b) => {
                    const checked = modal.form.branch_ids.includes(Number(b.id));
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => toggleBranchChoice(Number(b.id))}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          checked
                            ? 'border-[#3478C8] bg-[#3478C8] text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {b.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                  Assign Trainers (only assigned trainers can access this course)
                </label>
                <div className="flex flex-wrap gap-2">
                  {trainers.map((t) => {
                    const checked = (modal.form.assignedTrainers || []).includes(t.name);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleTrainerChoice(t.name)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          checked
                            ? 'border-[#142B4A] bg-[#142B4A] text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                  Description
                </label>
                <textarea
                  rows={2}
                  className={inputClass}
                  value={modal.form.description}
                  onChange={(e) =>
                    setModal((p) => ({
                      ...p,
                      form: { ...p.form, description: e.target.value },
                    }))
                  }
                  placeholder="Course syllabus overview and key outcomes..."
                />
              </div>

              {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#142B4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3478C8] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : modal.mode === 'add' ? 'Create Course' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
