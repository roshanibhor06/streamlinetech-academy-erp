import { useState } from "react";

import DataTable from "../../components/common/DataTable";
import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import StatusBadge from "../../components/common/StatusBadge";
import Info from "../../components/common/InfoItem";

import { validate, required, minLength } from "../../utils/validators";
import { formatDate } from "../../utils/formatters";

const EMPTY = { category: "", subject: "", message: "" };

export default function QueriesTab({ queries, categories, onSubmit }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [viewing, setViewing] = useState(null);
  const [saving, setSaving] = useState(false);

  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const rules = {
    category: [required("Category")],
    subject: [required("Subject"), minLength(5, "Subject")],
    message: [required("Message"), minLength(20, "Message")],
  };

  const openNew = () => {
    setForm(EMPTY);
    setErrors({});
    setShow(true);
  };

  const submit = async () => {
    const errs = validate(form, rules);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    const ok = await onSubmit({
      category: form.category,
      subject: form.subject.trim(),
      message: form.message.trim(),
    });
    setSaving(false);
    if (ok) setShow(false);
  };

  const columns = [
    {
      key: "subject",
      label: "Query",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.subject}
          </div>
          <div className="small text-muted">{r.category}</div>
        </div>
      ),
    },
    {
      key: "submittedOn",
      label: "Submitted",
      sortable: true,
      render: (r) => formatDate(r.submittedOn),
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
        <span>My queries</span>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={openNew}
        >
          <i className="bi bi-plus-lg me-1" /> New query
        </button>
      </div>
      <div className="card-body">
        <DataTable
          columns={columns}
          data={[...queries].sort((a, b) =>
            b.submittedOn.localeCompare(a.submittedOn),
          )}
          searchKeys={["subject", "message", "category"]}
          filters={[
            {
              key: "status",
              label: "Status",
              options: ["Open", "Answered", "Closed"],
            },
            { key: "category", label: "Category", options: categories },
          ]}
          pageSize={8}
          emptyTitle="No queries"
          emptyText="Ask the academy anything using New query."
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
            </div>
          )}
        />
      </div>

      <FormModal
        show={show}
        title="Submit a query"
        onClose={() => setShow(false)}
        onSubmit={submit}
        submitLabel={saving ? "Submitting..." : "Submit query"}
      >
        <div className="row g-3">
          <FormField
            className="col-12"
            label="Category"
            name="category"
            type="select"
            required
            options={categories}
            value={form.category}
            onChange={onChange}
            error={errors.category}
          />
          <FormField
            className="col-12"
            label="Subject"
            name="subject"
            required
            value={form.subject}
            onChange={onChange}
            error={errors.subject}
          />
          <FormField
            className="col-12"
            label="Message"
            name="message"
            type="textarea"
            rows={5}
            required
            placeholder="Describe your question (at least 20 characters)"
            value={form.message}
            onChange={onChange}
            error={errors.message}
          />
        </div>
      </FormModal>

      <FormModal
        show={!!viewing}
        title="Query details"
        size="lg"
        onClose={() => setViewing(null)}
        hideFooter
      >
        {viewing && (
          <>
            <h5 className="mb-3">{viewing.subject}</h5>
            <div className="info-grid mb-3">
              <Info label="Category" value={viewing.category} />
              <Info label="Submitted" value={formatDate(viewing.submittedOn)} />
              <div className="info-item">
                <div className="label">Status</div>
                <div className="value">
                  <StatusBadge status={viewing.status} />
                </div>
              </div>
            </div>
            <div className="info-item mb-3">
              <div className="label">Your message</div>
              <div className="value">{viewing.message}</div>
            </div>
            <div className="p-3 rounded" style={{ background: "var(--bg)" }}>
              <div className="small text-muted text-uppercase mb-1">
                Response
                {viewing.respondedBy ? ` from ${viewing.respondedBy}` : ""}
              </div>
              <div>
                {viewing.response ||
                  "No response yet. You will be notified when the academy replies."}
              </div>
            </div>
          </>
        )}
      </FormModal>
    </div>
  );
}
