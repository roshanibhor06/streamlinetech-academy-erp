import { useMemo } from "react";

import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import BarChart from "../../components/charts/BarChart";
import EmptyState from "../../components/common/EmptyState";

import { computeContributions } from "../../utils/projectHelpers";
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

  const chart = rows.map((r) => ({
    label: r.name.split(" ")[0],
    value: r.share,
  }));

  const columns = [
    {
      key: "name",
      label: "Member",
      sortable: true,
      render: (r) => (
        <div>
          <div className="fw-semibold" style={{ color: "var(--navy)" }}>
            {r.name}
          </div>
          <div className="small text-muted">{r.role}</div>
        </div>
      ),
    },
    {
      key: "tasksDone",
      label: "Tasks done",
      sortable: true,
      render: (r) => `${r.tasksDone}/${r.tasksTotal}`,
    },
    { key: "commits", label: "Commits", sortable: true },
    { key: "merged", label: "PRs merged", sortable: true },
    { key: "reviews", label: "Reviews", sortable: true },
    {
      key: "additions",
      label: "Lines",
      render: (r) => (
        <span>
          <span className="add-lines">+{r.additions}</span> /{" "}
          <span className="del-lines">-{r.deletions}</span>
        </span>
      ),
    },
    {
      key: "share",
      label: "Share",
      sortable: true,
      render: (r) => <strong>{r.share}%</strong>,
    },
  ];

  const exportCsv = () =>
    downloadCSV(`contribution-${project.id}.csv`, rows, [
      { key: "name", label: "Member" },
      { key: "studentId", label: "Student ID" },
      { key: "role", label: "Role" },
      { key: "tasksDone", label: "Tasks completed" },
      { key: "tasksTotal", label: "Tasks assigned" },
      { key: "commits", label: "Commits" },
      { key: "merged", label: "PRs merged" },
      { key: "reviews", label: "Reviews" },
      { key: "additions", label: "Lines added" },
      { key: "deletions", label: "Lines removed" },
      { key: "share", label: "Contribution share %" },
    ]);

  return (
    <>
      <div className="row g-3 mb-3">
        <div className="col-lg-5">
          <div className="card h-100">
            <div className="card-header">Contribution share</div>
            <div className="card-body">
              {rows.length === 0 ? (
                <EmptyState
                  icon="bi-bar-chart"
                  title="No team yet"
                  text="Add team members first."
                />
              ) : (
                <BarChart data={chart} max={100} suffix="%" height={210} />
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-7">
          <div className="card h-100">
            <div className="card-header">Individual responsibilities</div>
            <div className="card-body">
              {rows.map((r) => (
                <div className="mb-3" key={r.id}>
                  <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                    {r.name}{" "}
                    <span className="small text-muted fw-normal">
                      · {r.role}
                    </span>
                  </div>
                  {r.taskTitles.length === 0 ? (
                    <div className="small text-muted">No tasks assigned.</div>
                  ) : (
                    r.taskTitles.map((t) => (
                      <div
                        className="small d-flex justify-content-between gap-2"
                        key={t.title}
                      >
                        <span>{t.title}</span>
                        <StatusBadge status={t.status} />
                      </div>
                    ))
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">Contribution tracking</div>
        <div className="card-body">
          <DataTable
            columns={columns}
            data={rows}
            pageSize={8}
            emptyTitle="No contributions yet"
            toolbar={
              <button
                type="button"
                className="btn btn-outline-primary"
                onClick={exportCsv}
              >
                <i className="bi bi-download me-1" /> Export CSV
              </button>
            }
          />
          <div className="small text-muted mt-3">
            Demonstration formula: completed task = 10 points, commit = 5,
            merged pull request = 8, review given = 3. Share is each member's
            points as a percent of the team total.
          </div>
        </div>
      </div>
    </>
  );
}
