import { useState } from "react";

import DataTable from "../../components/common/DataTable";
import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import StatCard from "../../components/common/StatCard";
import StatusBadge from "../../components/common/StatusBadge";

import { formatDate } from "../../utils/formatters";
import { GITHUB_RE } from "../../utils/projectHelpers";

export default function GithubTab({
  project,
  team,
  commits,
  pullRequests,
  onSaveRepo,
  locked,
}) {
  const [show, setShow] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  const additions = commits.reduce((s, c) => s + c.additions, 0);
  const merged = pullRequests.filter((p) => p.status === "Merged").length;
  const open = pullRequests.filter((p) => p.status === "Open").length;
  const authors = team.map((m) => m.name);

  const openModal = () => {
    setUrl(project.repoUrl || "");
    setError("");
    setShow(true);
  };

  const submit = async () => {
    const value = url.trim();
    if (!value) return setError("Repository link is required");
    if (!GITHUB_RE.test(value))
      return setError("Use a GitHub link like https://github.com/user/repo");
    const ok = await onSaveRepo(value);
    if (ok) setShow(false);
  };

  const commitCols = [
    {
      key: "sha",
      label: "Commit",
      render: (r) => <span className="sha">{r.sha}</span>,
    },
    { key: "message", label: "Message", sortable: true },
    { key: "author", label: "Author", sortable: true },
    {
      key: "date",
      label: "Date",
      sortable: true,
      render: (r) => formatDate(r.date),
    },
    {
      key: "additions",
      label: "Changes",
      render: (r) => (
        <span>
          <span className="add-lines">+{r.additions}</span> /{" "}
          <span className="del-lines">-{r.deletions}</span>
        </span>
      ),
    },
  ];

  const prCols = [
    {
      key: "number",
      label: "#",
      sortable: true,
      render: (r) => `#${r.number}`,
    },
    { key: "title", label: "Pull request", sortable: true },
    { key: "author", label: "Author" },
    { key: "reviewer", label: "Reviewer" },
    {
      key: "openedOn",
      label: "Opened",
      sortable: true,
      render: (r) => formatDate(r.openedOn),
    },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <StatusBadge
          status={r.status}
          variant={r.status === "Merged" ? "success" : "warning"}
        />
      ),
    },
  ];

  return (
    <>
      <div className="mock-banner">
        <i className="bi bi-info-circle" />
        <span>
          Sample data: commits and pull requests are demonstration records. A
          live GitHub sync will be added when the backend is ready.
        </span>
      </div>

      <div className="card mb-3">
        <div className="card-body">
          <div className="repo-box">
            <div className="repo-icon">
              <i className="bi bi-github" />
            </div>
            <div className="flex-grow-1">
              <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                Repository
              </div>
              {project.repoUrl ? (
                <a
                  href={project.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {project.repoUrl}
                </a>
              ) : (
                <span className="text-muted">No repository linked yet.</span>
              )}
            </div>
            {!locked && (
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={openModal}
              >
                <i className="bi bi-link-45deg me-1" />
                {project.repoUrl ? "Change repository" : "Link repository"}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-git"
            label="Commits"
            value={commits.length}
            color="primary"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-plus-slash-minus"
            label="Lines added"
            value={additions}
            color="success"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-sign-merge-right"
            label="PRs merged"
            value={merged}
            color="navy"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-sign-turn-right"
            label="PRs open"
            value={open}
            color="warning"
          />
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-header">Commit tracking</div>
        <div className="card-body">
          <DataTable
            columns={commitCols}
            data={commits}
            searchKeys={["message", "sha", "author"]}
            filters={[{ key: "author", label: "Author", options: authors }]}
            pageSize={6}
            emptyTitle="No commits"
            emptyText="No commits recorded for this project."
          />
        </div>
      </div>

      <div className="card">
        <div className="card-header">Pull request tracking</div>
        <div className="card-body">
          <DataTable
            columns={prCols}
            data={pullRequests}
            searchKeys={["title", "author"]}
            filters={[
              { key: "status", label: "Status", options: ["Open", "Merged"] },
            ]}
            pageSize={6}
            emptyTitle="No pull requests"
            emptyText="No pull requests recorded for this project."
          />
        </div>
      </div>

      <FormModal
        show={show}
        title="GitHub repository"
        onClose={() => setShow(false)}
        onSubmit={submit}
        submitLabel="Save link"
      >
        <FormField
          label="Repository link"
          name="repo"
          required
          placeholder="https://github.com/your-name/your-repo"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          error={error}
        />
      </FormModal>
    </>
  );
}
