import { useState } from "react";

import StatusBadge from "../../components/common/StatusBadge";
import FormField from "../../components/common/FormField";

import { formatDate } from "../../utils/formatters";
import {
  isSubmitted,
  REVIEW_VARIANT,
  todayISO,
} from "../../utils/projectHelpers";

export default function ReviewTab({ project, notes, onAddNote, authorName }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const { review } = project;

  const steps = [
    { label: "Submitted", icon: "bi-send", done: isSubmitted(project) },
    {
      label: "Trainer feedback received",
      icon: "bi-chat-square-text",
      done: !!review.reviewedOn,
    },
    {
      label: "Approved",
      icon: "bi-patch-check",
      done: review.status === "Approved",
    },
  ];

  const send = (e) => {
    e.preventDefault();
    if (text.trim().length < 5) return setError("Write at least 5 characters");
    onAddNote({
      id: Date.now(),
      projectId: project.id,
      author: authorName,
      text: text.trim(),
      date: todayISO(),
    });
    setText("");
    setError("");
  };

  return (
    <div className="row g-3">
      <div className="col-lg-7">
        <div className="card h-100">
          <div className="card-header">Trainer review</div>
          <div className="card-body">
            <div className="review-steps">
              {steps.map((s) => (
                <div
                  className={`review-step ${s.done ? "done" : ""}`}
                  key={s.label}
                >
                  <i
                    className={`bi ${s.done ? "bi-check-circle-fill" : s.icon}`}
                  />
                  <span>{s.label}</span>
                </div>
              ))}
            </div>

            <div className="d-flex justify-content-between align-items-center mb-2">
              <div>
                <div className="small text-muted text-uppercase">
                  Review status
                </div>
                <StatusBadge
                  status={review.status}
                  variant={REVIEW_VARIANT[review.status]}
                />
              </div>
              <div className="text-end">
                <div className="small text-muted text-uppercase">Trainer</div>
                <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                  {project.trainer}
                </div>
              </div>
            </div>

            {review.status === "Changes Requested" && (
              <div className="alert alert-warning small">
                The trainer asked for changes. Update your work and respond
                below.
              </div>
            )}

            <div
              className="p-3 rounded mt-3"
              style={{ background: "var(--bg)" }}
            >
              <div className="small text-muted text-uppercase mb-1">
                Feedback
                {review.reviewedOn ? ` · ${formatDate(review.reviewedOn)}` : ""}
              </div>
              <div>
                {review.feedback ||
                  "No feedback yet. Feedback appears here after the trainer reviews your project."}
              </div>
            </div>

            <div className="small text-muted mt-3">
              Approval is given by your trainer. Students cannot approve their
              own projects.
            </div>
          </div>
        </div>
      </div>

      <div className="col-lg-5">
        <div className="card h-100">
          <div className="card-header">Your responses</div>
          <div className="card-body">
            <form onSubmit={send} noValidate>
              <FormField
                label="Reply to the trainer"
                name="reply"
                type="textarea"
                placeholder="Explain what you changed or ask a question"
                value={text}
                onChange={(e) => setText(e.target.value)}
                error={error}
              />
              <button type="submit" className="btn btn-primary btn-sm mt-2">
                <i className="bi bi-send me-1" /> Send response
              </button>
            </form>

            <div className="mt-3">
              {notes.length === 0 ? (
                <div className="small text-muted">No responses yet.</div>
              ) : (
                notes.map((n) => (
                  <div className="sub-item" key={n.id}>
                    <div
                      className="small fw-semibold"
                      style={{ color: "var(--navy)" }}
                    >
                      {n.author} · {formatDate(n.date)}
                    </div>
                    <div className="small">{n.text}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
