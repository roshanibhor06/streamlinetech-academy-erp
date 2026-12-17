import { COLORS } from '../styles/colors.js';
// Small dependency-free SVG charts in the ERP palette.
export const PALETTE = [COLORS.primary, COLORS.ice, COLORS.navy, COLORS.success, COLORS.warning, COLORS.purple];

const nice = (max) => {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  const n = max / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
};

function Axes({ top, bottom, left, right, ticks, max, format }) {
  return ticks.map((t) => {
    const y = bottom - ((bottom - top) * t) / max;
    return (
      <g key={t}>
        <line x1={left} x2={right} y1={y} y2={y} stroke={COLORS.border} />
        <text x={left - 8} y={y + 4} textAnchor="end" fontSize="11" fill={COLORS.muted}>{format(t)}</text>
      </g>
    );
  });
}

function Legend({ series }) {
  if (series.length < 2) return null;
  return (
    <div className="legend">
      {series.map((s, i) => <span key={s.name}><i style={{ background: s.color || PALETTE[i] }} />{s.name}</span>)}
    </div>
  );
}

export function BarChart({ labels, series, height = 230, width: W = 600, format = (v) => v }) {
  if (!labels.length) return <p className="sub chart-empty">No data for this period.</p>;
  const H = height;
  const L = 44, R = W - 8, T = 10, B = H - 28;
  const max = nice(Math.max(...series.flatMap((s) => s.values), 1));
  const ticks = [0, max / 4, max / 2, (max * 3) / 4, max];
  const slot = (R - L) / labels.length;
  const bw = Math.min(34, (slot * 0.7) / series.length);
  const every = slot < 40 ? 2 : 1; // skip alternate labels when crowded
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Bar chart">
        <Axes top={T} bottom={B} left={L} right={R} ticks={ticks} max={max} format={format} />
        {labels.map((lb, i) => (
          <g key={lb + i}>
            {series.map((s, j) => {
              const h = ((B - T) * s.values[i]) / max;
              const x = L + slot * i + slot / 2 - (bw * series.length) / 2 + bw * j;
              return (
                <rect key={s.name} x={x} y={B - h} width={bw - 2} height={Math.max(h, 0)} rx="4" fill={s.color || PALETTE[j]}>
                  <title>{`${lb} - ${s.name}: ${format(s.values[i])}`}</title>
                </rect>
              );
            })}
            {i % every === 0 && <text x={L + slot * i + slot / 2} y={H - 8} textAnchor="middle" fontSize="11" fill={COLORS.muted}>{lb}</text>}
          </g>
        ))}
      </svg>
      <Legend series={series} />
    </div>
  );
}

export function LineChart({ labels, series, height = 230, width: W = 600, format = (v) => v, max: fixedMax }) {
  if (!labels.length) return <p className="sub chart-empty">No data for this period.</p>;
  const H = height;
  const L = 44, R = W - 12, T = 10, B = H - 28;
  const max = fixedMax || nice(Math.max(...series.flatMap((s) => s.values), 1));
  const ticks = [0, max / 4, max / 2, (max * 3) / 4, max];
  const step = labels.length > 1 ? (R - L) / (labels.length - 1) : 0;
  const px = (i) => (labels.length > 1 ? L + step * i : (L + R) / 2);
  const py = (v) => B - ((B - T) * v) / max;
  const every = Math.ceil(labels.length / 8);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Line chart">
        <Axes top={T} bottom={B} left={L} right={R} ticks={ticks} max={max} format={format} />
        {series.map((s, j) => {
          const color = s.color || PALETTE[j];
          const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${px(i)} ${py(v)}`).join(' ');
          return (
            <g key={s.name}>
              <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
              {s.values.map((v, i) => (
                <circle key={i} cx={px(i)} cy={py(v)} r="4" fill={COLORS.white} stroke={color} strokeWidth="2">
                  <title>{`${labels[i]} - ${s.name}: ${format(v)}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
        {labels.map((lb, i) => (i % every === 0 ? <text key={lb + i} x={px(i)} y={H - 8} textAnchor="middle" fontSize="11" fill={COLORS.muted}>{lb}</text> : null))}
      </svg>
      <Legend series={series} />
    </div>
  );
}

export function Donut({ data, centerLabel = 'Total' }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  if (!total) return <p className="sub chart-empty">No data yet.</p>;
  const R = 62, C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 160 160" width="170" height="170" role="img" aria-label="Donut chart">
        <g transform="rotate(-90 80 80)">
          {data.map((d, i) => {
            const len = (d.value / total) * C;
            const el = (
              <circle key={d.label} cx="80" cy="80" r={R} fill="none" stroke={d.color || PALETTE[i % PALETTE.length]} strokeWidth="22" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset}>
                <title>{`${d.label}: ${d.value}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
        </g>
        <text x="80" y="78" textAnchor="middle" fontSize="26" fontWeight="700" fill={COLORS.navy}>{total}</text>
        <text x="80" y="96" textAnchor="middle" fontSize="11" fill={COLORS.muted}>{centerLabel}</text>
      </svg>
      <ul className="dlegend">
        {data.map((d, i) => (
          <li key={d.label}><i style={{ background: d.color || PALETTE[i % PALETTE.length] }} />{d.label}<b>{d.value}</b></li>
        ))}
      </ul>
    </div>
  );
}

export function HBars({ data, max, format = (v) => v }) {
  if (!data.length) return <p className="sub chart-empty">No data yet.</p>;
  const m = max || Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="hbars">
      {data.map((d, i) => (
        <div className="hb" key={d.label}>
          <span className="hb-l">{d.label}</span>
          <span className="hb-t"><span style={{ width: `${Math.min(100, (d.value / m) * 100)}%`, background: d.color || PALETTE[i % PALETTE.length] }} /></span>
          <b>{format(d.value)}</b>
        </div>
      ))}
    </div>
  );
}
