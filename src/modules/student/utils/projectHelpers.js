export const GITHUB_RE = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/;

export const TASK_STATUSES = ["Pending", "In Progress", "Completed"];
export const PRIORITIES = ["High", "Medium", "Low"];
export const PRIORITY_VARIANT = {
  High: "danger",
  Medium: "warning",
  Low: "neutral",
};
export const REVIEW_VARIANT = {
  Approved: "success",
  "Under Review": "warning",
  "Changes Requested": "danger",
  "Not Submitted": "neutral",
};

const pad = (n) => String(n).padStart(2, "0");

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// A member's role can differ per project, so roles are stored on the project.
export const roleOf = (project, member) =>
  project.roles?.[member.id] || member.role;

export const teamOf = (project, members) =>
  members.filter((m) => project.teamIds.includes(m.id));

export const isSubmitted = (p) => p.status === "Completed" || !!p.submittedOn;

// Progress comes from tasks when the project has any, otherwise the stored value.
export function progressOf(project, tasks) {
  const list = tasks.filter((t) => t.projectId === project.id);
  if (!list.length) return project.progress || 0;
  return Math.round(
    (list.filter((t) => t.status === "Completed").length / list.length) * 100,
  );
}

/*
  Contribution score (demonstration formula):
  completed task = 10, commit = 5, merged pull request = 8, review given = 3.
  Share is each member's score as a percent of the team's total.
*/
export function computeContributions({
  project,
  members,
  tasks,
  commits,
  pullRequests,
}) {
  const pid = project.id;
  const rows = teamOf(project, members).map((m) => {
    const myTasks = tasks.filter(
      (t) => t.projectId === pid && t.assigneeId === m.id,
    );
    const done = myTasks.filter((t) => t.status === "Completed").length;
    const myCommits = commits.filter(
      (c) => c.projectId === pid && c.author === m.name,
    );
    const myPRs = pullRequests.filter(
      (p) => p.projectId === pid && p.author === m.name,
    );
    const merged = myPRs.filter((p) => p.status === "Merged").length;
    const reviews = pullRequests.filter(
      (p) => p.projectId === pid && p.reviewer === m.name,
    ).length;
    const additions = myCommits.reduce((s, c) => s + c.additions, 0);
    const deletions = myCommits.reduce((s, c) => s + c.deletions, 0);

    return {
      id: m.id,
      name: m.name,
      studentId: m.studentId,
      role: roleOf(project, m),
      tasksTotal: myTasks.length,
      tasksDone: done,
      taskTitles: myTasks.map((t) => ({ title: t.title, status: t.status })),
      commits: myCommits.length,
      merged,
      reviews,
      additions,
      deletions,
      score: done * 10 + myCommits.length * 5 + merged * 8 + reviews * 3,
    };
  });

  const total = rows.reduce((s, r) => s + r.score, 0);
  return rows.map((r) => ({
    ...r,
    share: total ? Math.round((r.score / total) * 100) : 0,
  }));
}

// Makes text safe to place inside generated HTML (used by printable reports).
export function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
