import { useState } from "react";

import DataTable from "../../components/common/DataTable";
import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import FileUpload from "../../components/common/FileUpload";
import StatusBadge from "../../components/common/StatusBadge";

import { formatDate, formatFileSize } from "../../utils/formatters";
import { isSubmitted, todayISO } from "../../utils/projectHelpers";

const DOC_TYPES = [
  "Requirements",
  "Design",
  "Test Report",
  "User Guide",
  "Final Report",
  "Other",
];

export default function SubmissionTab({
  project,
  tasks,
  milestones,
  docs,
  uploaderName,
  onUpload,
  onDeleteDoc,
  onSubmit,
}) {
  const submitted = isSubmitted(project);
  const [show, setShow] = useState(false);
  const [type, setType] = useState("");
  const [name, setName] = useState("");
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [uploadKey, setUploadKey] = useState(0);
  const [toDelete, setToDelete] = useState(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  const checks = [
    { label: "GitHub repository is linked", ok: !!project.repoUrl },
    {
      label: "All tasks are completed",
      ok: tasks.length > 0 && tasks.every((t) => t.status === "Completed"),
    },
    {
      label: "All milestones are completed",
      ok:
        milestones.length > 0 &&
        milestones.every((m) => m.status === "Completed"),
    },
    {
      label: "Final Report document is uploaded",
      ok: docs.some((d) => d.type === "Final Report"),
    },
  ];
  const ready = checks.every((c) => c.ok);

  const openUpload = () => {
    setType("");
    setName("");
    setFiles([]);
    setErrors({});
    setUploadKey((k) => k + 1);
    setShow(true);
  };

  const submitUpload = async () => {
    const errs = {};
    if (!type) errs.type = "Select a document type";
    if (!files[0]) errs.file = "Choose a file to upload";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const ok = await onUpload({
      id: `pd${Date.now()}`,
      projectId: project.id,
      name: name.trim() || files[0].name,
      type,
      size: formatFileSize(files[0].size),
      uploadedOn: todayISO(),
      uploadedBy: uploaderName,
    });
    if (ok) setShow(false);
  };

  const columns = [
    {
      key: "name",
      label: "Document",
      sortable: true,
      render: (r) => (
        <span>
          <i className="bi bi-file-earmark-text text-primary me-2" />
          {r.name}
        </span>
      ),
    },
    { key: "type", label: "Type", sortable: true },
    { key: "uploadedBy", label: "Uploaded by" },
    {
      key: "uploadedOn",
      label: "Date",
      sortable: true,
      render: (r) => formatDate(r.uploadedOn),
    },
  ];

  return (
    <div className="row g-3">
      <div className="col-lg-7">
        <div className="card h-100">
          <div className="card-header d-flex justify-content-between align-items-center">
            <span>Project documents</span>
            {!submitted && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openUpload}
              >
                <i className="bi bi-upload me-1" /> Upload document
              </button>
            )}
          </div>
          <div className="card-body">
            <DataTable
              columns={columns}
              data={docs}
              searchKeys={["name", "type"]}
              filters={[{ key: "type", label: "Type", options: DOC_TYPES }]}
              pageSize={6}
              emptyTitle="No documents"
              emptyText="Upload requirements, designs and your final report."
              actions={
                submitted
                  ? undefined
                  : (row) => (
                      <div className="row-actions">
                        <button
                          type="button"
                          className="action-btn danger"
                          onClick={() => setToDelete(row)}
                          aria-label="Delete"
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    )
              }
            />
          </div>
        </div>
      </div>

      <div className="col-lg-5">
        <div className="card h-100">
          <div className="card-header">Project submission</div>
          <div className="card-body">
            {submitted ? (
              <div className="text-center py-3">
                <div
                  className="confirm-icon"
                  style={{
                    background: "rgba(46,158,107,0.12)",
                    color: "var(--success)",
                  }}
                >
                  <i className="bi bi-check2-circle" />
                </div>
                <h5>Project submitted</h5>
                <div className="text-muted">
                  {project.submittedOn
                    ? `Submitted on ${formatDate(project.submittedOn)}.`
                    : "This project was completed and submitted."}{" "}
                  Documents and work items are now locked.
                </div>
              </div>
            ) : (
              <>
                <div className="small text-muted mb-2">
                  Complete every item to submit for trainer review.
                </div>
                {checks.map((c) => (
                  <div className="check-row" key={c.label}>
                    <i
                      className={`bi ${c.ok ? "bi-check-circle-fill ok" : "bi-circle no"}`}
                    />
                    <span>{c.label}</span>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-primary w-100 mt-3"
                  disabled={!ready}
                  onClick={() => setConfirmSubmit(true)}
                >
                  <i className="bi bi-send me-1" /> Submit for review
                </button>
                {!ready && (
                  <div className="small text-muted mt-2">
                    The button unlocks when all items are ticked.
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <FormModal
        show={show}
        title="Upload project document"
        onClose={() => setShow(false)}
        onSubmit={submitUpload}
        submitLabel="Upload"
      >
        <div className="row g-3">
          <FormField
            className="col-md-6"
            label="Document type"
            name="type"
            type="select"
            required
            options={DOC_TYPES}
            value={type}
            onChange={(e) => setType(e.target.value)}
            error={errors.type}
          />
          <FormField
            className="col-md-6"
            label="Display name (optional)"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="col-12">
            <FileUpload
              key={uploadKey}
              label="File"
              accept=".pdf,.docx,.md,.zip,.png,.jpg"
              maxSizeMB={10}
              hint="PDF, DOCX, MD, ZIP or image, up to 10 MB"
              onFilesChange={setFiles}
            />
            {errors.file && <div className="field-error">{errors.file}</div>}
          </div>
        </div>
      </FormModal>

      <ConfirmModal
        show={!!toDelete}
        title="Delete this document?"
        message={toDelete ? `"${toDelete.name}" will be removed.` : ""}
        onConfirm={() => {
          onDeleteDoc(toDelete.id);
          setToDelete(null);
        }}
        onCancel={() => setToDelete(null)}
      />

      <FormModal
        show={confirmSubmit}
        title="Submit project?"
        size="sm"
        onClose={() => setConfirmSubmit(false)}
        onSubmit={async () => {
          await onSubmit();
          setConfirmSubmit(false);
        }}
        submitLabel="Yes, submit"
      >
        <p className="mb-0">
          Your project will go to <strong>{project.trainer}</strong> for review.
          You cannot edit tasks, milestones or documents after submitting.
        </p>
      </FormModal>
    </div>
  );
}
