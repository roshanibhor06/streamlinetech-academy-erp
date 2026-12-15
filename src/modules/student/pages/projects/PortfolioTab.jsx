import StatusBadge from "../../components/common/StatusBadge";
import EmptyState from "../../components/common/EmptyState";

import { formatDate } from "../../utils/formatters";
import { downloadCSV, printReport } from "../../utils/downloads";
import {
  computeContributions,
  escapeHtml,
  isSubmitted,
  progressOf,
} from "../../utils/projectHelpers";

export default function PortfolioTab({
  me,
  student,
  projects,
  members,
  tasks,
  commits,
  pullRequests,
}) {
  if (!me) {
    return (
      <div className="card">
        <EmptyState
          icon="bi-person-x"
          title="No portfolio data"
          text="Your student record is not part of any project team."
        />
      </div>
    );
  }

  const entries = projects
    .filter((p) => p.teamIds.includes(me.id))
    .map((p) => {
      const rows = computeContributions({
        project: p,
        members,
        tasks,
        commits,
        pullRequests,
      });
      const mine = rows.find((r) => r.id === me.id);
      return { project: p, mine, progress: progressOf(p, tasks) };
    });

  const verified = entries.filter((e) => e.project.verified);
  const waiting = entries.filter((e) => !e.project.verified);

  const reportRows = entries.map((e) => ({
    id: e.project.id,
    project: e.project.title,
    role: e.mine.role,
    status: e.project.status,
    verified: e.project.verified ? "Yes" : "No",
    tasks: `${e.mine.tasksDone}/${e.mine.tasksTotal}`,
    commits: e.mine.commits,
    merged: e.mine.merged,
    reviews: e.mine.reviews,
    share: e.mine.share,
  }));

  const exportCsv = () =>
    downloadCSV("my-contribution-report.csv", reportRows, [
      { key: "project", label: "Project" },
      { key: "role", label: "Role" },
      { key: "status", label: "Status" },
      { key: "verified", label: "Verified by trainer" },
      { key: "tasks", label: "Tasks completed" },
      { key: "commits", label: "Commits" },
      { key: "merged", label: "PRs merged" },
      { key: "reviews", label: "Reviews" },
      { key: "share", label: "Contribution share %" },
    ]);

  const printPortfolio = () => {
    const body = `
      <p><strong>${escapeHtml(student.fullName)}</strong> · ${escapeHtml(student.id)} · ${escapeHtml(student.course)}</p>
      <table>
        <tr><th>Project</th><th>Role</th><th>Technologies</th><th>Share</th><th>Commits</th><th>Verified on</th><th>Trainer</th></tr>
        ${verified
          .map(
            (e) => `
          <tr>
            <td>${escapeHtml(e.project.title)}</td>
            <td>${escapeHtml(e.mine.role)}</td>
            <td>${escapeHtml(e.project.techStack.join(", "))}</td>
            <td>${e.mine.share}%</td>
            <td>${e.mine.commits}</td>
            <td>${escapeHtml(formatDate(e.project.review.reviewedOn))}</td>
            <td>${escapeHtml(e.project.trainer)}</td>
          </tr>`,
          )
          .join("")}
      </table>`;
    printReport("Verified Project Portfolio", body);
  };

  const Card = ({ e }) => (
    <div className="col-md-6">
      <div
        className={`card portfolio-card ${e.project.verified ? "verified" : "pending"}`}
      >
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-start gap-2">
            <div>
              <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                {e.project.title}
              </div>
              <div className="small text-muted">{e.mine.role}</div>
            </div>
            {e.project.verified ? (
              <StatusBadge status="Verified" variant="success" />
            ) : (
              <StatusBadge status="Awaiting verification" variant="warning" />
            )}
          </div>
          <div>
            {e.project.techStack.map((t) => (
              <span className="chip" key={t}>
                {t}
              </span>
            ))}
          </div>
          <div className="mini-stats">
            <div>
              <div className="num">{e.mine.share}%</div>
              <div className="lbl">Share</div>
            </div>
            <div>
              <div className="num">
                {e.mine.tasksDone}/{e.mine.tasksTotal}
              </div>
              <div className="lbl">Tasks</div>
            </div>
            <div>
              <div className="num">{e.mine.commits}</div>
              <div className="lbl">Commits</div>
            </div>
          </div>
          <div className="small text-muted">
            {e.project.verified
              ? `Verified by ${e.project.trainer} on ${formatDate(e.project.review.reviewedOn)}`
              : isSubmitted(e.project)
                ? "Submitted. Waiting for trainer approval."
                : `In progress (${e.progress}% complete). Submit and get approval to verify.`}
          </div>
          {e.project.repoUrl && (
            <a
              className="small"
              href={e.project.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <i className="bi bi-github me-1" />
              View repository
            </a>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h5 className="mb-0">{student.fullName}'s project portfolio</h5>
          <div className="small text-muted">
            Only trainer-approved projects count as verified.
          </div>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={exportCsv}
          >
            <i className="bi bi-download me-1" /> Contribution report (CSV)
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={verified.length === 0}
            onClick={printPortfolio}
          >
            <i className="bi bi-printer me-1" /> Verified portfolio (PDF)
          </button>
        </div>
      </div>

      <div className="fw-semibold mb-2" style={{ color: "var(--navy)" }}>
        Verified projects ({verified.length})
      </div>
      {verified.length === 0 ? (
        <div className="card mb-4">
          <EmptyState
            icon="bi-patch-check"
            title="No verified projects yet"
            text="Approved projects appear here."
          />
        </div>
      ) : (
        <div className="row g-3 mb-4">
          {verified.map((e) => (
            <Card key={e.project.id} e={e} />
          ))}
        </div>
      )}

      {waiting.length > 0 && (
        <>
          <div className="fw-semibold mb-2" style={{ color: "var(--navy)" }}>
            Not yet verified ({waiting.length})
          </div>
          <div className="row g-3">
            {waiting.map((e) => (
              <Card key={e.project.id} e={e} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
