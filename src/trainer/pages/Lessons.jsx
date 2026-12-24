import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  BookOpen,
  CheckCircle2,
  Clock,
  CheckSquare,
  Square,
  ShieldCheck,
} from 'lucide-react';
import { COURSES_SEED } from '../../modules/super-admin/data/academicsMock';
import {
  ERP_SYNC_EVENT,
  getCourseCompletionStats,
  getSyncedCourseSyllabus,
  isTrainerAssignedToCourse,
  loadErpSyncState,
  toggleSyllabusSubTopicCompletion,
  toggleSyllabusTopicCompletion,
} from '../../utils/erpSyncStore';

const COURSES_STORAGE_KEY = 'erp_super_admin_courses_v1';
const BRANCH_LABELS = { 1: 'Pune', 2: 'Nashik', 3: 'Bangalore' };

function readAdminCourses() {
  try {
    const raw = localStorage.getItem(COURSES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((course) => ({
          ...course,
          assignedTrainers: Array.isArray(course.assignedTrainers)
            ? course.assignedTrainers
            : COURSES_SEED.find((c) => c.name === course.name)?.assignedTrainers || [],
        }));
      }
    }
  } catch {
    // Fall back to default courses seed
  }
  return COURSES_SEED;
}

export default function Lessons({ loggedInUser }) {
  const trainerName = loggedInUser?.name || 'Prof. Siddharth Gokhale';

  const [adminCourses, setAdminCourses] = useState(readAdminCourses);
  const [courseSyllabi, setCourseSyllabi] = useState(
    () => loadErpSyncState().courseSyllabi || [],
  );
  const [search, setSearch] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState(null);

  useEffect(() => {
    const refresh = () => {
      setAdminCourses(readAdminCourses());
      setCourseSyllabi(loadErpSyncState().courseSyllabi || []);
    };
    window.addEventListener(ERP_SYNC_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const assignedCourses = useMemo(() => {
    return adminCourses
      .filter((c) => c.status !== 'Inactive' && isTrainerAssignedToCourse(c, trainerName))
      .map((c) => ({
        ...c,
        stats: getCourseCompletionStats(c.name, courseSyllabi),
      }));
  }, [adminCourses, trainerName, courseSyllabi]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return assignedCourses;
    return assignedCourses.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q),
    );
  }, [assignedCourses, search]);

  const activeCourse =
    filteredCourses.find((c) => c.id === selectedCourseId) ||
    filteredCourses[0] ||
    null;

  const activeTopics = useMemo(() => {
    if (!activeCourse) return [];
    return getSyncedCourseSyllabus(activeCourse.name, courseSyllabi);
  }, [activeCourse, courseSyllabi]);

  const totals = useMemo(() => {
    const totalTopics = assignedCourses.reduce((s, c) => s + c.stats.totalTopics, 0);
    const completedTopics = assignedCourses.reduce((s, c) => s + c.stats.completedTopics, 0);
    return {
      coursesCount: assignedCourses.length,
      totalTopics,
      completedTopics,
    };
  }, [assignedCourses]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A]">Courses</h1>
          <p className="text-sm text-slate-500">
            Access courses assigned to you by Admin, review Branch Owner syllabus, and mark topics completed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#8EC5F5] bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]">
            <ShieldCheck size={14} className="text-[#3478C8]" />
            Assigned to: {trainerName}
          </span>
          <div className="relative w-56 max-w-full">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search assigned courses..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8]"
            />
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="flex items-center gap-3 p-4">
          <BookOpen size={20} className="text-[#3478C8]" />
          <span className="text-xl font-bold text-[#142B4A]">{totals.coursesCount}</span>
          <span className="text-xs text-slate-500">Admin-assigned courses</span>
        </div>
        <div className="flex items-center gap-3 p-4">
          <Clock size={20} className="text-amber-500" />
          <span className="text-xl font-bold text-[#142B4A]">{totals.totalTopics}</span>
          <span className="text-xs text-slate-500">Total syllabus topics</span>
        </div>
        <div className="flex items-center gap-3 p-4">
          <CheckCircle2 size={20} className="text-emerald-600" />
          <span className="text-xl font-bold text-[#142B4A]">{totals.completedTopics}</span>
          <span className="text-xs text-slate-500">Completed topics</span>
        </div>
      </div>

      {assignedCourses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen size={32} className="mx-auto text-[#3478C8]" />
          <h3 className="mt-3 text-base font-bold text-[#142B4A]">
            No courses assigned yet
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            You can only access courses assigned to you by Super Admin in the Admin Courses section.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: Assigned Courses List */}
          <div className="space-y-3 lg:col-span-4">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Your Assigned Courses ({filteredCourses.length})
            </h2>
            {filteredCourses.length === 0 ? (
              <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-400">
                No assigned courses match your search.
              </p>
            ) : (
              filteredCourses.map((course) => {
                const isSelected = activeCourse?.id === course.id;
                const branchText =
                  (course.branch_ids || [])
                    .map((id) => BRANCH_LABELS[Number(id)])
                    .filter(Boolean)
                    .join(', ') || 'All Branches';
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => setSelectedCourseId(course.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-all ${
                      isSelected
                        ? 'border-[#3478C8] bg-[#F3F8FD] shadow-sm'
                        : 'border-slate-200 bg-white hover:border-[#8EC5F5]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#142B4A]">
                        {course.name}
                      </h3>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          course.stats.percent >= 100
                            ? 'bg-emerald-100 text-emerald-700'
                            : course.stats.completedTopics > 0
                              ? 'bg-sky-100 text-[#3478C8]'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {course.stats.percent}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {course.duration_weeks} weeks · {branchText}
                    </p>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all ${
                          course.stats.percent >= 100 ? 'bg-emerald-500' : 'bg-[#3478C8]'
                        }`}
                        style={{ width: `${course.stats.percent}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      {course.stats.completedTopics} of {course.stats.totalTopics} topics completed
                    </p>
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Designed Syllabus & Completion Toggles */}
          <div className="lg:col-span-8">
            {activeCourse ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#142B4A]">
                      {activeCourse.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {activeCourse.description || 'Syllabus designed by Branch Owner. Mark topics completed as you cover them.'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-[#3478C8]">
                      {activeCourse.stats.completedTopics} / {activeCourse.stats.totalTopics} topics ({activeCourse.stats.percent}%)
                    </span>
                    <div className="mt-1 h-2 w-40 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all ${
                          activeCourse.stats.percent >= 100 ? 'bg-emerald-500' : 'bg-[#3478C8]'
                        }`}
                        style={{ width: `${activeCourse.stats.percent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {activeTopics.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                    No syllabus topics have been designed for this course by Branch Owner yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activeTopics.map((topic, idx) => (
                      <div
                        key={topic.id}
                        className={`rounded-xl border p-4 transition-colors ${
                          topic.completed
                            ? 'border-emerald-200 bg-emerald-50/30'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#142B4A]">
                                {idx + 1}. {topic.module}
                              </span>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                {topic.hours} hrs
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  topic.completed
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {topic.completed ? 'Completed' : 'Pending'}
                              </span>
                            </div>
                            {topic.completed && topic.completedOn && (
                              <p className="mt-1 text-[11px] text-emerald-700">
                                Marked completed on {topic.completedOn}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              toggleSyllabusTopicCompletion(
                                topic.id,
                                !topic.completed,
                                trainerName,
                              );
                              setCourseSyllabi(loadErpSyncState().courseSyllabi || []);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                              topic.completed
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'border border-[#3478C8] bg-white text-[#3478C8] hover:bg-[#3478C8] hover:text-white'
                            }`}
                          >
                            <CheckCircle2 size={14} />
                            {topic.completed ? 'Completed' : 'Mark Completed'}
                          </button>
                        </div>

                        {Array.isArray(topic.subTopics) && topic.subTopics.length > 0 && (
                          <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                              Sub-topics ({topic.subTopics.filter((s) => s.completed || topic.completed).length}/{topic.subTopics.length})
                            </p>
                            {topic.subTopics.map((st) => {
                              const done = Boolean(st.completed || topic.completed);
                              return (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => {
                                    toggleSyllabusSubTopicCompletion(
                                      topic.id,
                                      st.id,
                                      !done,
                                      trainerName,
                                    );
                                    setCourseSyllabi(loadErpSyncState().courseSyllabi || []);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs hover:bg-slate-50"
                                >
                                  {done ? (
                                    <CheckSquare size={15} className="shrink-0 text-emerald-600" />
                                  ) : (
                                    <Square size={15} className="shrink-0 text-slate-400" />
                                  )}
                                  <span
                                    className={
                                      done ? 'text-emerald-800 line-through' : 'text-slate-700'
                                    }
                                  >
                                    {st.title}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
