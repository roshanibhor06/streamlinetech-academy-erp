import { useState } from "react";

import StatusBadge from "../../components/common/StatusBadge";
import EmptyState from "../../components/common/EmptyState";
import ConfirmModal from "../../components/common/ConfirmModal";

import { formatDate, daysUntil } from "../../utils/formatters";

const TYPES = ["Coding", "Technical", "Aptitude", "Real-world"];

export default function CompetitionsTab({ competitions, onToggle }) {
  const [type, setType] = useState("");
  const [toWithdraw, setToWithdraw] = useState(null);

  const list = competitions
    .filter((c) => !type || c.type === type)
    .sort((a, b) =>
      a.status === b.status
        ? a.date.localeCompare(b.date)
        : a.status === "Upcoming"
          ? -1
          : 1,
    );

  return (
    <>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
        <div className="fw-semibold" style={{ color: "var(--navy)" }}>
          Competitions
        </div>
        <select
          className="form-select form-select-sm"
          style={{ width: "auto" }}
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">Type: All</option>
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {list.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="bi-trophy"
            title="No competitions"
            text="Nothing matches this filter."
          />
        </div>
      ) : (
        <div className="row g-3">
          {list.map((c) => {
            const upcoming = c.status === "Upcoming";
            const days = daysUntil(c.date);
            return (
              <div className="col-md-6 col-xl-4" key={c.id}>
                <div className="card comp-card">
                  <div className="card-body d-flex flex-column gap-2">
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <div
                        className="fw-semibold"
                        style={{ color: "var(--navy)" }}
                      >
                        {c.title}
                      </div>
                      <StatusBadge status={c.status} />
                    </div>
                    <div>
                      <span className="chip">{c.type}</span>
                    </div>
                    <div className="small text-muted">
                      <i className="bi bi-calendar3 me-1" />
                      {formatDate(c.date)}
                      {upcoming ? ` · in ${days} days` : ""}
                    </div>
                    <div className="small text-muted">
                      <i className="bi bi-people me-1" />
                      {c.participants} participants
                    </div>
                    <div className="small text-muted">
                      <i className="bi bi-gift me-1" />
                      {c.prize}
                    </div>

                    <div className="mt-auto pt-2">
                      {upcoming ? (
                        c.registered ? (
                          <div className="d-flex align-items-center gap-2">
                            <StatusBadge
                              status="Registered"
                              variant="success"
                            />
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => setToWithdraw(c)}
                            >
                              Withdraw
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onToggle(c, true)}
                          >
                            Register
                          </button>
                        )
                      ) : (
                        <div className="small text-muted">
                          {c.registered
                            ? "You took part in this competition."
                            : "You did not take part."}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        show={!!toWithdraw}
        title="Withdraw registration?"
        message={
          toWithdraw
            ? `You will no longer take part in "${toWithdraw.title}".`
            : ""
        }
        confirmLabel="Withdraw"
        onConfirm={() => {
          onToggle(toWithdraw, false);
          setToWithdraw(null);
        }}
        onCancel={() => setToWithdraw(null)}
      />
    </>
  );
}
