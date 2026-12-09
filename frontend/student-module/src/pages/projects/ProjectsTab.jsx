import { useState } from "react";

import DataTable from "../../components/common/DataTable";
import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import StatusBadge from "../../components/common/StatusBadge";
import ProgressBar from "../../components/common/ProgressBar";
import Info from "../../components/common/InfoItem";

import { validate, required, minLength } from "../../utils/validators";
import { formatDate } from "../../utils/formatters";
import {
  GITHUB_RE,
  progressOf,
  REVIEW_VARIANT,
} from "../../utils/projectHelpers";

const EMPTY = {
  title: "",
  description: "",
  techStack: "",
  startDate: "",
  endDate: "",
  repoUrl: "",
};

const RULES = {
  title: [required("Project title"), minLength(5, "Project title")],
  description: [required("Description"), minLength(20, "Description")],
  techStack: [required("Technologies")],
  startDate: [required("Start date")],
  endDate: [
    required("End date"),
    (v, values) =>
      v && values.startDate && v < values.startDate
        ? "End date cannot be before the start date"
        : "",
  ],
  repoUrl: [
    (v) =>
      !v || GITHUB_RE.test(v.trim())
        ? ""
        : "Use a GitHub link like https://github.com/user/repo",
  ],
};

export default function ProjectsTab({
  projects,
  tasks,
  selectedId,
  onOpen,
  onSave,
  onDelete,
}) {
  const [modal, setModal] = useState({ show: false, editingId: null });
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [viewing, setViewing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [saving, setSaving] = useState(false);

  const rows = projects.map((p) => ({
    ...p,
    progress: progressOf(p, tasks),
    reviewStatus: p.review.status,
  }));

  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const close = () => setModal({ show: false, editingId: null });

  const openAdd = () => {
    setForm(EMPTY);
    setErrors({});
    setModal({ show: true, editingId: null });
  };

  const openEdit = (p) => {
    setForm({
      title: p.title,
      description: p.description,
      techStack: p.techStack.join(", "),
      startDate: p.startDate,
      endDate: p.endDate,
      repoUrl: p.repoUrl || "",
    });
    setErrors({});
    setModal({ show: true, editingId: p.id });
  };

  const submit = async () => {
    const errs = validate(form, RULES);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      techStack: form.techStack
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      startDate: form.startDate,
      endDate: form.endDate,
      repoUrl: form.repoUrl.trim(),
    };

    setSaving(true);
    const ok = await onSave(payload, modal.editingId);
    setSaving(false);
    if (ok) close();
  };

  const columns = [
    {
      key: "title",
      label: "Project",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.title}
            {r.id === selectedId && (
              <span className="status-badge primary ms-2">Active</span>
            )}
          </div>
          <div className="small text-muted">{r.techStack.join(" · ")}</div>
        </div>
      ),
    },
    {
      key: "endDate",
      label: "Deadline",
      sortable: true,
      render: (r) => formatDate(r.endDate),
    },
    {
      key: "progress",
      label: "Progress",
      sortable: true,
      render: (r) => (
        <div style={{ minWidth: 120 }}>
          <ProgressBar
            value={r.progress}
            height={6}
            color={r.progress >= 100 ? "success" : "primary"}
          />
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "reviewStatus",
      label: "Review",
      render: (r) => (
        <StatusBadge
          status={r.reviewStatus}
          variant={REVIEW_VARIANT[r.reviewStatus]}
        />
      ),
    },
  ];

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>My projects</span>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={openAdd}
        >
          <i className="bi bi-plus-lg me-1" /> Create project
        </button>
      </div>
      <div className="card-body">
        <DataTable
          columns={columns}
          data={rows}
          searchKeys={["title", "description"]}
          filters={[
            {
              key: "status",
              label: "Status",
              options: ["In Progress", "Completed"],
            },
            {
              key: "reviewStatus",
              label: "Review",
              options: [
                "Not Submitted",
                "Under Review",
                "Changes Requested",
                "Approved",
              ],
            },
          ]}
          pageSize={6}
          emptyTitle="No projects yet"
          emptyText="Create your first project to start tracking work."
          actions={(row) => (
            <div className="row-actions">
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={() => onOpen(row.id)}
              >
                Open
              </button>
              <button
                type="button"
                className="action-btn"
                onClick={() => setViewing(row)}
                aria-label="View"
              >
                <i className="bi bi-eye" />
              </button>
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
            </div>
          )}
        />
      </div>

      <FormModal
        show={modal.show}
        title={modal.editingId ? "Edit project" : "Create project"}
        size="lg"
        onClose={close}
        onSubmit={submit}
        submitLabel={
          saving
            ? "Saving..."
            : modal.editingId
              ? "Save changes"
              : "Create project"
        }
      >
        <div className="row g-3">
          <FormField
            className="col-12"
            label="Project title"
            name="title"
            required
            value={form.title}
            onChange={onChange}
            error={errors.title}
          />
          <FormField
            className="col-12"
            label="Description"
            name="description"
            type="textarea"
            required
            placeholder="What problem does the project solve? (at least 20 characters)"
            value={form.description}
            onChange={onChange}
            error={errors.description}
          />
          <FormField
            className="col-12"
            label="Technologies (comma separated)"
            name="techStack"
            required
            placeholder="for example React, Python, SQL"
            value={form.techStack}
            onChange={onChange}
            error={errors.techStack}
          />
          <FormField
            className="col-md-6"
            label="Start date"
            name="startDate"
            type="date"
            required
            value={form.startDate}
            onChange={onChange}
            error={errors.startDate}
          />
          <FormField
            className="col-md-6"
            label="End date"
            name="endDate"
            type="date"
            required
            value={form.endDate}
            onChange={onChange}
            error={errors.endDate}
          />
          <FormField
            className="col-12"
            label="GitHub repository (optional)"
            name="repoUrl"
            placeholder="https://github.com/your-name/your-repo"
            value={form.repoUrl}
            onChange={onChange}
            error={errors.repoUrl}
          />
        </div>
      </FormModal>

      <FormModal
        show={!!viewing}
        title="Project details"
        size="lg"
        onClose={() => setViewing(null)}
        hideFooter
      >
        {viewing && (
          <>
            <h5 className="mb-1">{viewing.title}</h5>
            <p className="text-muted">{viewing.description}</p>
            <div className="mb-3">
              {viewing.techStack.map((t) => (
                <span className="chip" key={t}>
                  {t}
                </span>
              ))}
            </div>
            <div className="info-grid mb-3">
              <Info label="Start date" value={formatDate(viewing.startDate)} />
              <Info label="End date" value={formatDate(viewing.endDate)} />
              <Info label="Trainer" value={viewing.trainer} />
              <Info
                label="Team size"
                value={`${viewing.teamIds.length} members`}
              />
              <Info
                label="Repository"
                value={viewing.repoUrl || "Not linked"}
              />
            </div>
            <ProgressBar label="Progress" value={viewing.progress} />
          </>
        )}
      </FormModal>

      <ConfirmModal
        show={!!toDelete}
        title="Delete this project?"
        message={
          toDelete
            ? `"${toDelete.title}" and its tasks, milestones, commits and documents will be removed.`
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
