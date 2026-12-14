import DataTable from "../../components/common/DataTable";
import ProgressBar from "../../components/common/ProgressBar";
import StatusBadge from "../../components/common/StatusBadge";
import LineChart from "../../components/charts/LineChart";
import BarChart from "../../components/charts/BarChart";
import { gradeVariant, skillColor } from "../../utils/performanceHelpers";

const BATCH_SIZE = 32;

export default function AcademicTab({ academic, trend }) {
  const rows = academic.map((a) => ({
    ...a,
    percent: Math.round((a.score / a.maxScore) * 100),
  }));

  const best = rows.reduce(
    (b, r) => (r.percent > (b?.percent ?? -1) ? r : b),
    null,
  );
  const weakest = rows.reduce(
    (w, r) => (r.percent < (w?.percent ?? 101) ? r : w),
    null,
  );

  const chart = rows.map((r) => ({
    label: r.subject.split(" ")[0],
    value: r.percent,
  }));
  const grades = [...new Set(rows.map((r) => r.grade))];

  const columns = [
    { key: "subject", label: "Subject", sortable: true },
    {
      key: "percent",
      label: "Score",
      sortable: true,
      render: (r) => `${r.score}/${r.maxScore}`,
    },
    {
      key: "progress",
      label: "Performance",
      render: (r) => (
        <div style={{ minWidth: 130 }}>
          <ProgressBar
            value={r.percent}
            height={6}
            color={skillColor(r.percent)}
          />
        </div>
      ),
    },
    {
      key: "grade",
      label: "Grade",
      sortable: true,
      render: (r) => (
        <StatusBadge status={r.grade} variant={gradeVariant(r.grade)} />
      ),
    },
    {
      key: "rank",
      label: "Batch rank",
      sortable: true,
      render: (r) => `${r.rank} of ${BATCH_SIZE}`,
    },
  ];

  return (
    <>
      <div className="row g-3 mb-3">
        <div className="col-lg-7">
          <div className="card h-100">
            <div className="card-header">Score trend</div>
            <div className="card-body">
              <LineChart data={trend} min={50} max={100} suffix="%" />
            </div>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="card h-100">
            <div className="card-header">Score by subject</div>
            <div className="card-body">
              <BarChart data={chart} max={100} suffix="%" height={190} />
              {best && weakest && (
                <div className="small text-muted mt-3">
                  Strongest: <strong>{best.subject}</strong> ({best.percent}%).
                  Needs attention: <strong>{weakest.subject}</strong> (
                  {weakest.percent}%).
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">Academic performance</div>
        <div className="card-body">
          <DataTable
            columns={columns}
            data={rows}
            searchKeys={["subject"]}
            filters={[{ key: "grade", label: "Grade", options: grades }]}
            pageSize={8}
            emptyTitle="No results"
            emptyText="No subjects match your search."
          />
        </div>
      </div>
    </>
  );
}
