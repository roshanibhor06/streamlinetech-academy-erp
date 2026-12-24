import { COLORS } from '../styles/colors.js';
// Dependency-free SVG charts styled in the Streamline Tech ERP palette.
export const PALETTE = [COLORS.primary, COLORS.ice, COLORS.navy, COLORS.success, COLORS.warning, COLORS.purple];

const nice = (max) => {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  const n = max / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
};

function Axes({ top, bottom, left, right, ticks, max, format }) {
  return ticks.map((t, idx) => {
    const y = bottom - ((bottom - top) * t) / max;
    return (
      <g key={t}>
        <line
          x1={left}
          x2={right}
          y1={y}
          y2={y}
          stroke={COLORS.border}
          strokeDasharray={idx === 0 ? undefined : '3 4'}
        />
        <text x={left - 8} y={y + 4} textAnchor="end" fontSize="11" fill={COLORS.muted}>
          {format(t)}
        </text>
      </g>
    );
  });
}

function Legend({ series }) {
  if (series.length < 2) return null;
  return (
    <div className="legend">
      {series.map((s, i) => (
        <span key={s.name}>
          <i style={{ backgroundColor: s.color || PALETTE[i % PALETTE.length] }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}

export function BarChart({ labels, series, height = 190, width: W = 560, format = (v) => v }) {
  if (!labels.length) return <p className="sub chart-empty">No chart data available.</p>;
  const H = height;
  const L = 44, R = W - 10, T = 12, B = H - 28;
  const max = nice(Math.max(...series.flatMap((s) => s.values), 1));
  const ticks = [0, max / 2, max];
  const slot = (R - L) / labels.length;
  const bw = Math.min(22, (slot * 0.55) / series.length);
  const every = slot < 42 ? 2 : 1;
  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Bar chart">
        <Axes top={T} bottom={B} left={L} right={R} ticks={ticks} max={max} format={format} />
        {labels.map((lb, i) => (
          <g key={lb + i}>
            {series.map((s, j) => {
              const val = Number(s.values[i]) || 0;
              const h = ((B - T) * val) / max;
              const x = L + slot * i + slot / 2 - (bw * series.length) / 2 + bw * j;
              return (
                <rect
                  key={s.name}
                  x={x}
                  y={B - h}
                  width={Math.max(bw - 2, 4)}
                  height={Math.max(h, 0)}
                  rx="4"
                  fill={s.color || PALETTE[j % PALETTE.length]}
                >
                  <title>{`${lb} · ${s.name}: ${format(val)}`}</title>
                </rect>
              );
            })}
            {i % every === 0 && (
              <text x={L + slot * i + slot / 2} y={H - 8} textAnchor="middle" fontSize="11" fill={COLORS.muted}>
                {lb}
              </text>
            )}
          </g>
        ))}
      </svg>
      <Legend series={series} />
    </div>
  );
}

export function LineChart({ labels, series, height = 220, width: W = 600, format = (v) => v, max: fixedMax }) {
  if (!labels.length) return <p className="sub chart-empty">No trend data available.</p>;
  const H = height;
  const L = 44, R = W - 12, T = 12, B = H - 28;
  const max = fixedMax || nice(Math.max(...series.flatMap((s) => s.values), 1));
  const ticks = [0, max / 2, max];
  const step = labels.length > 1 ? (R - L) / (labels.length - 1) : 0;
  const px = (i) => (labels.length > 1 ? L + step * i : (L + R) / 2);
  const py = (v) => B - ((B - T) * (Number(v) || 0)) / max;
  const every = Math.ceil(labels.length / 8);
  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Line chart">
        <Axes top={T} bottom={B} left={L} right={R} ticks={ticks} max={max} format={format} />
        {series.map((s, j) => {
          const color = s.color || PALETTE[j % PALETTE.length];
          const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${px(i)} ${py(v)}`).join(' ');
          const area =
            series.length === 1 && s.values.length > 1
              ? `${d} L${px(s.values.length - 1)} ${B} L${px(0)} ${B} Z`
              : '';
          return (
            <g key={s.name}>
              {area && <path d={area} fill={color} fillOpacity="0.08" />}
              <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {s.values.map((v, i) => (
                <circle key={i} cx={px(i)} cy={py(v)} r="4" fill={COLORS.white} stroke={color} strokeWidth="2">
                  <title>{`${labels[i]} · ${s.name}: ${format(v)}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
        {labels.map((lb, i) =>
          i % every === 0 ? (
            <text key={lb + i} x={px(i)} y={H - 8} textAnchor="middle" fontSize="11" fill={COLORS.muted}>
              {lb}
            </text>
          ) : null,
        )}
      </svg>
      <Legend series={series} />
    </div>
  );
}

export function Donut({
  data,
  centerValue = null,
  centerLabel = 'Total',
  showPct = true,
  emptyText = 'No data available.',
}) {
  const valid = (Array.isArray(data) ? data : []).filter((d) => Number(d.value) > 0);
  const total = valid.reduce((a, d) => a + Number(d.value), 0);
  if (!total) return <p className="sub chart-empty">{emptyText}</p>;
  const R = 62;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const displayCenter = centerValue !== null && centerValue !== undefined ? centerValue : total;

  return (
    <div className="donut">
      <svg viewBox="0 0 160 160" width="176" height="176" role="img" aria-label="Donut chart">
        <circle cx="80" cy="80" r={R} fill="none" stroke={COLORS.bg} strokeWidth="20" />
        <g transform="rotate(-90 80 80)">
          {valid.map((d, i) => {
            const val = Number(d.value);
            const len = (val / total) * C;
            const pctVal = Math.round((val / total) * 100);
            const el = (
              <circle
                key={d.label}
                cx="80"
                cy="80"
                r={R}
                fill="none"
                stroke={d.color || PALETTE[i % PALETTE.length]}
                strokeWidth="20"
                strokeDasharray={`${Math.max(len - (valid.length > 1 ? 1.5 : 0), 0)} ${C}`}
                strokeDashoffset={-offset}
              >
                <title>{`${d.label}: ${val} (${pctVal}%)`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
        </g>
        <text x="80" y="77" textAnchor="middle" fontSize="24" fontWeight="700" fill={COLORS.navy}>
          {displayCenter}
        </text>
        <text x="80" y="96" textAnchor="middle" fontSize="11" fill={COLORS.muted}>
          {centerLabel}
        </text>
      </svg>
      <ul className="dlegend">
        {valid.map((d, i) => {
          const val = Number(d.value);
          const pctVal = Math.round((val / total) * 100);
          return (
            <li key={d.label}>
              <i style={{ backgroundColor: d.color || PALETTE[i % PALETTE.length] }} />
              <span>{d.label}</span>
              <b>{showPct ? `${val} (${pctVal}%)` : val}</b>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function HBars({ data, max, format = (v) => v }) {
  if (!data.length) return <p className="sub chart-empty">No data available.</p>;
  const m = max || Math.max(...data.map((d) => Number(d.value) || 0), 1);
  return (
    <div className="hbars">
      {data.map((d, i) => {
        const val = Number(d.value) || 0;
        return (
          <div className="hb" key={d.label} title={`${d.label}: ${format(val)}`}>
            <span className="hb-l">{d.label}</span>
            <span className="hb-t">
              <span
                style={{
                  width: `${Math.min(100, (val / m) * 100)}%`,
                  background: d.color || PALETTE[i % PALETTE.length],
                }}
              />
            </span>
            <b>{format(val)}</b>
          </div>
        );
      })}
    </div>
  );
}
