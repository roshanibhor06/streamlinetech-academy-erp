// value is 0 to 100. color: primary | success | warning | danger | navy

export default function ProgressBar({
  value,
  label,
  color = "primary",
  height = 8,
  showValue = true,
}) {
  const safe = Math.max(0, Math.min(100, Number(value) || 0));

  return (
    <div>
      {(label || showValue) && (
        <div className="app-progress-head">
          <span>{label}</span>
          {showValue && <strong>{safe}%</strong>}
        </div>
      )}
      <div className="app-progress" style={{ height }}>
        <div
          className={`app-progress-fill ${color}`}
          style={{ width: `${safe}%` }}
        />
      </div>
    </div>
  );
}
