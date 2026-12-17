import { useState } from "react";

import DataTable from "../../components/common/DataTable";
import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import StatusBadge from "../../components/common/StatusBadge";
import Info from "../../components/common/InfoItem";

import { formatDate, daysUntil } from "../../utils/formatters";
import { DIFF_VARIANT, effectiveStatus } from "../../utils/arenaHelpers";

export default function ChallengesTab({
  category,
  heading,
  challenges,
  onStart,
  onSubmit,
}) {
  const [viewingId, setViewingId] = useState(null);
  const [submitId, setSubmitId] = useState(null);
  const [solution, setSolution] = useState("");
  const [link, setLink] = useState("");
  const [errors, setErrors] = useState({});

  const rows = challenges
    .filter((c) => c.category === category)
    .map((c) => ({ ...c, status: effectiveStatus(c) }));

  const viewing = rows.find((r) => r.id === viewingId);
  const submitting = rows.find((r) => r.id === submitId);
  const done = rows.filter((r) => r.status === "Completed");
  const earned = done.reduce((s, r) => s + r.points, 0);

  const openSubmit = (row) => {
    setSolution("");
    setLink("");
    setErrors({});
    setSubmitId(row.id);
  };

  const submit = async () => {
    const errs = {};
    if (solution.trim().length < 30)
      errs.solution = "Describe your solution in at least 30 characters";
    if (link.trim() && !/^https?:\/\/\S+$/i.test(link.trim()))
      errs.link = "Enter a valid link starting with http:// or https://";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const ok = await onSubmit(submitting, {
      solution: solution.trim(),
      link: link.trim(),
    });
    if (ok) setSubmitId(null);
  };

  const columns = [
    {
      key: "title",
      label: "Challenge",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.title}
          </div>
          <div className="small text-muted">{r.description}</div>
        </div>
      ),
    },
    {
      key: "difficulty",
      label: "Level",
      sortable: true,
      render: (r) => (
        <StatusBadge
          status={r.difficulty}
          variant={DIFF_VARIANT[r.difficulty]}
        />
      ),
    },
    { key: "points", label: "Points", sortable: true },
    {
      key: "deadline",
      label: "Deadline",
      sortable: true,
      render: (r) => (
        <div>
          {formatDate(r.deadline)}
          {r.status !== "Completed" && r.status !== "Overdue" && (
            <div className="small text-muted">
              in {daysUntil(r.deadline)} days
            </div>
          )}
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
        <div className="fw-semibold" style={{ color: "var(--navy)" }}>
          {heading}
        </div>
        <div className="small text-muted">
          {done.length} of {rows.length} completed · {earned} points earned
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <DataTable
            columns={columns}
            data={rows}
            searchKeys={["title", "description"]}
            filters={[
              {
                key: "difficulty",
                label: "Level",
                options: ["Easy", "Medium", "Hard"],
              },
              {
                key: "status",
                label: "Status",
                options: ["Not Started", "In Progress", "Completed", "Overdue"],
              },
            ]}
            pageSize={6}
            emptyTitle="No challenges"
            emptyText="No challenges match your filters."
            actions={(row) => (
              <div className="row-actions">
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => setViewingId(row.id)}
                  aria-label="View"
                >
                  <i className="bi bi-eye" />
                </button>
                {row.status === "Not Started" && (
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => onStart(row)}
                  >
                    Start
                  </button>
                )}
                {row.status === "In Progress" && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => openSubmit(row)}
                  >
                    Submit
                  </button>
                )}
              </div>
            )}
          />
        </div>
      </div>

      <FormModal
        show={!!viewing}
        title="Challenge details"
        onClose={() => setViewingId(null)}
        hideFooter
      >
        {viewing && (
          <>
            <h5 className="mb-1">{viewing.title}</h5>
            <p className="text-muted">{viewing.description}</p>
            <div className="info-grid">
              <Info label="Category" value={viewing.category} />
              <Info label="Level" value={viewing.difficulty} />
              <Info label="Points" value={viewing.points} />
              <Info label="Deadline" value={formatDate(viewing.deadline)} />
              <div className="info-item">
                <div className="label">Status</div>
                <div className="value">
                  <StatusBadge status={viewing.status} />
                </div>
              </div>
            </div>
            {viewing.status === "Overdue" && (
              <div className="small text-danger mt-3">
                The deadline has passed, so this challenge is closed.
              </div>
            )}
          </>
        )}
      </FormModal>

      <FormModal
        show={!!submitting}
        title={submitting ? `Submit: ${submitting.title}` : "Submit"}
        size="lg"
        onClose={() => setSubmitId(null)}
        onSubmit={submit}
        submitLabel="Submit solution"
      >
        <div className="row g-3">
          <FormField
            className="col-12"
            label="Your solution or approach"
            name="solution"
            type="textarea"
            rows={6}
            required
            placeholder="Explain your solution, or paste your code"
            value={solution}
            onChange={(e) => setSolution(e.target.value)}
            error={errors.solution}
          />
          <FormField
            className="col-12"
            label="Repository or demo link (optional)"
            name="link"
            placeholder="https://github.com/your-name/solution"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            error={errors.link}
          />
          <div className="col-12 small text-muted">
            Demonstration: a valid submission is marked Completed straight away
            and awards {submitting ? submitting.points : ""} points. A real
            backend will evaluate solutions automatically or through a trainer.
          </div>
        </div>
      </FormModal>
    </>
  );
}
