import { useMemo } from "react";

import ProgressBar from "../../components/common/ProgressBar";
import StatusBadge from "../../components/common/StatusBadge";
import EmptyState from "../../components/common/EmptyState";

import { computeContributions } from "../../utils/projectHelpers";
import { initialsOf } from "../../utils/formatters";
import { downloadCSV } from "../../utils/downloads";

export default function ContributionsTab({
  project,
  members,
  tasks,
  commits,
  pullRequests,
}) {
  const rows = useMemo(
    () =>
      computeContributions({ project, members, tasks, commits, pullRequests }),
    [project, members, tasks, commits, pullRequests],
  );

  const exportCsv = () =>
    downloadCSV(`contribution-${project.id}.csv`, rows, [
      { key: "name", label: "Member" },
      { key: "studentId", label: "Student ID" },
      { key: "role", label: "Role" },
      { key: "tasksDone", label: "Tasks completed" },
      { key: "tasksTotal", label: "Tasks assigned" },
      { key: "commits", label: "Commits" },
      { key: "merged", label: "PRs merged" },
      { key: "share", label: "Contribution share %" },
    ]);

  if (rows.length === 0) {
    return (
      <div className="card">
        <EmptyState
          icon="bi-people"
          title="No team members yet"
          text="Add team members in the Team tab to view individual contributions."
        />
      </div>
    );
  }

  return (
    <>
      <div className="card mb-3">
        <div className="card-body d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <div className="fw-semibold" style={{ color: "var(--navy)" }}>
              Team Contributions
            </div>
            <div className="small text-muted">
              Clear summary of each member&apos;s work share, completed tasks,
              and GitHub activity.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={exportCsv}
          >
            <i className="bi bi-download me-1" /> Export CSV
          </button>
        </div>
      </div>

      <div className="row g-3">
        {rows.map((r) => (
          <div className="col-md-6" key={r.id}>
            <div className="card member-card h-100">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center gap-2">
                  <div className="d-flex align-items-center gap-2">
                    <div className="trainer-avatar">
                      {initialsOf(r.name)}
                    </div>
                    <div>
                      <div
                        className="fw-semibold"
                        style={{ color: "var(--navy)" }}
                      >
                        {r.name}
                      </div>
                      <div className="small text-muted">{r.role}</div>
                    </div>
                  </div>
                  <StatusBadge status={`${r.share}% share`} variant="primary" />
                </div>

                <ProgressBar
                  label="Overall contribution"
                  value={r.share}
                  color={r.share >= 35 ? "success" : "primary"}
                />

                <div className="mini-stats">
                  <div className="p-2 rounded bg-light">
                    <div className="num">
                      {r.tasksDone}/{r.tasksTotal}
                    </div>
                    <div className="lbl">Tasks Done</div>
                  </div>
                  <div className="p-2 rounded bg-light">
                    <div className="num">{r.commits}</div>
                    <div className="lbl">Commits</div>
                  </div>
                  <div className="p-2 rounded bg-light">
                    <div className="num">{r.merged}</div>
                    <div className="lbl">PRs Merged</div>
                  </div>
                </div>

                <div>
                  <div className="small fw-semibold text-muted mb-1">
                    Assigned tasks
                  </div>
                  {r.taskTitles.length === 0 ? (
                    <div className="small text-muted">No tasks assigned yet.</div>
                  ) : (
                    <div className="d-flex flex-column gap-1">
                      {r.taskTitles.map((t) => (
                        <div
                          className="small d-flex justify-content-between align-items-center gap-2"
                          key={t.title}
                        >
                          <span className="text-truncate">{t.title}</span>
                          <StatusBadge status={t.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
