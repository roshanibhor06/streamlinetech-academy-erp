import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";

export default function LeaderboardTab({ board }) {
  const top = board.slice(0, 3);
  const me = board.find((b) => b.isCurrent);
  const above = me && me.rank > 1 ? board[me.rank - 2] : null;
  const medals = ["first", "second", "third"];

  const columns = [
    {
      key: "rank",
      label: "Rank",
      sortable: true,
      render: (r) => (
        <span className={`rank-badge ${r.rank <= 3 ? "top" : ""}`}>
          {r.rank}
        </span>
      ),
    },
    {
      key: "name",
      label: "Student",
      sortable: true,
      render: (r) => (
        <span className="fw-semibold" style={{ color: "var(--navy)" }}>
          {r.name}{" "}
          {r.isCurrent && <StatusBadge status="You" variant="primary" />}
        </span>
      ),
    },
    { key: "points", label: "Points", sortable: true },
    { key: "solved", label: "Solved", sortable: true },
    {
      key: "streak",
      label: "Streak",
      sortable: true,
      render: (r) => `${r.streak} days`,
    },
  ];

  return (
    <>
      <div className="podium">
        {top.map((t, i) => (
          <div className={`podium-card ${medals[i]}`} key={t.id}>
            <div className="medal">
              <i className="bi bi-trophy-fill" />
            </div>
            <div className="pname">
              #{t.rank} {t.name}
            </div>
            <div className="ppoints">{t.points} points</div>
          </div>
        ))}
      </div>

      {me && (
        <div className="alert alert-primary small">
          You are ranked <strong>#{me.rank}</strong> with{" "}
          <strong>{me.points}</strong> points.
          {above
            ? ` You need ${above.points - me.points + 1} more points to pass ${above.name}.`
            : " You are leading the batch."}
        </div>
      )}

      <div className="card">
        <div className="card-header">Batch leaderboard</div>
        <div className="card-body">
          <DataTable
            columns={columns}
            data={board}
            searchKeys={["name"]}
            pageSize={10}
            emptyTitle="No results"
            emptyText="No student matches your search."
          />
          <div className="small text-muted mt-3">
            Other students' points are demonstration data. Your points rise as
            you complete challenges.
          </div>
        </div>
      </div>
    </>
  );
}
