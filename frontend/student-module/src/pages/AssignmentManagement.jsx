import { useEffect, useMemo, useState } from "react";

import PageHeader from "../components/layout/PageHeader";
import MockDataBanner from "../components/common/MockDataBanner";
import StatCard from "../components/common/StatCard";
import Tabs from "../components/common/Tabs";
import StatusBadge from "../components/common/StatusBadge";
import ProgressBar from "../components/common/ProgressBar";
import DataTable from "../components/common/DataTable";
import FormField from "../components/common/FormField";
import FormModal from "../components/common/FormModal";
import FileUpload from "../components/common/FileUpload";
import EmptyState from "../components/common/EmptyState";
import Toast from "../components/common/Toast";
import ProgressRing from "../components/charts/ProgressRing";
import BarChart from "../components/charts/BarChart";

import {
  getAssignments,
  submitAssignment,
  getOnlineTests,
  getQuizzes,
  submitQuiz,
  getMarksAndFeedback,
} from "../services/assignmentService";
import { daysUntil, formatDate, formatFileSize } from "../utils/formatters";
import { downloadCSV } from "../utils/downloads";

const TABS = [
  { id: "assignments", label: "Assignment list", icon: "bi-clipboard-check" },
  { id: "submission", label: "Assignment submission", icon: "bi-upload" },
  { id: "tests", label: "Online tests", icon: "bi-laptop" },
  { id: "quizzes", label: "Quiz participation", icon: "bi-patch-question" },
  { id: "marks", label: "Marks & feedback", icon: "bi-award" },
];

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/* ---------- helpers ---------- */
const pad = (n) => String(n).padStart(2, "0");

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function gradeOf(percent) {
  if (percent >= 90) return "A+";
  if (percent >= 80) return "A";
  if (percent >= 70) return "B+";
  if (percent >= 60) return "B";
  if (percent >= 50) return "C";
  return "D";
}

function gradeVariant(grade) {
  if (grade === "A+" || grade === "A") return "success";
  if (grade === "B+" || grade === "B") return "primary";
  return "warning";
}

const percentOf = (marks, max) => (max ? Math.round((marks / max) * 100) : 0);

// A pending item whose due date has passed is shown as Overdue
function effectiveStatus(a) {
  if (a.status === "Pending" && daysUntil(a.dueDate) < 0) return "Overdue";
  return a.status;
}

const canSubmit = (a) => a.status === "Pending" || a.status === "Overdue";

function dueLabel(dateString) {
  const d = daysUntil(dateString);
  if (d < 0) return `${Math.abs(d)} day${Math.abs(d) === 1 ? "" : "s"} overdue`;
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  return `Due in ${d} days`;
}

function Info({ label, value }) {
  return (
    <div className="info-item">
      <div className="label">{label}</div>
      <div className="value">{value ?? "-"}</div>
    </div>
  );
}

/* ---------------- Tab 1: Assignment list ---------------- */
function AssignmentsTab({ items, onSubmitClick }) {
  const [viewingId, setViewingId] = useState(null);
  const viewing = items.find((a) => a.id === viewingId);
  const courses = [...new Set(items.map((a) => a.course))];

  const columns = [
    {
      key: "title",
      label: "Assignment",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.title}
          </div>
          <div className="small text-muted">{r.course}</div>
        </div>
      ),
    },
    {
      key: "dueDate",
      label: "Due date",
      sortable: true,
      render: (r) => (
        <div>
          {formatDate(r.dueDate)}
          {canSubmit(r) && (
            <div className="small text-muted">{dueLabel(r.dueDate)}</div>
          )}
        </div>
      ),
    },
    { key: "maxMarks", label: "Max marks", sortable: true },
    {
      key: "marks",
      label: "Marks",
      render: (r) => (r.marks !== null ? `${r.marks}/${r.maxMarks}` : "-"),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <div className="card">
      <div className="card-header">Assignment list</div>
      <div className="card-body">
        <DataTable
          columns={columns}
          data={items}
          searchKeys={["title", "course"]}
          filters={[
            {
              key: "status",
              label: "Status",
              options: ["Pending", "Overdue", "Submitted", "Graded"],
            },
            { key: "course", label: "Course", options: courses },
          ]}
          pageSize={6}
          emptyTitle="No assignments"
          emptyText="No assignments match your search or filters."
          actions={(row) => (
            <div className="row-actions">
              <button
                type="button"
                className="action-btn"
                onClick={() => setViewingId(row.id)}
                aria-label="View"
              >
                <i className="bi bi-eye" />
              </button>
              {canSubmit(row) && (
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => onSubmitClick(row.id)}
                  aria-label="Submit"
                >
                  <i className="bi bi-upload" />
                </button>
              )}
            </div>
          )}
        />
      </div>

      <FormModal
        show={!!viewing}
        title="Assignment details"
        size="lg"
        onClose={() => setViewingId(null)}
        hideFooter
      >
        {viewing && (
          <>
            <h5 className="mb-1">{viewing.title}</h5>
            <div className="text-muted mb-3">{viewing.course}</div>
            <p>{viewing.description}</p>

            <div className="info-grid mb-3">
              <Info label="Due date" value={formatDate(viewing.dueDate)} />
              <Info label="Maximum marks" value={viewing.maxMarks} />
              <Info
                label="Submitted on"
                value={
                  viewing.submittedOn
                    ? formatDate(viewing.submittedOn)
                    : "Not submitted"
                }
              />
              <div className="info-item">
                <div className="label">Status</div>
                <div className="value">
                  <StatusBadge status={viewing.status} />
                </div>
              </div>
            </div>

            {viewing.status === "Graded" && (
              <div
                className="p-3 rounded mb-3"
                style={{ background: "var(--bg)" }}
              >
                <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                  Marks: {viewing.marks}/{viewing.maxMarks}
                </div>
                <div className="small text-muted">
                  Feedback: {viewing.feedback}
                </div>
              </div>
            )}

            {canSubmit(viewing) && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const id = viewing.id;
                  setViewingId(null);
                  onSubmitClick(id);
                }}
              >
                <i className="bi bi-upload me-1" /> Submit now
              </button>
            )}
          </>
        )}
      </FormModal>
    </div>
  );
}

/* ---------------- Tab 2: Assignment submission ---------------- */
function SubmissionTab({ items, selectedId, setSelectedId, onSubmit }) {
  const open = items.filter(canSubmit);
  const done = items
    .filter((a) => a.submittedOn)
    .sort((a, b) => b.submittedOn.localeCompare(a.submittedOn));
  const selected = open.find((a) => a.id === selectedId);

  const [files, setFiles] = useState([]);
  const [comments, setComments] = useState("");
  const [link, setLink] = useState("");
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState({});
  const [uploadKey, setUploadKey] = useState(0);
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!selected) errs.assignment = "Select an assignment to submit";
    if (!files[0]) errs.file = "Attach your work before submitting";
    if (link.trim() && !/^https?:\/\/\S+$/i.test(link.trim())) {
      errs.link = "Enter a valid link starting with http:// or https://";
    }
    if (!agree) errs.agree = "Please confirm the declaration";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    const ok = await onSubmit(selected.id, {
      fileName: files[0].name,
      fileSize: formatFileSize(files[0].size),
      comments: comments.trim(),
      link: link.trim(),
      late: selected.status === "Overdue",
    });
    setSaving(false);

    if (ok) {
      setFiles([]);
      setComments("");
      setLink("");
      setAgree(false);
      setErrors({});
      setUploadKey((k) => k + 1);
      setSelectedId("");
    }
  };

  return (
    <div className="row g-3">
      <div className="col-lg-7">
        <div className="card h-100">
          <div className="card-header">Submit an assignment</div>
          <div className="card-body">
            {open.length === 0 ? (
              <EmptyState
                icon="bi-check2-circle"
                title="Nothing to submit"
                text="You have no pending assignments."
              />
            ) : (
              <form onSubmit={submit} noValidate>
                <div className="mb-3">
                  <label className="form-label" htmlFor="assignmentSelect">
                    Assignment <span className="text-danger">*</span>
                  </label>
                  <select
                    id="assignmentSelect"
                    className={`form-select ${errors.assignment ? "is-invalid" : ""}`}
                    value={selected ? selected.id : ""}
                    onChange={(e) => {
                      setSelectedId(e.target.value);
                      setErrors({});
                    }}
                  >
                    <option value="">Select...</option>
                    {open.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title} ({a.status})
                      </option>
                    ))}
                  </select>
                  {errors.assignment && (
                    <div className="field-error">{errors.assignment}</div>
                  )}
                </div>

                {selected && (
                  <div
                    className="p-3 rounded mb-3"
                    style={{ background: "var(--bg)" }}
                  >
                    <div
                      className="fw-semibold"
                      style={{ color: "var(--navy)" }}
                    >
                      {selected.title}
                    </div>
                    <div className="small text-muted mb-2">
                      {selected.course} · {selected.maxMarks} marks ·{" "}
                      {dueLabel(selected.dueDate)}
                    </div>
                    <div className="small">{selected.description}</div>
                    {selected.status === "Overdue" && (
                      <div className="small text-danger mt-2">
                        <i className="bi bi-exclamation-triangle me-1" />
                        This assignment is overdue. It will be marked as a late
                        submission.
                      </div>
                    )}
                  </div>
                )}

                <div className="mb-3">
                  <FileUpload
                    key={uploadKey}
                    label="Your work *"
                    accept=".pdf,.zip,.doc,.docx,.py,.txt,.png,.jpg"
                    maxSizeMB={10}
                    hint="PDF, ZIP, DOCX, PY, TXT or image, up to 10 MB"
                    onFilesChange={setFiles}
                  />
                  {errors.file && (
                    <div className="field-error">{errors.file}</div>
                  )}
                </div>

                <FormField
                  className="mb-3"
                  label="Repository or demo link (optional)"
                  name="link"
                  placeholder="https://github.com/your-name/your-repo"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  error={errors.link}
                />

                <FormField
                  className="mb-3"
                  label="Notes for the trainer (optional)"
                  name="comments"
                  type="textarea"
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                />

                <div className="form-check mb-3">
                  <input
                    id="declaration"
                    type="checkbox"
                    className={`form-check-input ${errors.agree ? "is-invalid" : ""}`}
                    checked={agree}
                    onChange={(e) => setAgree(e.target.checked)}
                  />
                  <label className="form-check-label" htmlFor="declaration">
                    I confirm this is my own work.
                  </label>
                  {errors.agree && (
                    <div className="field-error">{errors.agree}</div>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  <i className="bi bi-send me-1" />{" "}
                  {saving ? "Submitting..." : "Submit assignment"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      <div className="col-lg-5">
        <div className="card h-100">
          <div className="card-header">My submissions</div>
          <div className="card-body">
            {done.length === 0 ? (
              <EmptyState
                icon="bi-inbox"
                title="No submissions yet"
                text="Submitted work appears here."
              />
            ) : (
              done.map((a) => (
                <div className="sub-item" key={a.id}>
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    <div
                      className="fw-semibold"
                      style={{ color: "var(--navy)" }}
                    >
                      {a.title}
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                  <div className="small text-muted">
                    Submitted {formatDate(a.submittedOn)}
                    {a.late ? " (late)" : ""}
                    {a.marks !== null
                      ? ` · ${a.marks}/${a.maxMarks} marks`
                      : ""}
                  </div>
                  {a.fileName && (
                    <div className="small text-muted">
                      <i className="bi bi-paperclip me-1" />
                      {a.fileName}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Tab 3: Online tests ---------------- */
function TestsTab({ tests, notify }) {
  const [viewingId, setViewingId] = useState(null);
  const viewing = tests.find((t) => t.id === viewingId);

  const upcoming = tests
    .filter((t) => t.status === "Upcoming")
    .sort((a, b) => a.date.localeCompare(b.date));

  const rows = tests.map((t) => ({
    ...t,
    percent: t.score !== null ? percentOf(t.score, t.maxMarks) : null,
  }));

  const countdown = (date) => {
    const d = daysUntil(date);
    if (d === 0) return "Today";
    if (d === 1) return "Tomorrow";
    return `In ${d} days`;
  };

  const columns = [
    {
      key: "title",
      label: "Test",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.title}
          </div>
          <div className="small text-muted">{r.course}</div>
        </div>
      ),
    },
    {
      key: "date",
      label: "Date",
      sortable: true,
      render: (r) => formatDate(r.date),
    },
    { key: "duration", label: "Duration", render: (r) => `${r.duration} min` },
    { key: "questions", label: "Questions" },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "score",
      label: "Score",
      sortable: true,
      render: (r) =>
        r.score !== null ? `${r.score}/${r.maxMarks} (${r.percent}%)` : "-",
    },
  ];

  return (
    <>
      <div className="mb-2 fw-semibold" style={{ color: "var(--navy)" }}>
        Upcoming tests
      </div>
      {upcoming.length === 0 ? (
        <div className="card mb-4">
          <EmptyState
            icon="bi-calendar2-check"
            title="No upcoming tests"
            text="Nothing is scheduled right now."
          />
        </div>
      ) : (
        <div className="row g-3 mb-4">
          {upcoming.map((t) => (
            <div className="col-md-6" key={t.id}>
              <div className="card test-card">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <div>
                      <div
                        className="fw-semibold"
                        style={{ color: "var(--navy)" }}
                      >
                        {t.title}
                      </div>
                      <div className="small text-muted">{t.course}</div>
                    </div>
                    <span className="test-countdown">{countdown(t.date)}</span>
                  </div>
                  <div className="test-facts mb-3">
                    <span>
                      <i className="bi bi-calendar3" />
                      {formatDate(t.date)}
                    </span>
                    <span>
                      <i className="bi bi-clock" />
                      {t.duration} min
                    </span>
                    <span>
                      <i className="bi bi-list-ol" />
                      {t.questions} questions
                    </span>
                    <span>
                      <i className="bi bi-trophy" />
                      {t.maxMarks} marks
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => setViewingId(t.id)}
                  >
                    View instructions
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <div className="card-header">All tests</div>
        <div className="card-body">
          <DataTable
            columns={columns}
            data={rows}
            searchKeys={["title", "course"]}
            filters={[
              {
                key: "status",
                label: "Status",
                options: ["Upcoming", "Completed"],
              },
            ]}
            pageSize={6}
            emptyTitle="No tests"
            emptyText="No tests match your search."
          />
        </div>
      </div>

      <FormModal
        show={!!viewing}
        title="Test instructions"
        onClose={() => setViewingId(null)}
        hideFooter
      >
        {viewing && (
          <>
            <h5 className="mb-1">{viewing.title}</h5>
            <div className="text-muted mb-3">{viewing.course}</div>

            <div className="info-grid mb-3">
              <Info label="Date" value={formatDate(viewing.date)} />
              <Info label="Duration" value={`${viewing.duration} minutes`} />
              <Info label="Questions" value={viewing.questions} />
              <Info label="Maximum marks" value={viewing.maxMarks} />
            </div>

            <ul className="rule-list mb-3">
              <li>The test can be started only on the scheduled date.</li>
              <li>You get one attempt. The timer cannot be paused.</li>
              <li>
                Use a stable internet connection and do not refresh the page.
              </li>
              <li>The test is submitted automatically when time runs out.</li>
            </ul>

            {daysUntil(viewing.date) === 0 ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setViewingId(null);
                  notify(
                    "The online test engine will be connected with the backend.",
                  );
                }}
              >
                Start test
              </button>
            ) : (
              <div className="small text-muted">
                <i className="bi bi-lock me-1" />
                This test opens on {formatDate(viewing.date)}.
              </div>
            )}
          </>
        )}
      </FormModal>
    </>
  );
}

/* ---------------- Tab 4: Quiz participation ---------------- */
function QuizTaker({ quiz, onFinish, onExit }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  const questions = quiz.questions;
  const q = questions[index];
  const answered = Object.keys(answers).length;
  const unanswered = questions.length - answered;

  const finish = async () => {
    setSaving(true);
    const score = questions.filter((x) => answers[x.id] === x.answer).length;
    const ok = await onFinish(quiz, answers, score);
    setSaving(false);
    setConfirm(false);
    if (ok) setResult({ score, total: questions.length });
  };

  /* ----- Result view ----- */
  if (result) {
    const percent = percentOf(result.score, result.total);
    return (
      <div className="card">
        <div className="card-header">Quiz result · {quiz.title}</div>
        <div className="card-body">
          <div className="quiz-result">
            <ProgressRing
              value={percent}
              size={130}
              stroke={12}
              color={percent >= 50 ? "#2e9e6b" : "#d9534f"}
            />
            <h4 className="mt-3 mb-1">
              You scored {result.score} out of {result.total}
            </h4>
            <div className="text-muted">
              Grade {gradeOf(percent)}. This result was added to Marks &
              feedback.
            </div>
          </div>

          <div className="fw-semibold mb-2" style={{ color: "var(--navy)" }}>
            Answer review
          </div>
          {questions.map((x, i) => {
            const mine = answers[x.id];
            const ok = mine === x.answer;
            return (
              <div className={`review-item ${ok ? "ok" : "bad"}`} key={x.id}>
                <div className="fw-semibold mb-1">
                  {i + 1}. {x.text}
                </div>
                <div className="small">
                  Your answer:{" "}
                  <strong className={ok ? "text-success" : "text-danger"}>
                    {mine !== undefined ? x.options[mine] : "Not answered"}
                  </strong>
                </div>
                {!ok && (
                  <div className="small">
                    Correct answer:{" "}
                    <strong className="text-success">
                      {x.options[x.answer]}
                    </strong>
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            className="btn btn-primary mt-2"
            onClick={onExit}
          >
            Back to quizzes
          </button>
        </div>
      </div>
    );
  }

  /* ----- Question view ----- */
  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span>{quiz.title}</span>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          onClick={onExit}
        >
          Exit quiz
        </button>
      </div>
      <div className="card-body">
        <div className="mb-3">
          <ProgressBar
            label={`Question ${index + 1} of ${questions.length} · ${answered} answered`}
            value={percentOf(answered, questions.length)}
            showValue={false}
          />
        </div>

        <div className="quiz-question">{q.text}</div>

        {q.options.map((opt, i) => (
          <button
            type="button"
            key={opt}
            className={`quiz-option ${answers[q.id] === i ? "selected" : ""}`}
            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: i }))}
          >
            <span className="quiz-letter">{LETTERS[i]}</span>
            <span>{opt}</span>
          </button>
        ))}

        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mt-4">
          <div className="quiz-dots">
            {questions.map((x, i) => (
              <button
                type="button"
                key={x.id}
                className={`quiz-dot ${i === index ? "current" : answers[x.id] !== undefined ? "answered" : ""}`}
                onClick={() => setIndex(i)}
                aria-label={`Go to question ${i + 1}`}
              >
                {i + 1}
              </button>
            ))}
          </div>

          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary"
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
            >
              Previous
            </button>
            {index < questions.length - 1 ? (
              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={() => setIndex(index + 1)}
              >
                Next
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setConfirm(true)}
            >
              Submit quiz
            </button>
          </div>
        </div>
      </div>

      <FormModal
        show={confirm}
        title="Submit quiz?"
        size="sm"
        onClose={() => setConfirm(false)}
        onSubmit={finish}
        submitLabel={saving ? "Submitting..." : "Yes, submit"}
      >
        <p className="mb-0">
          {unanswered > 0
            ? `You have ${unanswered} unanswered question${unanswered === 1 ? "" : "s"}. They will be marked wrong.`
            : "You have answered every question."}{" "}
          You cannot retake this quiz after submitting.
        </p>
      </FormModal>
    </div>
  );
}

function QuizzesTab({ quizzes, onFinish }) {
  const [activeId, setActiveId] = useState(null);
  const active = quizzes.find((q) => q.id === activeId);

  if (active) {
    return (
      <QuizTaker
        quiz={active}
        onFinish={onFinish}
        onExit={() => setActiveId(null)}
      />
    );
  }

  return (
    <div className="row g-3">
      {quizzes.map((q) => {
        const total = q.questions.length || q.totalQuestions || 0;
        const done = q.status === "Completed";
        return (
          <div className="col-md-6 col-xl-4" key={q.id}>
            <div className="card test-card">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                  <div>
                    <div
                      className="fw-semibold"
                      style={{ color: "var(--navy)" }}
                    >
                      {q.title}
                    </div>
                    <div className="small text-muted">{q.course}</div>
                  </div>
                  <StatusBadge status={q.status} />
                </div>

                <div className="test-facts mb-3">
                  <span>
                    <i className="bi bi-list-ol" />
                    {total} questions
                  </span>
                  {done && (
                    <span>
                      <i className="bi bi-trophy" />
                      Score {q.score}/{total}
                    </span>
                  )}
                </div>

                {done ? (
                  <ProgressBar
                    label="Result"
                    value={percentOf(q.score, total)}
                    color="success"
                  />
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setActiveId(q.id)}
                  >
                    <i className="bi bi-play-fill me-1" /> Start quiz
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- Tab 5: Marks & feedback ---------------- */
function MarksTab({ marks }) {
  const [viewingId, setViewingId] = useState(null);

  const rows = useMemo(
    () => marks.map((m) => ({ ...m, percent: percentOf(m.marks, m.maxMarks) })),
    [marks],
  );
  const viewing = rows.find((r) => r.id === viewingId);
  const courses = [...new Set(rows.map((r) => r.course))];

  const average = rows.length
    ? Math.round(rows.reduce((s, r) => s + r.percent, 0) / rows.length)
    : 0;
  const best = rows.reduce(
    (b, r) => (r.percent > (b?.percent ?? -1) ? r : b),
    null,
  );

  const byType = ["Assignment", "Test", "Quiz"]
    .map((type) => {
      const list = rows.filter((r) => r.type === type);
      return {
        label: type,
        value: list.length
          ? Math.round(list.reduce((s, r) => s + r.percent, 0) / list.length)
          : 0,
      };
    })
    .filter((d) => d.value > 0);

  const columns = [
    {
      key: "title",
      label: "Item",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.title}
          </div>
          <div className="small text-muted">{r.course}</div>
        </div>
      ),
    },
    { key: "type", label: "Type", sortable: true },
    {
      key: "marks",
      label: "Marks",
      sortable: true,
      render: (r) => `${r.marks}/${r.maxMarks}`,
    },
    {
      key: "percent",
      label: "Percent",
      sortable: true,
      render: (r) => `${r.percent}%`,
    },
    {
      key: "grade",
      label: "Grade",
      render: (r) => (
        <StatusBadge status={r.grade} variant={gradeVariant(r.grade)} />
      ),
    },
    {
      key: "date",
      label: "Date",
      sortable: true,
      render: (r) => formatDate(r.date),
    },
  ];

  const exportCsv = () =>
    downloadCSV("marks-and-feedback.csv", rows, [
      { key: "title", label: "Item" },
      { key: "type", label: "Type" },
      { key: "course", label: "Course" },
      { key: "marks", label: "Marks" },
      { key: "maxMarks", label: "Maximum" },
      { key: "percent", label: "Percent" },
      { key: "grade", label: "Grade" },
      { key: "feedback", label: "Feedback" },
      { key: "evaluatedBy", label: "Evaluated by" },
      { key: "date", label: "Date" },
    ]);

  return (
    <>
      <div className="row g-3 mb-3">
        <div className="col-lg-4">
          <div className="card h-100">
            <div className="card-header">Average by type</div>
            <div className="card-body">
              {byType.length === 0 ? (
                <EmptyState
                  icon="bi-bar-chart"
                  title="No marks yet"
                  text="Results appear after evaluation."
                />
              ) : (
                <BarChart data={byType} max={100} suffix="%" height={190} />
              )}
            </div>
          </div>
        </div>
        <div className="col-lg-8">
          <div className="row g-3">
            <div className="col-md-4">
              <StatCard
                icon="bi-percent"
                label="Average score"
                value={`${average}%`}
                sub={`Grade ${gradeOf(average)}`}
                color="primary"
              />
            </div>
            <div className="col-md-4">
              <StatCard
                icon="bi-trophy"
                label="Best result"
                value={best ? `${best.percent}%` : "-"}
                sub={best ? best.title : ""}
                color="success"
              />
            </div>
            <div className="col-md-4">
              <StatCard
                icon="bi-journal-check"
                label="Evaluated items"
                value={rows.length}
                sub="Assignments, tests, quizzes"
                color="navy"
              />
            </div>
            <div className="col-12">
              <div className="card">
                <div className="card-body">
                  <ProgressBar
                    label="Overall performance across all evaluated work"
                    value={average}
                    color={
                      average >= 75
                        ? "success"
                        : average >= 50
                          ? "primary"
                          : "warning"
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">Marks & feedback</div>
        <div className="card-body">
          <DataTable
            columns={columns}
            data={rows}
            searchKeys={["title", "course", "feedback"]}
            filters={[
              {
                key: "type",
                label: "Type",
                options: ["Assignment", "Test", "Quiz"],
              },
              { key: "course", label: "Course", options: courses },
            ]}
            pageSize={8}
            emptyTitle="No results"
            emptyText="No marks match your filters."
            toolbar={
              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={exportCsv}
              >
                <i className="bi bi-download me-1" /> Export CSV
              </button>
            }
            actions={(row) => (
              <div className="row-actions">
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => setViewingId(row.id)}
                  aria-label="View feedback"
                >
                  <i className="bi bi-chat-left-text" />
                </button>
              </div>
            )}
          />
        </div>
      </div>

      <FormModal
        show={!!viewing}
        title="Marks and feedback"
        onClose={() => setViewingId(null)}
        hideFooter
      >
        {viewing && (
          <>
            <h5 className="mb-1">{viewing.title}</h5>
            <div className="text-muted mb-3">{viewing.course}</div>
            <div className="info-grid mb-3">
              <Info label="Type" value={viewing.type} />
              <Info
                label="Marks"
                value={`${viewing.marks}/${viewing.maxMarks} (${viewing.percent}%)`}
              />
              <div className="info-item">
                <div className="label">Grade</div>
                <div className="value">
                  <StatusBadge
                    status={viewing.grade}
                    variant={gradeVariant(viewing.grade)}
                  />
                </div>
              </div>
              <Info label="Evaluated by" value={viewing.evaluatedBy} />
              <Info label="Date" value={formatDate(viewing.date)} />
            </div>
            <div className="p-3 rounded" style={{ background: "var(--bg)" }}>
              <div className="small text-muted text-uppercase mb-1">
                Trainer feedback
              </div>
              <div>{viewing.feedback || "No feedback provided."}</div>
            </div>
          </>
        )}
      </FormModal>
    </>
  );
}

/* ---------------- Page ---------------- */
export default function AssignmentManagement() {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [assignments, setAssignments] = useState([]);
  const [tests, setTests] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [marks, setMarks] = useState([]);
  const [tab, setTab] = useState("assignments");
  const [selectedId, setSelectedId] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getAssignments(),
      getOnlineTests(),
      getQuizzes(),
      getMarksAndFeedback(),
    ])
      .then(([a, t, q, m]) => {
        if (!active) return;
        setAssignments(a);
        setTests(t);
        setQuizzes(q);
        setMarks(m);
        setLoaded(true);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

  // Assignments with Overdue worked out from today's date
  const items = useMemo(
    () => assignments.map((a) => ({ ...a, status: effectiveStatus(a) })),
    [assignments],
  );

  const handleSubmitAssignment = async (id, payload) => {
    try {
      await submitAssignment(id, payload);
      setAssignments((prev) =>
        prev.map((a) =>
          a.id === id
            ? {
                ...a,
                status: "Submitted",
                submittedOn: todayISO(),
                fileName: payload.fileName,
                late: payload.late,
              }
            : a,
        ),
      );
      setToast("Assignment submitted successfully");
      return true;
    } catch (err) {
      setToast(`Could not submit: ${err.message}`);
      return false;
    }
  };

  const handleFinishQuiz = async (quiz, answers, score) => {
    try {
      await submitQuiz(quiz.id, answers);
      const total = quiz.questions.length;
      const percent = percentOf(score, total);

      setQuizzes((prev) =>
        prev.map((q) =>
          q.id === quiz.id
            ? { ...q, status: "Completed", score, totalQuestions: total }
            : q,
        ),
      );
      setMarks((prev) => [
        {
          id: `quiz-${quiz.id}-${Date.now()}`,
          title: quiz.title,
          type: "Quiz",
          course: quiz.course,
          marks: score,
          maxMarks: total,
          grade: gradeOf(percent),
          feedback: `Auto-graded: ${score} of ${total} answers correct.`,
          evaluatedBy: "Auto-graded",
          date: todayISO(),
        },
        ...prev,
      ]);
      return true;
    } catch (err) {
      setToast(`Could not submit quiz: ${err.message}`);
      return false;
    }
  };

  const goToSubmission = (id) => {
    setSelectedId(id);
    setTab("submission");
  };

  if (error) {
    return (
      <div className="alert alert-danger">
        Could not load assignments: {error}
      </div>
    );
  }

  if (!loaded) {
    return (
      <div className="page-loading">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const pendingItems = items.filter(canSubmit);
  const overdueCount = items.filter((a) => a.status === "Overdue").length;
  const doneCount = items.filter(
    (a) => a.status === "Submitted" || a.status === "Graded",
  ).length;
  const upcomingTests = tests.filter((t) => t.status === "Upcoming");
  const average = marks.length
    ? Math.round(
        marks.reduce((s, m) => s + percentOf(m.marks, m.maxMarks), 0) /
          marks.length,
      )
    : 0;

  const tabsWithCounts = TABS.map((t) => {
    if (t.id === "assignments") return { ...t, count: items.length };
    if (t.id === "tests") return { ...t, count: tests.length };
    if (t.id === "quizzes") return { ...t, count: quizzes.length };
    if (t.id === "marks") return { ...t, count: marks.length };
    return t;
  });

  return (
    <>
      <PageHeader
        title="Assignments & Assessments"
        subtitle="Assignments, submissions, online tests, quizzes, marks and feedback."
      />

      <MockDataBanner />

      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-clipboard-check"
            label="Pending assignments"
            value={pendingItems.length}
            sub={overdueCount ? `${overdueCount} overdue` : "None overdue"}
            color={overdueCount ? "danger" : "warning"}
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-check2-circle"
            label="Submitted"
            value={doneCount}
            sub={`of ${items.length} assignments`}
            color="success"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-percent"
            label="Average score"
            value={`${average}%`}
            sub={`Grade ${gradeOf(average)}`}
            color="primary"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-laptop"
            label="Upcoming tests"
            value={upcomingTests.length}
            sub={
              upcomingTests[0]
                ? `Next: ${formatDate(upcomingTests[0].date)}`
                : "Nothing scheduled"
            }
            color="navy"
          />
        </div>
      </div>

      <Tabs tabs={tabsWithCounts} active={tab} onChange={setTab} />

      {tab === "assignments" && (
        <AssignmentsTab items={items} onSubmitClick={goToSubmission} />
      )}
      {tab === "submission" && (
        <SubmissionTab
          items={items}
          selectedId={selectedId}
          setSelectedId={setSelectedId}
          onSubmit={handleSubmitAssignment}
        />
      )}
      {tab === "tests" && <TestsTab tests={tests} notify={setToast} />}
      {tab === "quizzes" && (
        <QuizzesTab quizzes={quizzes} onFinish={handleFinishQuiz} />
      )}
      {tab === "marks" && <MarksTab marks={marks} />}

      <Toast message={toast} onClose={() => setToast("")} />
    </>
  );
}
