// data: [{ label, value }]. max defaults to the largest value.

export default function BarChart({
  data,
  height = 200,
  color = "var(--primary)",
  max,
  suffix = "",
}) {
  const top = max || Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="bar-chart" style={{ height }}>
      {data.map((d) => (
        <div className="bar-col" key={d.label}>
          <div className="bar-value">
            {d.value}
            {suffix}
          </div>
          <div
            className="bar-fill"
            style={{
              height: `${(d.value / top) * (height - 50)}px`,
              background: d.color || color,
            }}
          />
          <div className="bar-label">{d.label}</div>
        </div>
      ))}
    </div>
  );
}
