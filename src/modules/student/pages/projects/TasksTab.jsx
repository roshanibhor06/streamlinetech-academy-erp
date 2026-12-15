import { useState } from "react";

import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import StatusBadge from "../../components/common/StatusBadge";

import { validate, required, minLength } from "../../utils/validators";
import { formatDate } from "../../utils/formatters";
import {
  PRIORITIES,
  PRIORITY_VARIANT,
  TASK_STATUSES,
  todayISO,
} from "../../utils/projectHelpers";

const EMPTY = { title: "", assignee: "", priority: "", dueDate: "" };

export default function TasksTab({
  project,
  team,
  tasks,
  onSave,
  onDelete,
  onMove,
  locked,
}) {
  const [filter, setFilter] = useState("");
  const [modal, setModal] = useState({ show: false, editing: null });
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [toDelete, setToDelete] = useState(null);

  const today = todayISO();
  const nameOf = (id) => team.find((m) => m.id === id)?.name || "Unassigned";
  const visible = tasks.filter((t) => !filter || t.assigneeId === filter);
  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const close = () => setModal({ show: false, editing: null });

  const rules = {
    title: [required("Task title"), minLength(5, "Task title")],
    assignee: [required("Assignee")],
    priority: [required("Priority")],
    dueDate: [
      required("Due date"),
      (v) =>
        v && (v < project.startDate || v > project.endDate)
          ? `Due date must be within the project period (${formatDate(project.startDate)} to ${formatDate(project.endDate)})`
          : "",
    ],
  };

  const openAdd = () => {
    setForm(EMPTY);
    setErrors({});
    setModal({ show: true, editing: null });
  };

  const openEdit = (t) => {
    setForm({
      title: t.title,
      assignee: nameOf(t.assigneeId),
      priority: t.priority,
      dueDate: t.dueDate,
    });
    setErrors({});
    setModal({ show: true, editing: t });
  };

  const submit = async () => {
    const errs = validate(form, rules);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const person = team.find((m) => m.name === form.assignee);
    const record = {
      title: form.title.trim(),
      assigneeId: person.id,
      priority: form.priority,
      dueDate: form.dueDate,
    };

    const ok = modal.editing
      ? await onSave({ ...modal.editing, ...record }, false)
      : await onSave(
          {
            id: `tk${Date.now()}`,
            projectId: project.id,
            status: "Pending",
            ...record,
          },
          true,
        );
    if (ok) close();
  };

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span>Task board · {tasks.length} tasks</span>
        <div className="d-flex gap-2">
          <select
            className="form-select form-select-sm"
            style={{ width: "auto" }}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Assignee: All</option>
            {team.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          {!locked && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={openAdd}
            >
              <i className="bi bi-plus-lg me-1" /> Add task
            </button>
          )}
        </div>
      </div>
      <div className="card-body">
        <div className="kanban">
          {TASK_STATUSES.map((status, idx) => {
            const col = visible
              .filter((t) => t.status === status)
              .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
            return (
              <div className="kanban-col" key={status}>
                <div className="kanban-head">
                  <span>{status}</span>
                  <span className="count">{col.length}</span>
                </div>
                {col.length === 0 && (
                  <div className="small text-muted text-center py-3">
                    No tasks
                  </div>
                )}
                {col.map((t) => {
                  const late = status !== "Completed" && t.dueDate < today;
                  return (
                    <div
                      className={`task-card ${t.priority.toLowerCase()}`}
                      key={t.id}
                    >
                      <div className="d-flex justify-content-between gap-2">
                        <div className="task-title">{t.title}</div>
                        <StatusBadge
                          status={t.priority}
                          variant={PRIORITY_VARIANT[t.priority]}
                        />
                      </div>
                      <div className="task-meta">
                        <i className="bi bi-person me-1" />
                        {nameOf(t.assigneeId)}
                      </div>
                      <div className={`task-meta ${late ? "late" : ""}`}>
                        <i className="bi bi-calendar3 me-1" />
                        {formatDate(t.dueDate)}
                        {late ? " · Overdue" : ""}
                      </div>
                      {!locked && (
                        <div className="task-actions">
                          {idx > 0 && (
                            <button
                              type="button"
                              className="action-btn"
                              title={`Move to ${TASK_STATUSES[idx - 1]}`}
                              onClick={() =>
                                onMove(t.id, TASK_STATUSES[idx - 1])
                              }
                            >
                              <i className="bi bi-arrow-left" />
                            </button>
                          )}
                          {idx < TASK_STATUSES.length - 1 && (
                            <button
                              type="button"
                              className="action-btn"
                              title={`Move to ${TASK_STATUSES[idx + 1]}`}
                              onClick={() =>
                                onMove(t.id, TASK_STATUSES[idx + 1])
                              }
                            >
                              <i className="bi bi-arrow-right" />
                            </button>
                          )}
                          <span className="spacer" />
                          <button
                            type="button"
                            className="action-btn"
                            onClick={() => openEdit(t)}
                            aria-label="Edit"
                          >
                            <i className="bi bi-pencil" />
                          </button>
                          <button
                            type="button"
                            className="action-btn danger"
                            onClick={() => setToDelete(t)}
                            aria-label="Delete"
                          >
                            <i className="bi bi-trash" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        {locked && (
          <div className="small text-muted mt-3">
            The project is submitted, so tasks are locked.
          </div>
        )}
      </div>

      <FormModal
        show={modal.show}
        title={modal.editing ? "Edit task" : "Add task"}
        onClose={close}
        onSubmit={submit}
        submitLabel={modal.editing ? "Save changes" : "Add task"}
      >
        <div className="row g-3">
          <FormField
            className="col-12"
            label="Task title"
            name="title"
            required
            value={form.title}
            onChange={onChange}
            error={errors.title}
          />
          <FormField
            className="col-md-6"
            label="Assign to"
            name="assignee"
            type="select"
            required
            options={team.map((m) => m.name)}
            value={form.assignee}
            onChange={onChange}
            error={errors.assignee}
          />
          <FormField
            className="col-md-6"
            label="Priority"
            name="priority"
            type="select"
            required
            options={PRIORITIES}
            value={form.priority}
            onChange={onChange}
            error={errors.priority}
          />
          <FormField
            className="col-12"
            label="Due date"
            name="dueDate"
            type="date"
            required
            value={form.dueDate}
            onChange={onChange}
            error={errors.dueDate}
          />
        </div>
      </FormModal>

      <ConfirmModal
        show={!!toDelete}
        title="Delete this task?"
        message={
          toDelete ? `"${toDelete.title}" will be removed from the board.` : ""
        }
        onConfirm={() => {
          onDelete(toDelete.id);
          setToDelete(null);
        }}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
