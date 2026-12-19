import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Plus, Power } from 'lucide-react';
import { createCourse, getAcademics, setCourseStatus } from '../api/academicsApi';

const EMPTY_FORM = { name: '', duration_weeks: '12', fee: '' };
const inputClass =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]';
const inr = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`;

export default function CoursesPage({ branchId, branchName }) {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getAcademics()
      .then((data) => !cancelled && setCourses(data.courses))
      .catch((error) => !cancelled && setLoadError(error.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleCourses = useMemo(
    () => courses.filter((course) => course.branch_ids.some((id) => Number(id) === Number(branchId))),
    [courses, branchId],
  );

  const handleCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const course = await createCourse({ ...form, branch_id: branchId });
      setCourses((current) => [course, ...current]);
      setForm(EMPTY_FORM);
      setShowForm(false);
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
      setCourses((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setLoadError(error.message);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading courses...</p>;
  if (loadError && courses.length === 0) {
    return <p className="text-sm font-medium text-rose-600">{loadError}</p>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Courses offered at {branchName}. Removing a course archives it so student history stays intact.
        </p>
        <button
          type="button"
          onClick={() => {
            setFormError('');
            setShowForm((open) => !open);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#2b66ad]"
        >
          <Plus className="h-4 w-4" />
          Add course
        </button>
      </div>

      {loadError && <p className="text-sm font-medium text-rose-600">{loadError}</p>}

      {showForm && (
        <form onSubmit={handleCreate} className="grid gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-4">
          <input
            className={inputClass}
            aria-label="Course name"
            placeholder="Course name"
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          />
          <input
            className={inputClass}
            aria-label="Duration in weeks"
            type="number"
            min="1"
            placeholder="Duration (weeks)"
            value={form.duration_weeks}
            onChange={(event) => setForm((current) => ({ ...current, duration_weeks: event.target.value }))}
          />
          <input
            className={inputClass}
            aria-label="Course fee"
            type="number"
            min="0"
            placeholder="Fee (₹)"
            value={form.fee}
            onChange={(event) => setForm((current) => ({ ...current, fee: event.target.value }))}
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#142B4A] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save course'}
          </button>
          {formError && <p className="text-sm font-medium text-rose-600 sm:col-span-4">{formError}</p>}
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visibleCourses.map((course) => (
          <article key={course.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8EC5F5]/30 text-[#3478C8]">
                <BookOpen className="h-5 w-5" />
              </span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${course.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                {course.status}
              </span>
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#142B4A]">{course.name}</h3>
            <div className="mt-3 flex justify-between text-sm text-slate-500">
              <span>{course.duration_weeks} weeks</span>
              <span className="font-semibold text-[#142B4A]">{inr(course.fee)}</span>
            </div>
            <p className="mt-2 text-xs text-slate-500">{course.students.toLocaleString('en-IN')} enrolled</p>
            <button
              type="button"
              onClick={() => toggleStatus(course)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#142B4A] hover:bg-[#F3F6FB]"
            >
              <Power className="h-3.5 w-3.5" />
              {course.status === 'Active' ? 'Remove course' : 'Restore course'}
            </button>
          </article>
        ))}
        {visibleCourses.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#8EC5F5] bg-white p-8 text-center text-sm text-slate-500 sm:col-span-2 xl:col-span-3">
            No courses are assigned to {branchName}. Add a course to get started.
          </div>
        )}
      </div>
    </div>
  );
}
