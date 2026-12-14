import StatCard from "../../components/common/StatCard";
import StatusBadge from "../../components/common/StatusBadge";
import ProgressBar from "../../components/common/ProgressBar";
import EmptyState from "../../components/common/EmptyState";

import { formatDate, initialsOf } from "../../utils/formatters";

export default function MentorTab({
  internship,
  entries,
  evidence,
  goToDiary,
}) {
  const count = (list, s) => list.filter((x) => x.status === s).length;
  const rejected = entries.filter((e) => e.status === "Rejected");
  const pending = entries.filter((e) => e.status === "Pending");
  const verified = entries.filter(
    (e) => e.status === "Verified" && e.mentorComment,
  );
  const rate = entries.length
    ? Math.round((count(entries, "Verified") / entries.length) * 100)
    : 0;

  return (
    <>
      <div className="row g-3 mb-3">
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-patch-check"
            label="Entries verified"
            value={count(entries, "Verified")}
            sub={`of ${entries.length}`}
            color="success"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-hourglass-split"
            label="Awaiting review"
            value={count(entries, "Pending")}
            color="warning"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-x-circle"
            label="Needs correction"
            value={count(entries, "Rejected")}
            color="danger"
          />
        </div>
        <div className="col-6 col-xl-3">
          <StatCard
            icon="bi-paperclip"
            label="Evidence verified"
            value={`${count(evidence, "Verified")}/${evidence.length}`}
            color="primary"
          />
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-4">
          <div className="card mb-3">
            <div className="card-header">Your mentor</div>
            <div className="card-body">
              <div className="d-flex gap-3 align-items-center mb-3">
                <div className="trainer-avatar">
                  {initialsOf(internship.mentor)}
                </div>
                <div>
                  <div className="fw-semibold" style={{ color: "var(--navy)" }}>
                    {internship.mentor}
                  </div>
                  <div className="small text-muted">
                    {internship.organization}
                  </div>
                </div>
              </div>
              <a
                className="btn btn-outline-primary btn-sm"
                href={`mailto:${internship.mentorEmail}`}
              >
                <i className="bi bi-envelope me-1" /> Email mentor
              </a>
            </div>
          </div>

          <div className="card">
            <div className="card-header">Verification rate</div>
            <div className="card-body">
              <ProgressBar
                label="Entries verified"
                value={rate}
                color={rate >= 75 ? "success" : "primary"}
              />
              <div className="small text-muted mt-3">
                Only your mentor can verify entries and evidence. You can
                correct rejected entries.
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="card mb-3">
            <div className="card-header">
              Needs your action ({rejected.length})
            </div>
            <div className="card-body">
              {rejected.length === 0 ? (
                <EmptyState
                  icon="bi-check2-circle"
                  title="Nothing to fix"
                  text="No entries were rejected."
                />
              ) : (
                rejected.map((e) => (
                  <div className="log-item" key={e.id}>
                    <div className="flex-grow-1">
                      <div className="d-flex justify-content-between gap-2">
                        <div
                          className="fw-semibold"
                          style={{ color: "var(--navy)" }}
                        >
                          {e.title}{" "}
                          <span className="small text-muted fw-normal">
                            · {formatDate(e.date)}
                          </span>
                        </div>
                        <StatusBadge status="Rejected" />
                      </div>
                      <div className="comment-box reject">
                        <strong>Mentor:</strong>{" "}
                        {e.mentorComment || "No comment given."}
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm mt-2"
                        onClick={goToDiary}
                      >
                        Correct in Diary
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card mb-3">
            <div className="card-header">
              Awaiting mentor review ({pending.length})
            </div>
            <div className="card-body">
              {pending.length === 0 ? (
                <EmptyState
                  icon="bi-inbox"
                  title="All reviewed"
                  text="No entries are waiting."
                />
              ) : (
                pending.map((e) => (
                  <div className="log-item" key={e.id}>
                    <div className="flex-grow-1 d-flex justify-content-between gap-2">
                      <div>
                        <div
                          className="fw-semibold"
                          style={{ color: "var(--navy)" }}
                        >
                          {e.title}
                        </div>
                        <div className="small text-muted">
                          {formatDate(e.date)} · {e.hours} hours
                        </div>
                      </div>
                      <StatusBadge status="Pending" />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header">Recent mentor comments</div>
            <div className="card-body">
              {verified.length === 0 ? (
                <div className="small text-muted">No comments yet.</div>
              ) : (
                verified.map((e) => (
                  <div className="log-item" key={e.id}>
                    <div className="flex-grow-1">
                      <div
                        className="fw-semibold"
                        style={{ color: "var(--navy)" }}
                      >
                        {e.title}{" "}
                        <span className="small text-muted fw-normal">
                          · {formatDate(e.date)}
                        </span>
                      </div>
                      <div className="comment-box">{e.mentorComment}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
