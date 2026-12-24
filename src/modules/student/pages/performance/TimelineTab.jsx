import { useState } from "react";

import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import EmptyState from "../../components/common/EmptyState";

import { formatDate } from "../../utils/formatters";
import { validate, required, minLength } from "../../utils/validators";
import { todayISO } from "../../utils/projectHelpers";

const TYPE_ICONS = {
  Achievement: "bi-award",
  Learning: "bi-book",
  Project: "bi-diagram-3",
  Other: "bi-star",
};
const EMPTY = { title: "", date: "", type: "", detail: "" };

export default function TimelineTab({ events, setEvents, studentId, notify }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [toDelete, setToDelete] = useState(null);

  const storageKey = `skillbridge.student.customTimeline.${studentId || "default"}`;
  const persistCustom = (list) => {
    try {
      const onlyCustom = list.filter((item) => item.custom);
      window.localStorage.setItem(storageKey, JSON.stringify(onlyCustom));
    } catch {
      // Ignore storage quota errors
    }
  };

  const sorted = [...events].sort((a, b) => b.date.localeCompare(a.date));
  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const rules = {
    title: [required("Title"), minLength(5, "Title")],
    date: [
      required("Date"),
      (v) => (v > todayISO() ? "Date cannot be in the future" : ""),
    ],
    type: [required("Type")],
  };

  const openAdd = () => {
    setForm(EMPTY);
    setErrors({});
    setShow(true);
  };

  const submit = () => {
    const errs = validate(form, rules);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setEvents((prev) => {
      const next = [
        {
          id: `own-${Date.now()}`,
          date: form.date,
          title: form.title.trim(),
          detail: form.detail.trim() || `${form.type} added by you.`,
          icon: TYPE_ICONS[form.type],
          custom: true,
        },
        ...prev,
      ];
      persistCustom(next);
      return next;
    });
    setShow(false);
    notify("Timeline entry added");
  };

  const confirmDelete = () => {
    setEvents((prev) => {
      const next = prev.filter((e) => e.id !== toDelete.id);
      persistCustom(next);
      return next;
    });
    setToDelete(null);
    notify("Timeline entry deleted");
  };

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>Progress timeline</span>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={openAdd}
        >
          <i className="bi bi-plus-lg me-1" /> Add entry
        </button>
      </div>
      <div className="card-body">
        {sorted.length === 0 ? (
          <EmptyState
            icon="bi-clock-history"
            title="No entries yet"
            text="Your journey will appear here."
          />
        ) : (
          <div className="timeline">
            {sorted.map((e) => (
              <div className={`tl-item ${e.custom ? "custom" : ""}`} key={e.id}>
                <div className="tl-dot">
                  <i className={`bi ${e.icon || "bi-star"}`} />
                </div>
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <div>
                    <div className="tl-date">
                      {formatDate(e.date)}
                      {e.custom ? " · added by you" : ""}
                    </div>
                    <div className="tl-title">{e.title}</div>
                    <div className="small text-muted">{e.detail}</div>
                  </div>
                  {e.custom && (
                    <button
                      type="button"
                      className="action-btn danger"
                      onClick={() => setToDelete(e)}
                      aria-label="Delete"
                    >
                      <i className="bi bi-trash" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <FormModal
        show={show}
        title="Add timeline entry"
        onClose={() => setShow(false)}
        onSubmit={submit}
        submitLabel="Add entry"
      >
        <div className="row g-3">
          <FormField
            className="col-12"
            label="Title"
            name="title"
            required
            value={form.title}
            onChange={onChange}
            error={errors.title}
          />
          <FormField
            className="col-md-6"
            label="Date"
            name="date"
            type="date"
            required
            value={form.date}
            onChange={onChange}
            error={errors.date}
          />
          <FormField
            className="col-md-6"
            label="Type"
            name="type"
            type="select"
            required
            options={Object.keys(TYPE_ICONS)}
            value={form.type}
            onChange={onChange}
            error={errors.type}
          />
          <FormField
            className="col-12"
            label="Details (optional)"
            name="detail"
            type="textarea"
            value={form.detail}
            onChange={onChange}
          />
        </div>
      </FormModal>

      <ConfirmModal
        show={!!toDelete}
        title="Delete this entry?"
        message={
          toDelete
            ? `"${toDelete.title}" will be removed from your timeline.`
            : ""
        }
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
