import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import StatCard from "../../components/common/StatCard";
import EmptyState from "../../components/common/EmptyState";
import BarChart from "../../components/charts/BarChart";

import { formatDate } from "../../utils/formatters";
import { downloadCSV } from "../../utils/downloads";
import { weekStart } from "../../utils/internshipHelpers";

export default function LogsTab({ entries, evidence }) {
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  // Weekly summary
  const map = {};
  entries.forEach((e) => {
    const w = weekStart(e.date);
    if (!map[w])
      map[w] = {
        id: w,
        week: w,
        entries: 0,
        hours: 0,
        verified: 0,
        evidence: 0,
      };
    map[w].entries += 1;
    map[w].hours += Number(e.hours);
    if (e.status === "Verified") map[w].verified += 1;
  });
  evidence.forEach((ev) => {
    const w = weekStart(ev.linkedEntry);
    if (map[w]) map[w].evidence += 1;
  });
  const weeks = Object.values(map).sort((a, b) => b.week.localeCompare(a.week));

  const totalLogged = entries.reduce((s, e) => s + Number(e.hours), 0);
  const avg = entries.length ? (totalLogged / entries.length).toFixed(1) : 0;
  const chart = [...sorted]
    .slice(0, 7)
    .reverse()
    .map((e) => ({
      label: formatDate(e.date, { day: "2-digit", month: "short" }),
      value: Number(e.hours),
    }));

  const columns = [
    {
      key: "week",
      label: "Week",
      sortable: true,
      render: (r) => `Week of ${formatDate(r.week)}`,
    },
    { key: "entries", label: "Entries", sortable: true },
    { key: "hours", label: "Hours", sortable: true },
    {
      key: "verified",
      label: "Verified",
      render: (r) => `${r.verified}/${r.entries}`,
    },
    {
      key: "evidence",
      label: "Evidence",
      render: (r) =>
        r.evidence > 0 ? (
          <StatusBadge status={`${r.evidence} file(s)`} variant="success" />
        ) : (
          <StatusBadge status="Missing" variant="danger" />
        ),
    },
  ];

  const exportCsv = () =>
    downloadCSV("internship-activity-log.csv", sorted, [
      { key: "date", label: "Date" },
      { key: "type", label: "Type" },
      { key: "title", label: "Title" },
      { key: "activity", label: "Activity" },
      { key: "hours", label: "Hours" },
      { key: "learning", label: "Learning" },
      { key: "status", label: "Status" },
      { key: "mentorComment", label: "Mentor comment" },
    ]);

  return (
    <>
      <div className="row g-3 mb-3">
        <div className="col-lg-4">
          <div className="row g-3">
            <div className="col-6 col-lg-12">
              <StatCard
                icon="bi-clock-history"
                label="Hours in diary"
                value={totalLogged}
                sub={`${entries.length} entries`}
                color="primary"
              />
            </div>
            <div className="col-6 col-lg-12">
              <StatCard
                icon="bi-speedometer2"
                label="Average per entry"
                value={`${avg} h`}
                sub="Hours per working day"
                color="navy"
              />
            </div>
          </div>
        </div>
        <div className="col-lg-8">
          <div className="card h-100">
            <div className="card-header">Hours in the last 7 entries</div>
            <div className="card-body">
              {chart.length === 0 ? (
                <EmptyState
                  icon="bi-bar-chart"
                  title="No entries"
                  text="Add diary entries to see hours."
                />
              ) : (
                <BarChart data={chart} suffix="h" height={190} />
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-header">Weekly summary</div>
        <div className="card-body">
          <DataTable
            columns={columns}
            data={weeks}
            pageSize={6}
            emptyTitle="No logs"
            emptyText="Nothing logged yet."
          />
        </div>
      </div>

      <div className="card">
        <div className="card-header d-flex justify-content-between align-items-center">
          <span>Daily activity log</span>
          <button
            type="button"
            className="btn btn-outline-primary btn-sm"
            onClick={exportCsv}
          >
            <i className="bi bi-download me-1" /> Export CSV
          </button>
        </div>
        <div className="card-body">
          {sorted.length === 0 ? (
            <EmptyState
              icon="bi-journal"
              title="No activity yet"
              text="Your daily logs appear here."
            />
          ) : (
            sorted.map((e) => (
              <div className="log-item" key={e.id}>
                <div className="log-hours">
                  <div className="num">{e.hours}</div>
                  <div className="lbl">hours</div>
                </div>
                <div className="flex-grow-1">
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    <div
                      className="fw-semibold"
                      style={{ color: "var(--navy)" }}
                    >
                      {e.title}{" "}
                      <span className="small text-muted fw-normal">
                        · {formatDate(e.date)}
                      </span>
                    </div>
                    <StatusBadge status={e.status} />
                  </div>
                  <div className="small">{e.activity}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
