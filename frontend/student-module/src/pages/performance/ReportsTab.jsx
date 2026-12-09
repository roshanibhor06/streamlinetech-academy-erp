import { useState } from "react";

import DataTable from "../../components/common/DataTable";
import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import StatusBadge from "../../components/common/StatusBadge";

import { formatDate } from "../../utils/formatters";
import { downloadCSV, printReport } from "../../utils/downloads";
import { escapeHtml, todayISO } from "../../utils/projectHelpers";
import { skillLevel } from "../../utils/performanceHelpers";
import { validate, required, minLength } from "../../utils/validators";

const TYPES = ["Monthly", "Quarterly", "Full progress"];

export default function ReportsTab({
  reports,
  setReports,
  student,
  academic,
  tech,
  soft,
  passport,
  notify,
}) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ type: "", period: "" });
  const [errors, setErrors] = useState({});

  const onChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const openGenerate = () => {
    setForm({ type: "", period: "" });
    setErrors({});
    setShow(true);
  };

  const submit = () => {
    const errs = validate(form, {
      type: [required("Report type")],
      period: [required("Period"), minLength(3, "Period")],
    });
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setReports((prev) => [
      {
        id: Date.now(),
        title: `${form.type} Performance Report: ${form.period.trim()}`,
        period: form.period.trim(),
        generatedOn: todayISO(),
        type: form.type,
      },
      ...prev,
    ]);
    setShow(false);
    notify("Report generated");
  };

  const csvRows = () => [
    ...academic.map((a) => ({
      section: "Academic",
      item: a.subject,
      value: `${a.score}/${a.maxScore}`,
      detail: `Grade ${a.grade}, batch rank ${a.rank}`,
    })),
    ...tech.map((s) => ({
      section: "Technical skill",
      item: s.name,
      value: `${s.level}%`,
      detail: skillLevel(s.level),
    })),
    ...soft.map((s) => ({
      section: "Soft skill",
      item: s.name,
      value: `${s.level}%`,
      detail: skillLevel(s.level),
    })),
  ];

  const downloadReport = (report) =>
    downloadCSV(
      `${report.title.replace(/[^\w]+/g, "-").toLowerCase()}.csv`,
      csvRows(),
      [
        { key: "section", label: "Section" },
        { key: "item", label: "Item" },
        { key: "value", label: "Value" },
        { key: "detail", label: "Detail" },
      ],
    );

  const printOne = (report) => {
    const academicRows = academic
      .map(
        (a) =>
          `<tr><td>${escapeHtml(a.subject)}</td><td>${a.score}/${a.maxScore}</td><td>${escapeHtml(a.grade)}</td><td>${a.rank}</td></tr>`,
      )
      .join("");
    const skillRows = (list) =>
      list
        .map(
          (s) =>
            `<tr><td>${escapeHtml(s.name)}</td><td>${s.level}%</td><td>${skillLevel(s.level)}</td></tr>`,
        )
        .join("");
    const verifiedRows = passport
      .filter((p) => p.date)
      .map(
        (p) =>
          `<tr><td>${escapeHtml(p.skill)}</td><td>${escapeHtml(p.level)}</td><td>${escapeHtml(p.verifiedBy)}</td></tr>`,
      )
      .join("");

    printReport(
      report.title,
      `<p><strong>${escapeHtml(student.fullName)}</strong> · ${escapeHtml(student.id)} · ${escapeHtml(student.course)}</p>
       <p>Period: ${escapeHtml(report.period)} · Generated on ${escapeHtml(formatDate(report.generatedOn))}</p>
       <h3>Academic performance</h3>
       <table><tr><th>Subject</th><th>Score</th><th>Grade</th><th>Batch rank</th></tr>${academicRows}</table>
       <h3>Technical skills</h3>
       <table><tr><th>Skill</th><th>Level</th><th>Rating</th></tr>${skillRows(tech)}</table>
       <h3>Soft skills</h3>
       <table><tr><th>Skill</th><th>Level</th><th>Rating</th></tr>${skillRows(soft)}</table>
       <h3>Verified skills</h3>
       <table><tr><th>Skill</th><th>Level</th><th>Verified by</th></tr>${verifiedRows}</table>`,
    );
  };

  const columns = [
    {
      key: "title",
      label: "Report",
      sortable: true,
      render: (r) => (
        <span>
          <i className="bi bi-file-earmark-bar-graph text-primary me-2" />
          {r.title}
        </span>
      ),
    },
    {
      key: "type",
      label: "Type",
      sortable: true,
      render: (r) => <StatusBadge status={r.type} variant="primary" />,
    },
    { key: "period", label: "Period" },
    {
      key: "generatedOn",
      label: "Generated",
      sortable: true,
      render: (r) => formatDate(r.generatedOn),
    },
  ];

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>Performance reports</span>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={openGenerate}
        >
          <i className="bi bi-plus-lg me-1" /> Generate report
        </button>
      </div>
      <div className="card-body">
        <DataTable
          columns={columns}
          data={reports}
          searchKeys={["title", "period"]}
          filters={[{ key: "type", label: "Type", options: TYPES }]}
          pageSize={8}
          emptyTitle="No reports"
          emptyText="Generate a report to see it here."
          actions={(row) => (
            <div className="row-actions">
              <button
                type="button"
                className="action-btn"
                title="Download CSV"
                onClick={() => downloadReport(row)}
                aria-label="Download CSV"
              >
                <i className="bi bi-download" />
              </button>
              <button
                type="button"
                className="action-btn"
                title="Print or save as PDF"
                onClick={() => printOne(row)}
                aria-label="Print"
              >
                <i className="bi bi-printer" />
              </button>
            </div>
          )}
        />
        <div className="small text-muted mt-3">
          In this demonstration every report shows your current data. A real
          backend will store each report as it was on its date.
        </div>
      </div>

      <FormModal
        show={show}
        title="Generate report"
        onClose={() => setShow(false)}
        onSubmit={submit}
        submitLabel="Generate"
      >
        <div className="row g-3">
          <FormField
            className="col-12"
            label="Report type"
            name="type"
            type="select"
            required
            options={TYPES}
            value={form.type}
            onChange={onChange}
            error={errors.type}
          />
          <FormField
            className="col-12"
            label="Period"
            name="period"
            required
            placeholder="for example Dec 2026 or Q4 2026"
            value={form.period}
            onChange={onChange}
            error={errors.period}
          />
        </div>
      </FormModal>
    </div>
  );
}
