import { useMemo, useState } from "react";

import FormField from "../../components/common/FormField";
import StatusBadge from "../../components/common/StatusBadge";
import { validate, required, minLength } from "../../utils/validators";
import { formatDate } from "../../utils/formatters";

const EMPTY = { category: "", subject: "", message: "" };

export default function QueriesTab({ queries, categories, onSubmit }) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [saving, setSaving] = useState(false);

  const onChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  };

  const rules = {
    category: [required("Topic")],
    subject: [required("Subject"), minLength(3, "Subject")],
    message: [required("Question"), minLength(10, "Question")],
  };

  const handleOpenComposer = () => {
    setForm(EMPTY);
    setErrors({});
    setComposerOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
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

    if (ok) {
      setForm(EMPTY);
      setErrors({});
      setComposerOpen(false);
    }
  };

  const filteredQueries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...queries]
      .sort((a, b) => (b.submittedOn || "").localeCompare(a.submittedOn || ""))
      .filter((item) => {
        if (statusFilter !== "All" && item.status !== statusFilter) return false;
        if (!q) return true;
        return (
          item.subject.toLowerCase().includes(q) ||
          item.message.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.response || "").toLowerCase().includes(q)
        );
      });
  }, [queries, search, statusFilter]);

  return (
    <div className="space-y-3">
      {/* Simple Top Bar: Filters + Search + Ask Question */}
      <div className="card">
        <div className="card-body d-flex flex-wrap align-items-center justify-content-between gap-2 py-3">
          <div className="d-flex flex-wrap align-items-center gap-1">
            {["All", "Open", "Answered", "Closed"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`btn btn-sm ${
                  statusFilter === st ? "btn-primary" : "btn-outline-secondary"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2 ms-auto">
            <input
              type="search"
              className="form-control form-control-sm"
              style={{ width: 220 }}
              placeholder="Search queries..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {!composerOpen && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleOpenComposer}
              >
                <i className="bi bi-plus-lg me-1" /> Ask a question
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Simple Inline Ask Form */}
      {composerOpen && (
        <div className="card">
          <div className="card-header d-flex justify-content-between align-items-center">
            <span>Ask the academy</span>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => setComposerOpen(false)}
            >
              Cancel
            </button>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit} className="row g-3" noValidate>
              <FormField
                className="col-md-4"
                label="Topic"
                name="category"
                type="select"
                required
                options={categories}
                value={form.category}
                onChange={onChange}
                error={errors.category}
              />
              <FormField
                className="col-md-8"
                label="Subject"
                name="subject"
                required
                placeholder="e.g., Fee receipt correction or batch timing"
                value={form.subject}
                onChange={onChange}
                error={errors.subject}
              />
              <FormField
                className="col-12"
                label="Your question"
                name="message"
                type="textarea"
                rows={3}
                required
                placeholder="Write your question clearly..."
                value={form.message}
                onChange={onChange}
                error={errors.message}
              />
              <div className="col-12 d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setComposerOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={saving}
                >
                  <i className="bi bi-send me-1" />
                  {saving ? "Sending..." : "Send question"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clean Single-List Query Cards */}
      {filteredQueries.length === 0 ? (
        <div className="card">
          <div className="card-body text-center py-5">
            <i
              className="bi bi-chat-dots d-block mb-2"
              style={{ fontSize: 28, color: "var(--blue)" }}
            />
            <div className="fw-semibold" style={{ color: "var(--navy)" }}>
              No questions found
            </div>
            <p className="small text-muted mt-1 mb-3">
              Ask a question anytime about courses, fees, batches, or certificates.
            </p>
            {!composerOpen && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleOpenComposer}
              >
                Ask a question
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {filteredQueries.map((item) => (
            <div className="card" key={item.id}>
              <div className="card-body">
                <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                  <div>
                    <div
                      className="fw-semibold"
                      style={{ color: "var(--navy)", fontSize: 15 }}
                    >
                      {item.subject}
                    </div>
                    <div className="small text-muted">
                      {item.category} · {formatDate(item.submittedOn)}
                    </div>
                  </div>
                  <StatusBadge status={item.status} />
                </div>

                <p className="mb-0" style={{ fontSize: 14 }}>
                  {item.message}
                </p>

                {item.response ? (
                  <div
                    className="mt-3 p-3 rounded"
                    style={{ background: "var(--bg)", fontSize: 13.5 }}
                  >
                    <div
                      className="fw-semibold mb-1"
                      style={{ color: "var(--blue)", fontSize: 12 }}
                    >
                      <i className="bi bi-reply me-1" />
                      {item.respondedBy || "Academy Support"}
                    </div>
                    <div>{item.response}</div>
                  </div>
                ) : (
                  <div className="mt-3 small text-muted">
                    <i className="bi bi-clock me-1" />
                    Waiting for reply from the academy.
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
