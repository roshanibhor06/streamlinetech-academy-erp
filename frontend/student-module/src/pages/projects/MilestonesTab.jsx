import { useState } from "react";

import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import StatusBadge from "../../components/common/StatusBadge";
import ProgressBar from "../../components/common/ProgressBar";
import EmptyState from "../../components/common/EmptyState";

import { validate, required, minLength } from "../../utils/validators";
import { formatDate, daysUntil } from "../../utils/formatters";

const EMPTY = { title: "", dueDate: "", progress: "0" };

const statusFor = (progress) =>
  progress >= 100 ? "Completed" : progress > 0 ? "In Progress" : "Pending";

export default function MilestonesTab({
  project,
  milestones,
  onSave,
  onDelete,
  locked,
}) {
  const [modal, setModal] = useState({ show: false, editing: null });
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [toDelete, setToDelete] = useState(null);

  const sorted = [...milestones].sort((a, b) =>
    a.dueDate.localeCompare(b.dueDate),
  );
  const done = milestones.filter((m) => m.status === "Completed").length;
  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const close = () => setModal({ show: false, editing: null });

  const rules = {
    title: [required("Milestone title"), minLength(5, "Milestone title")],
    dueDate: [
      required("Due date"),
      (v) =>
        v && (v < project.startDate || v > project.endDate)
          ? `Due date must be within the project period (${formatDate(project.startDate)} to ${formatDate(project.endDate)})`
          : "",
    ],
    progress: [
      required("Progress"),
      (v) =>
        Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 100
          ? ""
          : "Enter a whole number from 0 to 100",
    ],
  };

  const openAdd = () => {
    setForm(EMPTY);
    setErrors({});
    setModal({ show: true, editing: null });
  };

  const openEdit = (m) => {
    setForm({
      title: m.title,
      dueDate: m.dueDate,
      progress: String(m.progress),
    });
    setErrors({});
    setModal({ show: true, editing: m });
  };

  const submit = async () => {
    const errs = validate(form, rules);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const progress = Number(form.progress);
    const record = {
      title: form.title.trim(),
      dueDate: form.dueDate,
      progress,
      status: statusFor(progress),
    };

    const ok = modal.editing
      ? await onSave({ ...modal.editing, ...record }, false)
      : await onSave(
          { id: `ms${Date.now()}`, projectId: project.id, ...record },
          true,
        );
    if (ok) close();
  };

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>
          Milestones · {done} of {milestones.length} completed
        </span>
        {!locked && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={openAdd}
          >
            <i className="bi bi-plus-lg me-1" /> Add milestone
          </button>
        )}
      </div>
      <div className="card-body">
        {sorted.length === 0 ? (
          <EmptyState
            icon="bi-flag"
            title="No milestones"
            text="Add milestones to monitor delivery."
          />
        ) : (
          sorted.map((m) => {
            const days = daysUntil(m.dueDate);
            const late = m.status !== "Completed" && days < 0;
            return (
              <div className="ms-item" key={m.id}>
                <div className="round-icon">
                  <i
                    className={`bi ${m.status === "Completed" ? "bi-check-lg" : "bi-flag"}`}
                  />
                </div>
                <div className="flex-grow-1">
                  <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                    <div>
                      <div
                        className="fw-semibold"
                        style={{ color: "var(--navy)" }}
                      >
                        {m.title}
                      </div>
                      <div
                        className={`small ${late ? "text-danger fw-semibold" : "text-muted"}`}
                      >
                        Due {formatDate(m.dueDate)}
                        {late
                          ? ` · ${Math.abs(days)} days overdue`
                          : m.status !== "Completed"
                            ? ` · in ${days} days`
                            : ""}
                      </div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <StatusBadge status={m.status} />
                      {!locked && (
                        <>
                          <button
                            type="button"
                            className="action-btn"
                            onClick={() => openEdit(m)}
                            aria-label="Edit"
                          >
                            <i className="bi bi-pencil" />
                          </button>
                          <button
                            type="button"
                            className="action-btn danger"
                            onClick={() => setToDelete(m)}
                            aria-label="Delete"
                          >
                            <i className="bi bi-trash" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="mt-2">
                    <ProgressBar
                      value={m.progress}
                      height={7}
                      color={
                        m.status === "Completed"
                          ? "success"
                          : late
                            ? "danger"
                            : "primary"
                      }
                    />
                  </div>
                </div>
              </div>
            );
          })
        )}
        {locked && (
          <div className="small text-muted mt-3">
            The project is submitted, so milestones are locked.
          </div>
        )}
      </div>

      <FormModal
        show={modal.show}
        title={modal.editing ? "Edit milestone" : "Add milestone"}
        onClose={close}
        onSubmit={submit}
        submitLabel={modal.editing ? "Save changes" : "Add milestone"}
      >
        <div className="row g-3">
          <FormField
            className="col-12"
            label="Milestone title"
            name="title"
            required
            value={form.title}
            onChange={onChange}
            error={errors.title}
          />
          <FormField
            className="col-md-6"
            label="Due date"
            name="dueDate"
            type="date"
            required
            value={form.dueDate}
            onChange={onChange}
            error={errors.dueDate}
          />
          <FormField
            className="col-md-6"
            label="Progress (%)"
            name="progress"
            type="number"
            required
            value={form.progress}
            onChange={onChange}
            error={errors.progress}
          />
          <div className="col-12 small text-muted">
            Status is set automatically: 0% is Pending, 1 to 99% is In Progress,
            100% is Completed.
          </div>
        </div>
      </FormModal>

      <ConfirmModal
        show={!!toDelete}
        title="Delete this milestone?"
        message={toDelete ? `"${toDelete.title}" will be removed.` : ""}
        onConfirm={() => {
          onDelete(toDelete.id);
          setToDelete(null);
        }}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
