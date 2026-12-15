import React from "react";

// Horizontal progress bar chart for recruitment pipeline & skill demand
export function HorizontalBarList({ items, emptyText = "No data available." }) {
  if (!items || items.length === 0) {
    return <p className="text-xs text-slate-400 py-4 text-center">{emptyText}</p>;
  }
  const maxVal = Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const pct = Math.round((item.value / maxVal) * 100);
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#142B4A] truncate pr-2">
                {item.label}
              </span>
              <span className="font-bold text-[#3478C8] shrink-0">
                {item.displayValue ?? item.value}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#F3F6FB]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: item.color || "#3478C8",
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Grouped multi-month SVG bar chart (Applications vs Interviews vs Selected)
export function RecruitmentTrendChart({ data }) {
  const maxVal = Math.max(
    ...data.flatMap((d) => [d.applications, d.interviews, d.selected]),
    1,
  );
  const chartH = 150;

  return (
    <div>
      <div className="flex items-end justify-between gap-2 sm:gap-4 h-44 pt-4 px-1">
        {data.map((d) => {
          const hApp = Math.max(6, Math.round((d.applications / maxVal) * chartH));
          const hInt = Math.max(4, Math.round((d.interviews / maxVal) * chartH));
          const hSel = Math.max(4, Math.round((d.selected / maxVal) * chartH));
          return (
            <div key={d.label} className="flex flex-1 flex-col items-center gap-1.5">
              <div className="flex items-end gap-1 h-[150px]">
                <div
                  title={`Applications: ${d.applications}`}
                  className="w-2.5 sm:w-3.5 rounded-t bg-[#8EC5F5]"
                  style={{ height: `${hApp}px` }}
                />
                <div
                  title={`Interviews: ${d.interviews}`}
                  className="w-2.5 sm:w-3.5 rounded-t bg-[#3478C8]"
                  style={{ height: `${hInt}px` }}
                />
                <div
                  title={`Selected: ${d.selected}`}
                  className="w-2.5 sm:w-3.5 rounded-t bg-[#142B4A]"
                  style={{ height: `${hSel}px` }}
                />
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#8EC5F5]" /> Applications
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#3478C8]" /> Interviews
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#142B4A]" /> Selected
        </span>
      </div>
    </div>
  );
}

// SVG Donut chart for placement / pipeline status breakdown
export function DonutSummaryChart({ segments, centerValue, centerLabel }) {
  const size = 148;
  const stroke = 18;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  const computed = segments.reduce((acc, s) => {
    const startOffset = acc.totalLen;
    const len = total > 0 ? (s.value / total) * circumference : 0;
    return {
      totalLen: startOffset + len,
      items: [...acc.items, { ...s, len, startOffset }],
    };
  }, { totalLen: 0, items: [] }).items;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-around">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#EEF2F7"
            strokeWidth={stroke}
          />
          {total > 0 &&
            computed.map((seg) => (
              <circle
                key={seg.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={stroke}
                strokeDasharray={`${seg.len} ${circumference - seg.len}`}
                strokeDashoffset={-seg.startOffset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-bold text-[#142B4A]">{centerValue}</span>
          {centerLabel && (
            <span className="text-[11px] text-slate-500">{centerLabel}</span>
          )}
        </div>
      </div>

      <div className="space-y-2 text-xs w-full sm:w-auto">
        {segments.map((s) => (
          <div key={s.label} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-2 text-slate-600">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
              />
              {s.label}
            </span>
            <span className="font-bold text-[#142B4A]">{s.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
