// data: [{ label, value }]. Draws a line with a soft area under it.

export default function LineChart({
  data,
  color = "#3478c8",
  min = 0,
  max,
  suffix = "",
}) {
  const W = 600;
  const H = 220;
  const pad = { top: 20, right: 20, bottom: 32, left: 36 };

  const top = max ?? Math.max(...data.map((d) => d.value), 1);
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const x = (i) =>
    pad.left +
    (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const y = (v) => pad.top + innerH - ((v - min) / (top - min || 1)) * innerH;

  const points = data.map((d, i) => `${x(i)},${y(d.value)}`).join(" ");
  const area = `${x(0)},${pad.top + innerH} ${points} ${x(data.length - 1)},${pad.top + innerH}`;

  const gridValues = [0, 0.25, 0.5, 0.75, 1].map((f) =>
    Math.round(min + f * (top - min)),
  );

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img">
      {gridValues.map((g) => (
        <g key={g}>
          <line
            x1={pad.left}
            x2={W - pad.right}
            y1={y(g)}
            y2={y(g)}
            stroke="#e8eef6"
          />
          <text
            x={pad.left - 8}
            y={y(g) + 4}
            textAnchor="end"
            fontSize="11"
            fill="#64748b"
          >
            {g}
            {suffix}
          </text>
        </g>
      ))}

      <polygon points={area} fill={color} opacity="0.1" />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {data.map((d, i) => (
        <g key={d.label}>
          <circle
            cx={x(i)}
            cy={y(d.value)}
            r="4"
            fill="#fff"
            stroke={color}
            strokeWidth="2.5"
          >
            <title>
              {d.label}: {d.value}
              {suffix}
            </title>
          </circle>
          <text
            x={x(i)}
            y={H - 10}
            textAnchor="middle"
            fontSize="11"
            fill="#64748b"
          >
            {d.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
