// Small summary tile used on dashboards and page tops.
// color: primary | success | warning | danger | navy

export default function StatCard({
  icon,
  label,
  value,
  sub,
  color = "primary",
}) {
  return (
    <div className="card stat-card">
      <div className={`stat-icon ${color}`}>
        <i className={`bi ${icon}`} />
      </div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  );
}
