import { useEffect, useMemo, useState } from "react";

import PageHeader from "../components/layout/PageHeader";
import MockDataBanner from "../components/common/MockDataBanner";
import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import StatusBadge from "../components/common/StatusBadge";
import ProgressBar from "../components/common/ProgressBar";
import ProgressRing from "../components/charts/ProgressRing";
import EmptyState from "../components/common/EmptyState";
import FormModal from "../components/common/FormModal";

import {
  getEnrolledBatches,
  getEnrolledCourses,
  getSyllabus,
  getTimetable,
  getTrainers,
} from "../services/courseService";
import { formatDate, initialsOf } from "../utils/formatters";
import { downloadCSV } from "../utils/downloads";

const TABS = [
  { id: "courses", label: "Enrolled courses", icon: "bi-journal-bookmark" },
  { id: "batch", label: "Batch details", icon: "bi-people" },
  { id: "syllabus", label: "Course syllabus", icon: "bi-list-check" },
  { id: "timetable", label: "Timetable", icon: "bi-calendar-week" },
  { id: "trainers", label: "Trainer details", icon: "bi-person-badge" },
];

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

function to12h(time) {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${String(((h + 11) % 12) + 1).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
}

function progressColor(value) {
  if (value >= 100) return "success";
  if (value >= 60) return "primary";
  return "warning";
}

function Info({ label, value }) {
  return (
    <div className="info-item">
      <div className="label">{label}</div>
      <div className="value">{value || "-"}</div>
    </div>
  );
}

function Stars({ value }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <div className="rating">
      {[1, 2, 3, 4, 5].map((n) => {
        const icon =
          rounded >= n
            ? "bi-star-fill"
            : rounded >= n - 0.5
              ? "bi-star-half"
              : "bi-star";
        return <i key={n} className={`bi ${icon}`} />;
      })}
      <span>{value.toFixed(1)}</span>
    </div>
  );
}

/* ---------------- Batch picker (shown first when enrolled in several batches) ---------------- */
function BatchPicker({ batches, courses, onSelect }) {
  return (
    <>
      <PageHeader
        title="My Courses & Batches"
        subtitle="You are enrolled in more than one batch. Select a batch to continue."
      />

      <MockDataBanner />

      <div className="fw-semibold mb-2" style={{ color: "var(--navy)" }}>
        Select your batch ({batches.length} enrolled)
      </div>

      <div className="row g-3">
        {batches.map((b) => {
          const list = courses.filter((c) => c.batchCode === b.code);
          const avg = list.length
            ? Math.round(list.reduce((s, c) => s + c.progress, 0) / list.length)
            : 0;
          return (
            <div className="col-md-6" key={b.code}>
              <div className="card batch-card">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    <span className="batch-code">{b.code}</span>
                    <StatusBadge status={b.status} />
                  </div>

                  <div>
                    <div className="course-name">{b.programme}</div>
                    <div className="small text-muted">{b.name}</div>
                  </div>

                  <div className="course-meta">
                    <span>
                      <i className="bi bi-calendar3" />
                      {formatDate(b.startDate)} to {formatDate(b.endDate)}
                    </span>
                    <span>
                      <i className="bi bi-journal-bookmark" />
                      {list.length} course{list.length === 1 ? "" : "s"}
                    </span>
                    <span>
                      <i className="bi bi-geo-alt" />
                      {b.mode}
                    </span>
                  </div>

                  <ProgressBar
                    label="Average course progress"
                    value={avg}
                    color={progressColor(avg)}
                  />

                  <button
                    type="button"
                    className="btn btn-primary mt-auto"
                    onClick={() => onSelect(b.code)}
                  >
                    Open this batch <i className="bi bi-arrow-right ms-1" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="small text-muted mt-3">
        Only batches you are enrolled in are listed here.
      </div>
    </>
  );
}

/* ---------------- Tab 1: Enrolled courses ---------------- */
function CoursesTab({ courses, trainerName, onViewSyllabus }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [selected, setSelected] = useState(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    let rows = courses.filter((c) => {
      const matches =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        trainerName(c.trainerId).toLowerCase().includes(q);
      return matches && (!status || c.status === status);
    });

    rows = [...rows].sort((a, b) => {
      if (sortBy === "progress") return b.progress - a.progress;
      if (sortBy === "startDate") return a.startDate.localeCompare(b.startDate);
      return a.name.localeCompare(b.name);
    });
    return rows;
  }, [courses, query, status, sortBy, trainerName]);

  return (
    <>
      <div className="dt-toolbar">
        <div className="dt-search">
          <i className="bi bi-search" />
          <input
            className="form-control"
            placeholder="Search course, code or trainer..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          className="form-select"
          style={{ width: "auto" }}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Status: All</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>
        <select
          className="form-select"
          style={{ width: "auto" }}
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
        >
          <option value="name">Sort: Name</option>
          <option value="progress">Sort: Progress</option>
          <option value="startDate">Sort: Start date</option>
        </select>
      </div>

      {list.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No courses found"
            text="Try a different search or filter."
          />
        </div>
      ) : (
        <div className="row g-3">
          {list.map((c) => (
            <div className="col-md-6 col-xl-4" key={c.id}>
              <div className="card course-card">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start">
                    <span className="course-code">{c.code}</span>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="course-name">{c.name}</div>
                  <div className="course-meta">
                    <span>
                      <i className="bi bi-person" />
                      {trainerName(c.trainerId)}
                    </span>
                    <span>
                      <i className="bi bi-clock" />
                      {c.duration}
                    </span>
                    <span>
                      <i className="bi bi-calendar3" />
                      {formatDate(c.startDate)}
                    </span>
                  </div>
                  <ProgressBar
                    label="Progress"
                    value={c.progress}
                    color={progressColor(c.progress)}
                  />
                  <div className="course-footer">
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => setSelected(c)}
                    >
                      View details
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => onViewSyllabus(c.id)}
                    >
                      Syllabus
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <FormModal
        show={!!selected}
        title="Course details"
        size="lg"
        onClose={() => setSelected(null)}
        hideFooter
      >
        {selected && (
          <>
            <h5 className="mb-1">{selected.name}</h5>
            <div className="text-muted mb-3">
              {selected.code} · Batch {selected.batchCode}
            </div>
            <div className="info-grid mb-3">
              <Info label="Trainer" value={trainerName(selected.trainerId)} />
              <Info label="Duration" value={selected.duration} />
              <Info label="Start date" value={formatDate(selected.startDate)} />
              <Info label="End date" value={formatDate(selected.endDate)} />
              <div className="info-item">
                <div className="label">Status</div>
                <div className="value">
                  <StatusBadge status={selected.status} />
                </div>
              </div>
            </div>
            <ProgressBar
              label="Course progress"
              value={selected.progress}
              color={progressColor(selected.progress)}
            />
            <div className="mt-3">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const id = selected.id;
                  setSelected(null);
                  onViewSyllabus(id);
                }}
              >
                <i className="bi bi-list-check me-1" /> Open syllabus
              </button>
            </div>
          </>
        )}
      </FormModal>
    </>
  );
}

/* ---------------- Tab 2: Batch details ---------------- */
function BatchTab({ batch, courseCount }) {
  const start = new Date(batch.startDate).getTime();
  const end = new Date(batch.endDate).getTime();
  const now = Date.now();
  const percent = Math.max(
    0,
    Math.min(100, Math.round(((now - start) / (end - start)) * 100)),
  );
  const daysLeft = Math.max(0, Math.ceil((end - now) / 86400000));

  return (
    <div className="row g-3">
      <div className="col-lg-8">
        <div className="card h-100">
          <div className="card-header">{batch.name}</div>
          <div className="card-body">
            <div className="info-grid">
              <Info label="Batch code" value={batch.code} />
              <Info label="Programme" value={batch.programme} />
              <Info label="Courses in this batch" value={courseCount} />
              <Info label="Mode" value={batch.mode} />
              <Info label="Start date" value={formatDate(batch.startDate)} />
              <Info label="End date" value={formatDate(batch.endDate)} />
              <Info label="Timing" value={batch.timing} />
              <Info label="Classroom" value={batch.room} />
              <Info
                label="Batch strength"
                value={`${batch.strength} students`}
              />
              <Info label="Batch coordinator" value={batch.coordinator} />
              <Info label="Coordinator email" value={batch.coordinatorEmail} />
            </div>
          </div>
        </div>
      </div>

      <div className="col-lg-4">
        <div className="card h-100">
          <div className="card-header">Batch progress</div>
          <div className="card-body text-center">
            <ProgressRing
              value={percent}
              size={140}
              stroke={13}
              label="of batch"
            />
            <div className="mt-3 fw-semibold" style={{ color: "var(--navy)" }}>
              {daysLeft} days remaining
            </div>
            <div className="small text-muted">
              Ends on {formatDate(batch.endDate)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Tab 3: Course syllabus ---------------- */
function SyllabusTab({ courses, syllabus, courseId, setCourseId }) {
  const units = syllabus.find((s) => s.courseId === courseId)?.units || [];
  const firstActive = units.find((u) => u.status !== "Completed");
  const [open, setOpen] = useState(null);

  // Reset the open unit whenever the chosen course changes
  useEffect(() => {
    setOpen(firstActive ? firstActive.id : null);
  }, [courseId]); // eslint-disable-line react-hooks/exhaustive-deps

  const doneCount = units.filter((u) => u.status === "Completed").length;
  const percent = units.length
    ? Math.round((doneCount / units.length) * 100)
    : 0;

  return (
    <div className="card">
      <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span>Course syllabus</span>
        <select
          className="form-select"
          style={{ width: "auto", maxWidth: "100%" }}
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} · {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="card-body">
        {units.length === 0 ? (
          <EmptyState
            icon="bi-list-check"
            title="No syllabus available"
            text="The syllabus for this course has not been published."
          />
        ) : (
          <>
            <div className="mb-4">
              <ProgressBar
                label={`${doneCount} of ${units.length} units completed`}
                value={percent}
                color={progressColor(percent)}
              />
            </div>

            {units.map((u, index) => {
              const isOpen = open === u.id;
              return (
                <div className="unit-item" key={u.id}>
                  <button
                    type="button"
                    className="unit-head"
                    onClick={() => setOpen(isOpen ? null : u.id)}
                  >
                    <span
                      className={`unit-number ${u.status === "Completed" ? "done" : ""}`}
                    >
                      {u.status === "Completed" ? (
                        <i className="bi bi-check-lg" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span className="unit-title">{u.title}</span>
                    <StatusBadge status={u.status} />
                    <i
                      className={`bi ${isOpen ? "bi-chevron-up" : "bi-chevron-down"} text-muted`}
                    />
                  </button>
                  {isOpen && (
                    <div className="unit-body">
                      <ul className="topic-list">
                        {u.topics.map((t) => (
                          <li key={t}>
                            <i className="bi bi-dot" />
                            {t}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------- Tab 4: Timetable ---------------- */
function TimetableTab({ batchCode, timetable, trainers, trainerName }) {
  const [trainerId, setTrainerId] = useState("");
  const todayName = new Date().toLocaleDateString("en-US", { weekday: "long" });

  const sessions = useMemo(
    () => timetable.filter((s) => !trainerId || s.trainerId === trainerId),
    [timetable, trainerId],
  );

  const download = () => {
    const rows = sessions.map((s) => ({
      day: s.day,
      start: to12h(s.start),
      end: to12h(s.end),
      subject: s.subject,
      trainer: trainerName(s.trainerId),
      location: s.location,
    }));
    downloadCSV(`timetable-${batchCode}.csv`, rows, [
      { key: "day", label: "Day" },
      { key: "start", label: "Start" },
      { key: "end", label: "End" },
      { key: "subject", label: "Subject" },
      { key: "trainer", label: "Trainer" },
      { key: "location", label: "Location" },
    ]);
  };

  return (
    <div className="card">
      <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span>Weekly timetable · {batchCode}</span>
        <div className="d-flex gap-2 flex-wrap">
          <select
            className="form-select form-select-sm"
            style={{ width: "auto" }}
            value={trainerId}
            onChange={(e) => setTrainerId(e.target.value)}
          >
            <option value="">Trainer: All</option>
            {trainers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={download}
          >
            <i className="bi bi-download me-1" /> Download CSV
          </button>
        </div>
      </div>
      <div className="card-body">
        <div className="tt-grid">
          {DAYS.map((day) => {
            const daySessions = sessions
              .filter((s) => s.day === day)
              .sort((a, b) => a.start.localeCompare(b.start));
            return (
              <div
                key={day}
                className={`tt-day ${day === todayName ? "today" : ""}`}
              >
                <div className="tt-day-title">
                  {day}
                  {day === todayName && (
                    <span className="status-badge primary">Today</span>
                  )}
                </div>
                {daySessions.length === 0 ? (
                  <div className="tt-empty">No sessions</div>
                ) : (
                  daySessions.map((s) => (
                    <div className="tt-session" key={s.id}>
                      <div className="time">
                        {to12h(s.start)} to {to12h(s.end)}
                      </div>
                      <div className="subject">{s.subject}</div>
                      <div className="sub">
                        <i className="bi bi-person me-1" />
                        {trainerName(s.trainerId)}
                      </div>
                      <div className="sub">
                        <i className="bi bi-geo-alt me-1" />
                        {s.location}
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Tab 5: Trainer details ---------------- */
function TrainersTab({ trainers, courses, timetable }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);

  const list = trainers.filter((t) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.expertise.toLowerCase().includes(q) ||
      t.designation.toLowerCase().includes(q)
    );
  });

  const coursesOf = (id) => courses.filter((c) => c.trainerId === id);
  const sessionsOf = (id) => timetable.filter((s) => s.trainerId === id).length;

  return (
    <>
      <div className="dt-toolbar">
        <div className="dt-search">
          <i className="bi bi-search" />
          <input
            className="form-control"
            placeholder="Search by name or expertise..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {list.length === 0 ? (
        <div className="card">
          <EmptyState
            title="No trainers found"
            text="Try a different search."
          />
        </div>
      ) : (
        <div className="row g-3">
          {list.map((t) => (
            <div className="col-md-6 col-xl-3" key={t.id}>
              <div className="card trainer-card">
                <div className="card-body">
                  <div className="d-flex gap-3 align-items-center mb-3">
                    <div className="trainer-avatar">{initialsOf(t.name)}</div>
                    <div>
                      <div
                        className="fw-semibold"
                        style={{ color: "var(--navy)" }}
                      >
                        {t.name}
                      </div>
                      <div className="small text-muted">{t.designation}</div>
                    </div>
                  </div>
                  <Stars value={t.rating} />
                  <div className="small text-muted my-2">
                    Experience: {t.experience}
                  </div>
                  <div className="mb-3">
                    {t.expertise.split(",").map((e) => (
                      <span className="chip" key={e}>
                        {e.trim()}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm w-100"
                    onClick={() => setSelected(t)}
                  >
                    View profile
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <FormModal
        show={!!selected}
        title="Trainer profile"
        onClose={() => setSelected(null)}
        hideFooter
      >
        {selected && (
          <>
            <div className="d-flex gap-3 align-items-center mb-3">
              <div className="trainer-avatar">{initialsOf(selected.name)}</div>
              <div>
                <h5 className="mb-0">{selected.name}</h5>
                <div className="text-muted">{selected.designation}</div>
                <Stars value={selected.rating} />
              </div>
            </div>

            <div className="info-grid mb-3">
              <Info label="Experience" value={selected.experience} />
              <Info label="Expertise" value={selected.expertise} />
              <Info label="Email" value={selected.email} />
              <Info label="Phone" value={selected.phone} />
              <Info
                label="Weekly sessions in this batch"
                value={sessionsOf(selected.id)}
              />
            </div>

            <div className="label small text-muted text-uppercase mb-1">
              Courses taught to you in this batch
            </div>
            <div className="mb-3">
              {coursesOf(selected.id).map((c) => (
                <span className="chip" key={c.id}>
                  {c.name}
                </span>
              ))}
              {coursesOf(selected.id).length === 0 && (
                <span className="small text-muted">
                  Sessions only, no course assigned.
                </span>
              )}
            </div>

            <a
              className="btn btn-primary btn-sm"
              href={`mailto:${selected.email}`}
            >
              <i className="bi bi-envelope me-1" /> Send email
            </a>
          </>
        )}
      </FormModal>
    </>
  );
}

/* ---------------- Page ---------------- */
export default function CourseManagement() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [batchCode, setBatchCode] = useState(null);
  const [tab, setTab] = useState("courses");
  const [syllabusCourseId, setSyllabusCourseId] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getEnrolledBatches(),
      getEnrolledCourses(),
      getSyllabus(),
      getTimetable(),
      getTrainers(),
    ])
      .then(([batches, courses, syllabus, timetable, trainers]) => {
        if (!active) return;
        setData({ batches, courses, syllabus, timetable, trainers });
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="alert alert-danger">Could not load courses: {error}</div>
    );
  }

  if (!data) {
    return (
      <div className="page-loading">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const {
    batches,
    courses: allCourses,
    syllabus: allSyllabus,
    timetable: allTimetable,
    trainers: allTrainers,
  } = data;

  if (batches.length === 0) {
    return (
      <>
        <PageHeader
          title="My Courses & Batches"
          subtitle="Your courses, batches, syllabus, timetable and trainers."
        />
        <div className="card">
          <EmptyState
            icon="bi-people"
            title="No batch enrollment"
            text="You are not enrolled in any batch yet. Contact the admissions office."
          />
        </div>
      </>
    );
  }

  // Which batch is open: the chosen one, or the only one the student has.
  const activeCode =
    batchCode || (batches.length === 1 ? batches[0].code : null);

  const selectBatch = (code) => {
    const list = allCourses.filter((c) => c.batchCode === code);
    const current = list.find((c) => c.status === "In Progress") || list[0];
    setSyllabusCourseId(current ? current.id : "");
    setTab("courses");
    setBatchCode(code);
  };

  // More than one batch and none chosen yet: ask first.
  if (!activeCode) {
    return (
      <BatchPicker
        batches={batches}
        courses={allCourses}
        onSelect={selectBatch}
      />
    );
  }

  const batch = batches.find((b) => b.code === activeCode);
  const courses = allCourses.filter((c) => c.batchCode === activeCode);
  const courseIds = courses.map((c) => c.id);
  const syllabus = allSyllabus.filter((s) => courseIds.includes(s.courseId));
  const timetable = allTimetable.filter((s) => s.batchCode === activeCode);

  // Trainers who teach a course or a session in this batch
  const trainerIds = new Set([
    ...courses.map((c) => c.trainerId),
    ...timetable.map((s) => s.trainerId),
  ]);
  const trainers = allTrainers.filter((t) => trainerIds.has(t.id));

  const trainerName = (id) =>
    allTrainers.find((t) => t.id === id)?.name || "Not assigned";

  // If the syllabus course does not belong to this batch, fall back to the first one
  const syllabusId = courseIds.includes(syllabusCourseId)
    ? syllabusCourseId
    : courseIds[0] || "";

  const openSyllabus = (courseId) => {
    setSyllabusCourseId(courseId);
    setTab("syllabus");
  };

  const tabsWithCounts = TABS.map((t) =>
    t.id === "courses"
      ? { ...t, count: courses.length }
      : t.id === "trainers"
        ? { ...t, count: trainers.length }
        : t,
  );

  return (
    <>
      <PageHeader
        title="My Courses & Batches"
        subtitle="Your courses, batch information, syllabus, timetable and trainers."
      />

      <MockDataBanner />

      <div className="batch-bar">
        <div>
          <div className="small text-muted">Selected batch</div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {batch.code} · {batch.programme}
          </div>
        </div>
        {batches.length > 1 && (
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={() => setBatchCode(null)}
          >
            <i className="bi bi-arrow-left-right me-1" /> Change batch
          </button>
        )}
      </div>

      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-journal-bookmark"
            label="Enrolled courses"
            value={courses.length}
            sub={`${courses.filter((c) => c.status === "Completed").length} completed`}
            color="primary"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-people"
            label="Batch"
            value={batch.code}
            sub={`${batch.strength} students`}
            color="navy"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-calendar-week"
            label="Weekly sessions"
            value={timetable.length}
            sub="In this batch"
            color="success"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-person-badge"
            label="Trainers"
            value={trainers.length}
            sub="In this batch"
            color="warning"
          />
        </div>
      </div>

      <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />

      <div key={activeCode}>
        {tab === "courses" && (
          <CoursesTab
            courses={courses}
            trainerName={trainerName}
            onViewSyllabus={openSyllabus}
          />
        )}
        {tab === "batch" && (
          <BatchTab batch={batch} courseCount={courses.length} />
        )}
        {tab === "syllabus" && (
          <SyllabusTab
            courses={courses}
            syllabus={syllabus}
            courseId={syllabusId}
            setCourseId={setSyllabusCourseId}
          />
        )}
        {tab === "timetable" && (
          <TimetableTab
            batchCode={activeCode}
            timetable={timetable}
            trainers={trainers}
            trainerName={trainerName}
          />
        )}
        {tab === "trainers" && (
          <TrainersTab
            trainers={trainers}
            courses={courses}
            timetable={timetable}
          />
        )}
      </div>
    </>
  );
}
