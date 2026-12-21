import { useMemo, useState } from "react";

import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import StatusBadge from "../../components/common/StatusBadge";

import { validate, required, minLength } from "../../utils/validators";
import { formatDate } from "../../utils/formatters";

const EMPTY = { category: "", subject: "", message: "" };

export default function QueriesTab({ queries, categories, onSubmit }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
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

  const sortedQueries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...queries]
      .sort((a, b) => b.submittedOn.localeCompare(a.submittedOn))
      .filter((item) => {
        if (statusFilter !== "All" && item.status !== statusFilter) return false;
        if (!q) return true;
        return (
          item.subject.toLowerCase().includes(q) ||
          item.message.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      });
  }, [queries, search, statusFilter]);

  const activeQuery =
    sortedQueries.find((item) => item.id === selectedId) ||
    sortedQueries[0] ||
    null;

  return (
    <div className="card overflow-hidden">
      <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <span>My Queries</span>
          <div className="small fw-normal text-muted">
            Select a thread to view messages or start a new one
          </div>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={openNew}
        >
          <i className="bi bi-plus-lg me-1" /> New query
        </button>
      </div>

      <div className="row g-0" style={{ minHeight: 420 }}>
        {/* Left pane: Thread list */}
        <div
          className="col-lg-5 border-end d-flex flex-column"
          style={{ borderColor: "#E2E8F0" }}
        >
          <div className="p-3 border-bottom" style={{ borderColor: "#E2E8F0" }}>
            <input
              type="search"
              className="form-control form-control-sm mb-2"
              placeholder="Search your questions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="d-flex flex-wrap gap-1">
              {["All", "Open", "Answered", "Closed"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`btn btn-sm py-0 px-2 ${
                    statusFilter === st
                      ? "btn-primary"
                      : "btn-outline-secondary"
                  }`}
                  style={{ fontSize: 12 }}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-grow-1 overflow-auto">
            {sortedQueries.length === 0 ? (
              <div className="p-4 text-center text-muted small">
                <i
                  className="bi bi-chat-dots d-block mb-2"
                  style={{ fontSize: 28, color: "var(--blue)" }}
                />
                <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                  No questions here yet
                </div>
                <p className="mb-2 mt-1">
                  Have a doubt about fees, classes, or certificates? Ask the
                  academy anytime.
                </p>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={openNew}
                >
                  Ask a question
                </button>
              </div>
            ) : (
              sortedQueries.map((item) => {
                const selected = activeQuery?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className="w-100 text-start border-0 border-bottom px-3 py-3 bg-transparent"
                    style={{
                      borderColor: "#E2E8F0",
                      backgroundColor: selected ? "#F3F6FB" : "#FFFFFF",
                      borderLeft: selected
                        ? "3px solid #3478C8"
                        : "3px solid transparent",
                    }}
                  >
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <span
                        className="fw-semibold text-truncate"
                        style={{ color: "var(--navy)", fontSize: 14 }}
                      >
                        {item.subject}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <div className="small text-muted text-truncate mt-1">
                      {item.response ? `Reply: ${item.response}` : item.message}
                    </div>
                    <div
                      className="d-flex justify-content-between mt-1 text-muted"
                      style={{ fontSize: 11 }}
                    >
                      <span>{item.category}</span>
                      <span>{formatDate(item.submittedOn)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right pane: Conversation thread */}
        <div
          className="col-lg-7 d-flex flex-column justify-content-between"
          style={{ background: "#F3F6FB" }}
        >
          {!activeQuery ? (
            <div className="m-auto p-4 text-center text-muted small">
              <i
                className="bi bi-chat-left-text d-block mb-2"
                style={{ fontSize: 32, color: "var(--blue)" }}
              />
              <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                Select a conversation
              </div>
              <p className="mb-0 mt-1">
                Pick a query from the left or click New query to send a message.
              </p>
            </div>
          ) : (
            <>
              <div
                className="px-4 py-3 bg-white border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2"
                style={{ borderColor: "#E2E8F0" }}
              >
                <div>
                  <div
                    className="fw-semibold"
                    style={{ color: "var(--navy)", fontSize: 15 }}
                  >
                    {activeQuery.subject}
                  </div>
                  <div className="small text-muted">
                    {activeQuery.category} · Asked on{" "}
                    {formatDate(activeQuery.submittedOn)}
                  </div>
                </div>
                <StatusBadge status={activeQuery.status} />
              </div>

              <div className="p-4 flex-grow-1 d-flex flex-column gap-3 overflow-auto">
                {/* Student message bubble (right aligned) */}
                <div className="d-flex flex-column align-items-end">
                  <div
                    className="rounded-3 px-3 py-2 shadow-none"
                    style={{
                      maxWidth: "82%",
                      background: "#3478C8",
                      color: "#FFFFFF",
                      fontSize: 14,
                    }}
                  >
                    {activeQuery.message}
                  </div>
                  <span
                    className="text-muted mt-1"
                    style={{ fontSize: 11 }}
                  >
                    You · {formatDate(activeQuery.submittedOn)}
                  </span>
                </div>

                {/* Academy response bubble (left aligned) */}
                {activeQuery.response ? (
                  <div className="d-flex flex-column align-items-start">
                    <div
                      className="rounded-3 px-3 py-2 bg-white border"
                      style={{
                        maxWidth: "82%",
                        borderColor: "#E2E8F0",
                        color: "#142B4A",
                        fontSize: 14,
                      }}
                    >
                      <div
                        className="fw-semibold mb-1"
                        style={{ fontSize: 12, color: "#3478C8" }}
                      >
                        {activeQuery.respondedBy || "Academy Support"}
                      </div>
                      {activeQuery.response}
                    </div>
                  </div>
                ) : (
                  <div className="d-flex justify-content-center my-2">
                    <span
                      className="px-3 py-1 rounded-pill bg-white border text-muted"
                      style={{ fontSize: 12, borderColor: "#E2E8F0" }}
                    >
                      Waiting for academy reply — you will get an update here
                      once answered.
                    </span>
                  </div>
                )}
              </div>

              <div
                className="px-4 py-2 bg-white border-top d-flex justify-content-between align-items-center"
                style={{ borderColor: "#E2E8F0" }}
              >
                <span className="small text-muted">
                  Need help with something else?
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={openNew}
                >
                  New query
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <FormModal
        show={show}
        title="Ask the academy"
        onClose={() => setShow(false)}
        onSubmit={submit}
        submitLabel={saving ? "Sending..." : "Send query"}
      >
        <div className="row g-3">
          <FormField
            className="col-12"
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
            placeholder="Write your question clearly (at least 20 characters)"
            value={form.message}
            onChange={onChange}
            error={errors.message}
          />
        </div>
      </FormModal>
    </div>
  );
}
