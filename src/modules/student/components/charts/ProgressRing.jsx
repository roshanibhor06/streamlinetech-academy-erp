// Circular progress indicator. value is 0 to 100.

export default function ProgressRing({
  value,
  size = 110,
  stroke = 10,
  color = "var(--primary)",
  trackColor = "#e8eef6",
  label,
}) {
  const safe = Math.max(0, Math.min(100, Number(value) || 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;

  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset 0.5s ease" }}
        />
      </svg>
      <div className="ring-center">
        <div className="ring-value" style={{ fontSize: size / 4.5 }}>
          {safe}%
        </div>
        {label && <div className="ring-label">{label}</div>}
      </div>
    </div>
  );
}
