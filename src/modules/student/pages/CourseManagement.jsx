import { useEffect, useMemo, useState } from "react";

import PageHeader from "../components/layout/PageHeader";
import MockDataBanner from "../components/common/MockDataBanner";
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
  { id: "overview", label: "Course overview", icon: "bi-journal-bookmark" },
  { id: "batch", label: "Batch details", icon: "bi-people" },
  { id: "modules", label: "Course modules", icon: "bi-list-check" },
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

/* ---------------- Compact Batch Switcher + Bold Hero ---------------- */
function BatchHeroSection({
  batches,
  courses,
  batch,
  course,
  doneModules,
  totalModules,
  sessionsCount,
  trainersCount,
  trainerName,
  activeCode,
  onSelect,
}) {
  const [now] = useState(() => Date.now());
  const end = new Date(batch.endDate).getTime();
  const daysLeft = Math.max(0, Math.ceil((end - now) / 86400000));
  const progress = course ? course.progress : 0;

  return (
    <>
      <div className="batch-tabs-bar">
        <div className="batch-tabs-list" role="tablist" aria-label="Enrolled batches">
          {batches.map((b) => {
            const bCourse = courses.find((c) => c.batchCode === b.code);
            const isActive = b.code === activeCode;
            return (
              <button
                key={b.code}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelect(b.code)}
                className={`batch-tab-btn ${isActive ? "active" : ""}`}
              >
                <span className="batch-tab-dot" />
                <span className="batch-tab-code">{b.code}</span>
                <span className="batch-tab-sep">·</span>
                <span className="batch-tab-name">
                  {bCourse?.name || b.programme}
                </span>
              </button>
            );
          })}
        </div>

        <span className="small text-muted">
          {batches.length} active {batches.length === 1 ? "batch" : "batches"}
        </span>
      </div>

      <div className="batch-hero">
        <div className="batch-hero-grid">
          <div className="batch-hero-main">
            <div>
              <div className="batch-hero-badges">
                <span className="hero-pill">
                  <i className="bi bi-layers" />
                  {batch.code}
                </span>
                {course && <span className="hero-pill">{course.code}</span>}
                <span className="hero-pill status">
                  <i className="bi bi-check-circle-fill" />
                  {batch.status}
                </span>
              </div>

              <h2 className="batch-hero-title">
                {course?.name || batch.programme}
              </h2>
              <div className="batch-hero-sub">
                {batch.name} · Coordinator: {batch.coordinator}
                {course ? ` · Lead: ${trainerName(course.trainerId)}` : ""}
              </div>
            </div>

            <div className="hero-kpi-row">
              <div className="hero-kpi">
                <div className="hero-kpi-lbl">
                  <i className="bi bi-list-check" />
                  Modules
                </div>
                <div className="hero-kpi-val">
                  {doneModules}/{totalModules} Completed
                </div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-lbl">
                  <i className="bi bi-clock" />
                  Schedule
                </div>
                <div className="hero-kpi-val">{batch.timing}</div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-lbl">
                  <i className="bi bi-geo-alt" />
                  Mode &amp; Lab
                </div>
                <div className="hero-kpi-val">
                  {batch.mode.split(" ")[0]} · {batch.room.split(",")[0]}
                </div>
              </div>

              <div className="hero-kpi">
                <div className="hero-kpi-lbl">
                  <i className="bi bi-calendar-week" />
                  Weekly Load
                </div>
                <div className="hero-kpi-val">
                  {sessionsCount} Sessions · {trainersCount} Trainers
                </div>
              </div>
            </div>
          </div>

          <div className="hero-progress-panel">
            <ProgressRing
              value={progress}
              size={88}
              stroke={8}
              color="#8ec5f5"
              trackColor="rgba(255, 255, 255, 0.16)"
              label="Course"
            />
            <div className="hero-progress-meta">
              <strong>{daysLeft} days left</strong>
              <div>Ends {formatDate(batch.endDate)}</div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------------- Tab 1: Single Course Overview ---------------- */
function CourseOverviewTab({
  course,
  batch,
  units,
  trainerName,
  onOpenModules,
}) {
  if (!course) {
    return (
      <div className="card">
        <EmptyState
          icon="bi-journal-bookmark"
          title="No course linked"
          text="No course is mapped to this batch yet."
        />
      </div>
    );
  }

  const doneCount = units.filter((u) => u.status === "Completed").length;

  return (
    <div className="row g-3">
      <div className="col-lg-7">
        <div className="card course-hero h-100">
          <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <span className="course-code d-block">{course.code}</span>
              <span>{course.name}</span>
            </div>
            <StatusBadge status={course.status} />
          </div>
          <div className="card-body d-flex flex-column gap-3">
            {course.description && (
              <p className="text-muted mb-0">{course.description}</p>
            )}

            <div className="info-grid">
              <Info label="Batch" value={batch.code} />
              <Info label="Lead trainer" value={trainerName(course.trainerId)} />
              <Info label="Duration" value={course.duration} />
              <Info label="Mode" value={batch.mode} />
              <Info label="Start date" value={formatDate(course.startDate)} />
              <Info label="End date" value={formatDate(course.endDate)} />
            </div>

            <div className="mt-auto pt-2">
              <ProgressBar
                label="Overall course progress"
                value={course.progress}
                color={progressColor(course.progress)}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="col-lg-5">
        <div className="card h-100">
          <div className="card-header d-flex justify-content-between align-items-center gap-2">
            <span>
              Modules ({doneCount}/{units.length})
            </span>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={onOpenModules}
            >
              View syllabus
            </button>
          </div>
          <div className="card-body">
            {units.length === 0 ? (
              <EmptyState
                icon="bi-list-check"
                title="No modules published"
                text="Modules for this course will appear here."
              />
            ) : (
              <div className="module-mini-list">
                {units.map((u, idx) => (
                  <div className="module-mini-row" key={u.id}>
                    <div>
                      <div
                        className="fw-semibold small"
                        style={{ color: "var(--navy)" }}
                      >
                        {u.title}
                      </div>
                      <div className="small text-muted">
                        {u.topics.length} topics
                        {u.duration ? ` · ${u.duration}` : ""}
                        {u.trainerId ? ` · ${trainerName(u.trainerId)}` : ""}
                      </div>
                    </div>
                    <StatusBadge
                      status={u.status}
                      variant={
                        u.status === "Completed"
                          ? "success"
                          : u.status === "In Progress"
                            ? "primary"
                            : "neutral"
                      }
                    />
                    <span className="visually-hidden">Module {idx + 1}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Tab 2: Batch details ---------------- */
function BatchTab({ batch, course }) {
  const [now] = useState(() => Date.now());
  const start = new Date(batch.startDate).getTime();
  const end = new Date(batch.endDate).getTime();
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
              <Info
                label="Course"
                value={course ? `${course.name} (${course.code})` : batch.programme}
              />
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
              {batch.status} batch · {batch.strength} students
            </div>

            <div className="batch-timeline-bar">
              <div>
                <span>Started</span>
                <strong>{formatDate(batch.startDate)}</strong>
              </div>
              <div className="text-end">
                <span>Ends</span>
                <strong>{formatDate(batch.endDate)}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Tab 3: Course modules ---------------- */
function ModulesTab({ course, units, trainerName }) {
  const [open, setOpen] = useState(() => {
    const firstActive = units.find((u) => u.status !== "Completed");
    return firstActive ? firstActive.id : units[0]?.id || null;
  });

  const doneCount = units.filter((u) => u.status === "Completed").length;
  const percent = units.length
    ? Math.round((doneCount / units.length) * 100)
    : 0;

  return (
    <div className="card">
      <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span>
          Course modules{course ? ` · ${course.name}` : ""}
        </span>
        {course && <span className="course-code">{course.code}</span>}
      </div>
      <div className="card-body">
        {units.length === 0 ? (
          <EmptyState
            icon="bi-list-check"
            title="No modules available"
            text="The modules for this course have not been published yet."
          />
        ) : (
          <>
            <div className="mb-4">
              <ProgressBar
                label={`${doneCount} of ${units.length} modules completed`}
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
                    <div className="unit-title">
                      <div>{u.title}</div>
                      <div className="small fw-normal text-muted">
                        {u.topics.length} topics
                        {u.duration ? ` · ${u.duration}` : ""}
                        {u.trainerId ? ` · ${trainerName(u.trainerId)}` : ""}
                      </div>
                    </div>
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
  const [todayName] = useState(() =>
    new Date().toLocaleDateString("en-US", { weekday: "long" }),
  );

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
function TrainersTab({ trainers, units, timetable }) {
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

  const modulesOf = (id) => units.filter((u) => u.trainerId === id);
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
              Modules taught in this batch
            </div>
            <div className="mb-3">
              {modulesOf(selected.id).map((m) => (
                <span className="chip" key={m.id}>
                  {m.title}
                </span>
              ))}
              {modulesOf(selected.id).length === 0 && (
                <span className="small text-muted">
                  Lab / mentoring sessions only.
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
  const [tab, setTab] = useState("overview");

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
          subtitle="Your enrolled batch, course modules, timetable and trainers."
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

  const activeCode =
    batchCode && batches.some((b) => b.code === batchCode)
      ? batchCode
      : batches[0].code;

  const batch = batches.find((b) => b.code === activeCode);
  const course = allCourses.find((c) => c.batchCode === activeCode) || null;
  const units =
    allSyllabus.find((s) => s.courseId === course?.id)?.units || [];
  const timetable = allTimetable.filter((s) => s.batchCode === activeCode);

  const trainerIds = new Set([
    ...(course?.trainerId ? [course.trainerId] : []),
    ...units.map((u) => u.trainerId).filter(Boolean),
    ...timetable.map((s) => s.trainerId),
  ]);
  const trainers = allTrainers.filter((t) => trainerIds.has(t.id));

  const trainerName = (id) =>
    allTrainers.find((t) => t.id === id)?.name || "Not assigned";

  const doneModules = units.filter((u) => u.status === "Completed").length;

  const tabsWithCounts = TABS.map((t) =>
    t.id === "modules"
      ? { ...t, count: units.length }
      : t.id === "trainers"
        ? { ...t, count: trainers.length }
        : t,
  );

  return (
    <>
      <PageHeader
        title="My Courses & Batches"
        subtitle="Your batch details, course modules, timetable and trainers."
      />

      <MockDataBanner />

      <BatchHeroSection
        batches={batches}
        courses={allCourses}
        batch={batch}
        course={course}
        doneModules={doneModules}
        totalModules={units.length}
        sessionsCount={timetable.length}
        trainersCount={trainers.length}
        trainerName={trainerName}
        activeCode={activeCode}
        onSelect={setBatchCode}
      />

      <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />

      <div key={activeCode}>
        {tab === "overview" && (
          <CourseOverviewTab
            course={course}
            batch={batch}
            units={units}
            trainerName={trainerName}
            onOpenModules={() => setTab("modules")}
          />
        )}
        {tab === "batch" && <BatchTab batch={batch} course={course} />}
        {tab === "modules" && (
          <ModulesTab
            key={course?.id || activeCode}
            course={course}
            units={units}
            trainerName={trainerName}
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
            units={units}
            timetable={timetable}
          />
        )}
      </div>
    </>
  );
}
