// data: [{ label, value, color }]

export default function DonutChart({
  data,
  size = 170,
  thickness = 22,
  centerValue,
  centerLabel,
}) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;

  let used = 0;

  return (
    <div className="text-center">
      <div className="ring-wrap" style={{ width: size, height: size }}>
        <svg width={size} height={size}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e8eef6"
            strokeWidth={thickness}
          />
          {total > 0 &&
            data.map((d) => {
              const length = (d.value / total) * circumference;
              const circle = (
                <circle
                  key={d.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={d.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${length} ${circumference - length}`}
                  strokeDashoffset={-used}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
              );
              used += length;
              return circle;
            })}
        </svg>
        <div className="ring-center">
          <div className="ring-value" style={{ fontSize: size / 6 }}>
            {centerValue ?? total}
          </div>
          {centerLabel && <div className="ring-label">{centerLabel}</div>}
        </div>
      </div>

      <div className="chart-legend justify-content-center">
        {data.map((d) => (
          <span key={d.label}>
            <span className="dot" style={{ background: d.color }} />
            {d.label} ({d.value})
          </span>
        ))}
      </div>
    </div>
  );
}
