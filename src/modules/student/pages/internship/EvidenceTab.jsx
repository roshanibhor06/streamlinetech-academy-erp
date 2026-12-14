import { useState } from "react";

import DataTable from "../../components/common/DataTable";
import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import FileUpload from "../../components/common/FileUpload";
import StatusBadge from "../../components/common/StatusBadge";

import { formatDate } from "../../utils/formatters";
import { todayISO } from "../../utils/projectHelpers";
import { EVIDENCE_TYPES } from "../../utils/internshipHelpers";

const EMPTY = { title: "", type: "", linkedEntry: "", url: "" };
const URL_RE = /^https?:\/\/\S+$/i;

export default function EvidenceTab({ evidence, entries, onUpload, onDelete }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [uploadKey, setUploadKey] = useState(0);
  const [toDelete, setToDelete] = useState(null);

  const dates = [...new Set(entries.map((e) => e.date))].sort().reverse();
  const isLink = form.type === "Link";
  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const openAdd = () => {
    setForm(EMPTY);
    setFiles([]);
    setErrors({});
    setUploadKey((k) => k + 1);
    setShow(true);
  };

  const submit = async () => {
    const errs = {};
    if (form.title.trim().length < 3)
      errs.title = "Title must be at least 3 characters";
    if (!form.type) errs.type = "Select an evidence type";
    if (!form.linkedEntry)
      errs.linkedEntry = "Select the diary entry this supports";
    if (isLink) {
      if (!URL_RE.test(form.url.trim()))
        errs.url = "Enter a valid link starting with http:// or https://";
    } else if (!files[0]) {
      errs.file = "Choose a file to upload";
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const ok = await onUpload({
      id: `ev-${Date.now()}`,
      title: form.title.trim(),
      type: form.type,
      linkedEntry: form.linkedEntry,
      uploadedOn: todayISO(),
      status: "Pending",
      fileName: isLink ? "" : files[0].name,
      url: isLink ? form.url.trim() : "",
    });
    if (ok) setShow(false);
  };

  const columns = [
    {
      key: "title",
      label: "Evidence",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            <i
              className={`bi ${r.type === "Link" ? "bi-link-45deg" : "bi-paperclip"} text-primary me-2`}
            />
            {r.title}
          </div>
          {r.fileName && <div className="small text-muted">{r.fileName}</div>}
          {r.url && (
            <a
              className="small"
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {r.url}
            </a>
          )}
        </div>
      ),
    },
    { key: "type", label: "Type", sortable: true },
    {
      key: "linkedEntry",
      label: "Diary entry",
      sortable: true,
      render: (r) => formatDate(r.linkedEntry),
    },
    {
      key: "uploadedOn",
      label: "Uploaded",
      sortable: true,
      render: (r) => formatDate(r.uploadedOn),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>Evidence</span>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={openAdd}
          disabled={entries.length === 0}
        >
          <i className="bi bi-upload me-1" /> Upload evidence
        </button>
      </div>
      <div className="card-body">
        {entries.length === 0 && (
          <div className="alert alert-info small">
            Add a diary entry first. Evidence is linked to an entry.
          </div>
        )}
        <DataTable
          columns={columns}
          data={evidence}
          searchKeys={["title", "fileName", "type"]}
          filters={[
            { key: "type", label: "Type", options: EVIDENCE_TYPES },
            {
              key: "status",
              label: "Status",
              options: ["Pending", "Verified", "Rejected"],
            },
          ]}
          pageSize={8}
          emptyTitle="No evidence"
          emptyText="Upload screenshots, documents or links that prove your work."
          actions={(row) =>
            row.status === "Pending" ? (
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
            ) : null
          }
        />
        <div className="small text-muted mt-3">
          Only pending evidence can be deleted. Your mentor verifies each item.
        </div>
      </div>

      <FormModal
        show={show}
        title="Upload evidence"
        onClose={() => setShow(false)}
        onSubmit={submit}
        submitLabel="Upload"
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
            label="Evidence type"
            name="type"
            type="select"
            required
            options={EVIDENCE_TYPES}
            value={form.type}
            onChange={onChange}
            error={errors.type}
          />
          <FormField
            className="col-md-6"
            label="Supports diary entry"
            name="linkedEntry"
            type="select"
            required
            options={dates}
            value={form.linkedEntry}
            onChange={onChange}
            error={errors.linkedEntry}
          />

          {isLink ? (
            <FormField
              className="col-12"
              label="Link"
              name="url"
              required
              placeholder="https://github.com/your-name/your-repo/pull/12"
              value={form.url}
              onChange={onChange}
              error={errors.url}
            />
          ) : (
            <div className="col-12">
              <FileUpload
                key={uploadKey}
                label="File"
                accept=".pdf,.png,.jpg,.jpeg,.docx,.zip"
                maxSizeMB={10}
                hint="PDF, DOCX, ZIP or image, up to 10 MB"
                onFilesChange={setFiles}
              />
              {errors.file && <div className="field-error">{errors.file}</div>}
            </div>
          )}
        </div>
      </FormModal>

      <ConfirmModal
        show={!!toDelete}
        title="Delete this evidence?"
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
