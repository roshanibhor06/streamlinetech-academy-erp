import { useState } from "react";

import StatusBadge from "../../components/common/StatusBadge";

import { getAttendanceRecords } from "../../services/attendanceService";
import { getMarksAndFeedback } from "../../services/assignmentService";
import {
  getTechnicalSkills,
  getSoftSkills,
  getSkillPassport,
} from "../../services/performanceService";
import {
  getProjects,
  getTeamMembers,
  getTasks,
  getCommits,
  getPullRequests,
} from "../../services/projectService";
import {
  getInternship,
  getDiaryEntries,
} from "../../services/internshipService";

import { downloadCSV, printReport } from "../../utils/downloads";
import { computeContributions, escapeHtml } from "../../utils/projectHelpers";
import { skillLevel } from "../../utils/performanceHelpers";
import { formatDate } from "../../utils/formatters";

const who = (s) =>
  `<p><strong>${escapeHtml(s.fullName)}</strong> · ${escapeHtml(s.id)} · ${escapeHtml(s.course)}</p>`;
const table = (head, rows) =>
  `<table><tr>${head.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr>${rows
    .map(
      (r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`,
    )
    .join("")}</table>`;

const BUILDERS = {
  async attendance() {
    const rows = await getAttendanceRecords();
    downloadCSV("attendance-report.csv", rows, [
      { key: "date", label: "Date" },
      { key: "day", label: "Day" },
      { key: "status", label: "Status" },
      { key: "checkIn", label: "Check-in" },
      { key: "checkOut", label: "Check-out" },
      { key: "remarks", label: "Remarks" },
    ]);
  },
  async marks() {
    const rows = await getMarksAndFeedback();
    downloadCSV("marks-report.csv", rows, [
      { key: "title", label: "Item" },
      { key: "type", label: "Type" },
      { key: "course", label: "Course" },
      { key: "marks", label: "Marks" },
      { key: "maxMarks", label: "Maximum" },
      { key: "grade", label: "Grade" },
      { key: "feedback", label: "Feedback" },
      { key: "date", label: "Date" },
    ]);
  },
  async skills(student) {
    const [tech, soft, passport] = await Promise.all([
      getTechnicalSkills(),
      getSoftSkills(),
      getSkillPassport(),
    ]);
    const skillRows = (list) =>
      list.map((s) => [s.name, `${s.level}%`, skillLevel(s.level)]);
    printReport(
      "Skill Passport Summary",
      who(student) +
        "<h3>Verified skills</h3>" +
        table(
          ["Skill", "Level", "Verified by", "Date"],
          passport
            .filter((p) => p.date)
            .map((p) => [p.skill, p.level, p.verifiedBy, formatDate(p.date)]),
        ) +
        "<h3>Technical skills (self-assessed)</h3>" +
        table(["Skill", "Level", "Rating"], skillRows(tech)) +
        "<h3>Soft skills (self-assessed)</h3>" +
        table(["Skill", "Level", "Rating"], skillRows(soft)),
    );
  },
  async contribution(student) {
    const [projects, members, tasks, commits, prs] = await Promise.all([
      getProjects(),
      getTeamMembers(),
      getTasks(),
      getCommits(),
      getPullRequests(),
    ]);
    const me = members.find((m) => m.studentId === student.id);
    const rows = me
      ? projects
          .filter((p) => p.teamIds.includes(me.id))
          .map((p) => {
            const r = computeContributions({
              project: p,
              members,
              tasks,
              commits,
              pullRequests: prs,
            }).find((x) => x.id === me.id);
            return [
              p.title,
              r.role,
              `${r.tasksDone}/${r.tasksTotal}`,
              r.commits,
              r.merged,
              `${r.share}%`,
              p.verified ? "Yes" : "No",
            ];
          })
      : [];
    printReport(
      "Project Contribution Report",
      who(student) +
        table(
          [
            "Project",
            "Role",
            "Tasks done",
            "Commits",
            "PRs merged",
            "Share",
            "Verified",
          ],
          rows,
        ),
    );
  },
  async internship(student) {
    const [info, diary] = await Promise.all([
      getInternship(),
      getDiaryEntries(),
    ]);
    printReport(
      "Internship Diary Report",
      who(student) +
        `<p>${escapeHtml(info.role)} at ${escapeHtml(info.organization)} · Mentor: ${escapeHtml(info.mentor)}</p>` +
        table(
          ["Date", "Title", "Hours", "Status", "Mentor comment"],
          [...diary]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((d) => [
              formatDate(d.date),
              d.title,
              d.hours,
              d.status,
              d.mentorComment || "-",
            ]),
        ),
    );
  },
};

export default function ReportsTab({ reports, student, notify }) {
  const [busy, setBusy] = useState("");

  const run = async (report) => {
    const build = BUILDERS[report.key];
    if (!build) return notify("This report is not available yet");
    setBusy(report.key);
    try {
      await build(student);
      notify(
        report.format === "CSV"
          ? "Report downloaded"
          : 'Report opened. Choose "Save as PDF" in the print dialog.',
      );
    } catch (err) {
      notify(`Could not create report: ${err.message}`);
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <div className="row g-3">
        {reports.map((r) => (
          <div className="col-md-6 col-xl-4" key={r.id}>
            <div className="card h-100">
              <div className="card-body d-flex flex-column gap-2">
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                    {r.title}
                  </div>
                  <StatusBadge
                    status={r.format}
                    variant={r.format === "CSV" ? "success" : "primary"}
                  />
                </div>
                <div className="small text-muted">{r.description}</div>
                <div className="mt-auto pt-2">
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    disabled={busy === r.key}
                    onClick={() => run(r)}
                  >
                    <i
                      className={`bi ${r.format === "CSV" ? "bi-download" : "bi-printer"} me-1`}
                    />
                    {busy === r.key
                      ? "Preparing..."
                      : r.format === "CSV"
                        ? "Download CSV"
                        : "Open as PDF"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="small text-muted mt-3">
        Reports use the demonstration data from the services. Changes made in
        other modules during this session are not included until a backend
        stores them.
      </div>
    </>
  );
}
