import StatCard from "../../components/common/StatCard";
import StatusBadge from "../../components/common/StatusBadge";
import ProgressBar from "../../components/common/ProgressBar";

import { formatDate } from "../../utils/formatters";
import { achievementProgress, isEarned } from "../../utils/arenaHelpers";

export default function AchievementsTab({ achievements, ctx }) {
  const items = achievements.map((a) => ({
    ...a,
    earnedNow: isEarned(a, ctx),
    progress: achievementProgress(a, ctx),
  }));
  const earned = items.filter((a) => a.earnedNow);
  const points = earned.reduce((s, a) => s + a.points, 0);
  const possible = items.reduce((s, a) => s + a.points, 0);

  return (
    <>
      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <StatCard
            icon="bi-award"
            label="Badges earned"
            value={`${earned.length}/${items.length}`}
            color="warning"
          />
        </div>
        <div className="col-md-4">
          <StatCard
            icon="bi-stars"
            label="Achievement points"
            value={points}
            sub={`of ${possible} possible`}
            color="primary"
          />
        </div>
        <div className="col-md-4">
          <StatCard
            icon="bi-lock"
            label="Still locked"
            value={items.length - earned.length}
            color="navy"
          />
        </div>
      </div>

      <div className="row g-3">
        {items.map((a) => (
          <div className="col-md-6 col-xl-4" key={a.id}>
            <div className={`card badge-card ${a.earnedNow ? "" : "locked"}`}>
              <div className="card-body">
                <div className="d-flex gap-3 align-items-start">
                  <div className="badge-icon">
                    <i className={`bi ${a.earnedNow ? a.icon : "bi-lock"}`} />
                  </div>
                  <div className="flex-grow-1">
                    <div className="d-flex justify-content-between gap-2">
                      <div
                        className="fw-semibold"
                        style={{ color: "var(--navy)" }}
                      >
                        {a.title}
                      </div>
                      <StatusBadge
                        status={`+${a.points}`}
                        variant={a.earnedNow ? "success" : "neutral"}
                      />
                    </div>
                    <div className="small text-muted">{a.description}</div>
                  </div>
                </div>

                <div className="mt-3 small">
                  {a.earnedNow ? (
                    <span className="text-success">
                      <i className="bi bi-check-circle-fill me-1" />
                      {a.date
                        ? `Earned on ${formatDate(a.date)}`
                        : "Earned just now"}
                    </span>
                  ) : a.progress ? (
                    <>
                      <ProgressBar
                        value={Math.round(
                          (a.progress.current / a.progress.target) * 100,
                        )}
                        height={6}
                        showValue={false}
                      />
                      <div className="text-muted mt-1">
                        {a.progress.text ||
                          `${a.progress.current} of ${a.progress.target} done`}
                      </div>
                    </>
                  ) : (
                    <span className="text-muted">Locked</span>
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
