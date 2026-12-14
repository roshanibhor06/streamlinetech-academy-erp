import { useState } from "react";

import FormField from "../../components/common/FormField";
import FormModal from "../../components/common/FormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import StatusBadge from "../../components/common/StatusBadge";
import EmptyState from "../../components/common/EmptyState";

import { formatDate } from "../../utils/formatters";
import { downloadCSV, printReport } from "../../utils/downloads";
import { escapeHtml } from "../../utils/projectHelpers";
import { LEVEL_VARIANT, skillLevel } from "../../utils/performanceHelpers";

const MIN_LEVEL = 60;

export default function PassportTab({
  passport,
  setPassport,
  tech,
  student,
  notify,
}) {
  const [show, setShow] = useState(false);
  const [skillName, setSkillName] = useState("");
  const [error, setError] = useState("");
  const [toRemove, setToRemove] = useState(null);

  const verified = passport.filter((p) => p.date);
  const pending = passport.filter((p) => !p.date);
  const sorted = [
    ...verified.sort((a, b) => b.date.localeCompare(a.date)),
    ...pending,
  ];

  // Skills at Intermediate level or above that are not already in the passport
  const eligible = tech.filter(
    (s) =>
      s.level >= MIN_LEVEL &&
      !passport.some((p) =>
        p.skill.toLowerCase().includes(s.name.toLowerCase()),
      ),
  );

  const openRequest = () => {
    setSkillName("");
    setError("");
    setShow(true);
  };

  const submit = () => {
    const skill = eligible.find((s) => s.name === skillName);
    if (!skill) return setError("Select a skill");
    setPassport((prev) => [
      {
        id: Date.now(),
        skill: skill.name,
        level: skillLevel(skill.level),
        verifiedBy: "Pending verification",
        date: null,
        badge: "bi-patch-check",
      },
      ...prev,
    ]);
    setShow(false);
    notify("Verification requested from your trainer");
  };

  const confirmRemove = () => {
    setPassport((prev) => prev.filter((p) => p.id !== toRemove.id));
    setToRemove(null);
    notify("Request withdrawn");
  };

  const exportCsv = () =>
    downloadCSV(
      "skill-passport.csv",
      passport.map((p) => ({ ...p, status: p.date ? "Verified" : "Pending" })),
      [
        { key: "skill", label: "Skill" },
        { key: "level", label: "Level" },
        { key: "status", label: "Status" },
        { key: "verifiedBy", label: "Verified by" },
        { key: "date", label: "Verified on" },
      ],
    );

  const printPassport = () => {
    const rows = verified
      .map(
        (
          p,
        ) => `<tr><td>${escapeHtml(p.skill)}</td><td>${escapeHtml(p.level)}</td>
          <td>${escapeHtml(p.verifiedBy)}</td><td>${escapeHtml(formatDate(p.date))}</td></tr>`,
      )
      .join("");
    printReport(
      "Skill Passport",
      `<p><strong>${escapeHtml(student.fullName)}</strong> · ${escapeHtml(student.id)} · ${escapeHtml(student.course)}</p>
       <table><tr><th>Skill</th><th>Level</th><th>Verified by</th><th>Date</th></tr>${rows}</table>`,
    );
  };

  return (
    <>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h5 className="mb-0">Skill passport</h5>
          <div className="small text-muted">
            {verified.length} verified · {pending.length} awaiting verification.
            Only trainers can verify a skill.
          </div>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={exportCsv}
          >
            <i className="bi bi-download me-1" /> CSV
          </button>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            disabled={verified.length === 0}
            onClick={printPassport}
          >
            <i className="bi bi-printer me-1" /> Print / PDF
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={openRequest}
          >
            <i className="bi bi-plus-lg me-1" /> Request verification
          </button>
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="bi-patch-check"
            title="Your passport is empty"
            text="Request verification for a skill you have practised."
          />
        </div>
      ) : (
        <div className="row g-3">
          {sorted.map((p) => (
            <div className="col-md-6 col-xl-4" key={p.id}>
              <div
                className={`card passport-card ${p.date ? "verified" : "pending"}`}
              >
                <div className="card-body">
                  <div className="d-flex gap-3 align-items-start">
                    <div className="passport-badge">
                      <i className={`bi ${p.badge || "bi-patch-check"}`} />
                    </div>
                    <div className="flex-grow-1">
                      <div
                        className="fw-semibold"
                        style={{ color: "var(--navy)" }}
                      >
                        {p.skill}
                      </div>
                      <div className="mt-1">
                        <StatusBadge
                          status={p.level}
                          variant={LEVEL_VARIANT[p.level]}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="small text-muted mt-3">
                    {p.date ? (
                      <>
                        <i className="bi bi-patch-check-fill text-success me-1" />
                        Verified by {p.verifiedBy} on {formatDate(p.date)}
                      </>
                    ) : (
                      <>
                        <i className="bi bi-hourglass-split me-1" />
                        Awaiting trainer verification
                      </>
                    )}
                  </div>

                  {!p.date && (
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm mt-3"
                      onClick={() => setToRemove(p)}
                    >
                      Withdraw request
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <FormModal
        show={show}
        title="Request skill verification"
        onClose={() => setShow(false)}
        onSubmit={submit}
        submitLabel="Send request"
      >
        {eligible.length === 0 ? (
          <div className="small text-muted">
            No skills are eligible right now. A technical skill needs a level of
            at least {MIN_LEVEL} and must not already be in your passport.
            Update your levels in the Technical skills tab.
          </div>
        ) : (
          <>
            <FormField
              label="Skill"
              name="skill"
              type="select"
              required
              options={eligible.map((s) => s.name)}
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              error={error}
            />
            <div className="small text-muted mt-2">
              Skills at {MIN_LEVEL}% or above in your Technical skills tab can
              be sent for verification.
            </div>
          </>
        )}
      </FormModal>

      <ConfirmModal
        show={!!toRemove}
        title="Withdraw this request?"
        message={
          toRemove
            ? `Your verification request for "${toRemove.skill}" will be withdrawn.`
            : ""
        }
        confirmLabel="Withdraw"
        onConfirm={confirmRemove}
        onCancel={() => setToRemove(null)}
      />
    </>
  );
}
