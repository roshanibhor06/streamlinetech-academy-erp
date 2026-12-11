import { useState } from "react";

import DataTable from "../../components/common/DataTable";
import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import StatusBadge from "../../components/common/StatusBadge";
import Info from "../../components/common/InfoItem";

import { validate, required, minLength } from "../../utils/validators";
import { formatDate } from "../../utils/formatters";
import { todayISO } from "../../utils/projectHelpers";
import { ENTRY_TYPES } from "../../utils/internshipHelpers";

const EMPTY = {
  date: "",
  type: "",
  title: "",
  activity: "",
  hours: "",
  learning: "",
};

export default function DiaryTab({ entries, internship, onSave, onDelete }) {
  const [modal, setModal] = useState({ show: false, editing: null });
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [viewing, setViewing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [saving, setSaving] = useState(false);

  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const close = () => setModal({ show: false, editing: null });

  const rules = {
    date: [
      required("Date"),
      (v) => (v > todayISO() ? "Date cannot be in the future" : ""),
      (v) =>
        v && (v < internship.startDate || v > internship.endDate)
          ? `Date must be within the internship (${formatDate(internship.startDate)} to ${formatDate(internship.endDate)})`
          : "",
      (v) =>
        entries.some((e) => e.date === v && e.id !== modal.editing?.id)
          ? "An entry already exists for this date. Edit it instead."
          : "",
    ],
    type: [required("Entry type")],
    title: [required("Title"), minLength(5, "Title")],
    activity: [required("Activity"), minLength(20, "Activity")],
    hours: [
      required("Hours"),
      (v) =>
        Number(v) >= 0.5 && Number(v) <= 12
          ? ""
          : "Enter hours between 0.5 and 12",
    ],
    learning: [required("Learning"), minLength(10, "Learning")],
  };

  const openAdd = () => {
    setForm(EMPTY);
    setErrors({});
    setModal({ show: true, editing: null });
  };

  const openEdit = (e) => {
    setForm({
      date: e.date,
      type: e.type || "",
      title: e.title,
      activity: e.activity,
      hours: String(e.hours),
      learning: e.learning,
    });
    setErrors({});
    setModal({ show: true, editing: e });
  };

  const submit = async () => {
    const errs = validate(form, rules);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    const ok = await onSave(
      {
        date: form.date,
        type: form.type,
        title: form.title.trim(),
        activity: form.activity.trim(),
        hours: Number(form.hours),
        learning: form.learning.trim(),
      },
      modal.editing ? modal.editing.id : null,
    );
    setSaving(false);
    if (ok) close();
  };

  const columns = [
    {
      key: "date",
      label: "Date",
      sortable: true,
      render: (r) => formatDate(r.date),
    },
    {
      key: "title",
      label: "Entry",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.title}
          </div>
          <div className="small text-muted">{r.type || "General"}</div>
        </div>
      ),
    },
    { key: "hours", label: "Hours", sortable: true },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>Internship diary</span>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={openAdd}
        >
          <i className="bi bi-plus-lg me-1" /> New entry
        </button>
      </div>
      <div className="card-body">
        <DataTable
          columns={columns}
          data={[...entries].sort((a, b) => b.date.localeCompare(a.date))}
          searchKeys={["title", "activity", "type"]}
          filters={[
            {
              key: "status",
              label: "Status",
              options: ["Pending", "Verified", "Rejected"],
            },
            { key: "type", label: "Type", options: ENTRY_TYPES },
          ]}
          pageSize={8}
          emptyTitle="No diary entries"
          emptyText="Write your first entry to start your internship record."
          actions={(row) => (
            <div className="row-actions">
              <button
                type="button"
                className="action-btn"
                onClick={() => setViewing(row)}
                aria-label="View"
              >
                <i className="bi bi-eye" />
              </button>
              {row.status !== "Verified" && (
                <>
                  <button
                    type="button"
                    className="action-btn"
                    onClick={() => openEdit(row)}
                    aria-label="Edit"
                  >
                    <i className="bi bi-pencil" />
                  </button>
                  <button
                    type="button"
                    className="action-btn danger"
                    onClick={() => setToDelete(row)}
                    aria-label="Delete"
                  >
                    <i className="bi bi-trash" />
                  </button>
                </>
              )}
            </div>
          )}
        />
        <div className="small text-muted mt-3">
          Verified entries are locked. Rejected entries can be corrected and
          they return to Pending when saved.
        </div>
      </div>

      <FormModal
        show={modal.show}
        title={modal.editing ? "Edit diary entry" : "New diary entry"}
        size="lg"
        onClose={close}
        onSubmit={submit}
        submitLabel={
          saving ? "Saving..." : modal.editing ? "Save changes" : "Add entry"
        }
      >
        <div className="row g-3">
          <FormField
            className="col-md-4"
            label="Date"
            name="date"
            type="date"
            required
            value={form.date}
            onChange={onChange}
            error={errors.date}
          />
          <FormField
            className="col-md-4"
            label="Entry type"
            name="type"
            type="select"
            required
            options={ENTRY_TYPES}
            value={form.type}
            onChange={onChange}
            error={errors.type}
          />
          <FormField
            className="col-md-4"
            label="Hours worked"
            name="hours"
            type="number"
            required
            placeholder="for example 6"
            value={form.hours}
            onChange={onChange}
            error={errors.hours}
          />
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
            className="col-12"
            label="What did you do?"
            name="activity"
            type="textarea"
            required
            placeholder="Describe your work (at least 20 characters)"
            value={form.activity}
            onChange={onChange}
            error={errors.activity}
          />
          <FormField
            className="col-12"
            label="What did you learn?"
            name="learning"
            type="textarea"
            required
            rows={2}
            value={form.learning}
            onChange={onChange}
            error={errors.learning}
          />
        </div>
      </FormModal>

      <FormModal
        show={!!viewing}
        title="Diary entry"
        size="lg"
        onClose={() => setViewing(null)}
        hideFooter
      >
        {viewing && (
          <>
            <h5 className="mb-3">{viewing.title}</h5>
            <div className="info-grid mb-3">
              <Info label="Date" value={formatDate(viewing.date)} />
              <Info label="Type" value={viewing.type || "General"} />
              <Info label="Hours" value={viewing.hours} />
              <div className="info-item">
                <div className="label">Status</div>
                <div className="value">
                  <StatusBadge status={viewing.status} />
                </div>
              </div>
            </div>
            <div className="info-item mb-3">
              <div className="label">Activity</div>
              <div className="value">{viewing.activity}</div>
            </div>
            <div className="info-item mb-3">
              <div className="label">Learning</div>
              <div className="value">{viewing.learning}</div>
            </div>
            {viewing.mentorComment && (
              <div
                className={`comment-box ${viewing.status === "Rejected" ? "reject" : ""}`}
              >
                <strong>Mentor comment:</strong> {viewing.mentorComment}
              </div>
            )}
          </>
        )}
      </FormModal>

      <ConfirmModal
        show={!!toDelete}
        title="Delete this entry?"
        message={
          toDelete
            ? `The entry for ${formatDate(toDelete.date)} will be removed.`
            : ""
        }
        onConfirm={async () => {
          await onDelete(toDelete.id);
          setToDelete(null);
        }}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
