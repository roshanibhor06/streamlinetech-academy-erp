import { useState } from "react";

import FormModal from "../../components/common/FormModal";
import FileUpload from "../../components/common/FileUpload";
import StatusBadge from "../../components/common/StatusBadge";
import ProgressRing from "../../components/charts/ProgressRing";
import Info from "../../components/common/InfoItem";

import { daysUntil, formatDate } from "../../utils/formatters";

export default function CompletionTab({
  internship,
  hours,
  checklist,
  finalReport,
  onUploadReport,
}) {
  const [show, setShow] = useState(false);
  const [files, setFiles] = useState([]);
  const [error, setError] = useState("");
  const [uploadKey, setUploadKey] = useState(0);

  const percent = Math.min(
    100,
    Math.round((hours / internship.hoursRequired) * 100),
  );
  const doneCount = checklist.filter((c) => c.ok).length;
  const allDone = doneCount === checklist.length;
  const daysLeft = Math.max(0, daysUntil(internship.endDate));

  const openUpload = () => {
    setFiles([]);
    setError("");
    setUploadKey((k) => k + 1);
    setShow(true);
  };

  const submit = async () => {
    if (!files[0]) return setError("Choose your final report file");
    const ok = await onUploadReport(files[0].name);
    if (ok) setShow(false);
  };

  return (
    <div className="row g-3">
      <div className="col-lg-4">
        <div className="card mb-3">
          <div className="card-header">Hours completed</div>
          <div className="card-body text-center">
            <ProgressRing
              value={percent}
              size={140}
              stroke={13}
              label="of required"
            />
            <div className="mt-3 fw-semibold" style={{ color: "var(--navy)" }}>
              {hours} of {internship.hoursRequired} hours
            </div>
            <div className="small text-muted">
              {Math.max(0, internship.hoursRequired - hours)} hours remaining
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">Internship</div>
          <div className="card-body">
            <div className="info-grid" style={{ gridTemplateColumns: "1fr" }}>
              <Info label="Organization" value={internship.organization} />
              <Info label="Role" value={internship.role} />
              <Info
                label="Period"
                value={`${formatDate(internship.startDate)} to ${formatDate(internship.endDate)}`}
              />
              <Info label="Time left" value={`${daysLeft} days`} />
            </div>
          </div>
        </div>
      </div>

      <div className="col-lg-8">
        <div className="card">
          <div className="card-header d-flex justify-content-between align-items-center">
            <span>Completion status</span>
            <StatusBadge status={allDone ? "Completed" : "In Progress"} />
          </div>
          <div className="card-body">
            <div className="small text-muted mb-2">
              {doneCount} of {checklist.length} requirements met
            </div>

            {checklist.map((c) => (
              <div className="check-row" key={c.id}>
                <i
                  className={`bi ${c.ok ? "bi-check-circle-fill ok" : "bi-circle no"}`}
                />
                <div>
                  <div>{c.label}</div>
                  <div className="small text-muted">{c.detail}</div>
                </div>
              </div>
            ))}

            <hr />

            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
              <div>
                <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                  Final internship report
                </div>
                <div className="small text-muted">
                  {finalReport
                    ? `${finalReport.name} · submitted ${formatDate(finalReport.date)}`
                    : "Not submitted yet."}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={openUpload}
              >
                <i className="bi bi-upload me-1" />{" "}
                {finalReport ? "Replace report" : "Submit report"}
              </button>
            </div>

            <button
              type="button"
              className="btn btn-outline-primary mt-3"
              disabled={!allDone}
            >
              <i className="bi bi-patch-check me-1" /> Request completion
              certificate
            </button>
            {!allDone && (
              <div className="small text-muted mt-2">
                Unlocks when every requirement is met. The mentor evaluation is
                given by your mentor, not by you.
              </div>
            )}
          </div>
        </div>
      </div>

      <FormModal
        show={show}
        title="Final internship report"
        onClose={() => setShow(false)}
        onSubmit={submit}
        submitLabel="Submit report"
      >
        <FileUpload
          key={uploadKey}
          label="Report file"
          accept=".pdf,.docx"
          maxSizeMB={10}
          hint="PDF or DOCX, up to 10 MB"
          onFilesChange={setFiles}
        />
        {error && <div className="field-error">{error}</div>}
      </FormModal>
    </div>
  );
}
