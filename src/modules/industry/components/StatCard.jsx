import React from "react";

export default function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  accent = "bg-[#3478C8]/10 text-[#3478C8]",
  onClick,
}) {
  const Wrapper = onClick ? "button" : "div";
  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`flex w-full items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition-all ${
        onClick ? "hover:border-[#8EC5F5] hover:shadow-sm cursor-pointer" : ""
      }`}
    >
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${accent}`}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 truncate">{label}</p>
        <p className="text-xl font-bold text-[#142B4A] leading-tight mt-0.5">
          {value}
        </p>
        {sub && <p className="text-[11px] text-slate-400 mt-0.5 truncate">{sub}</p>}
      </div>
    </Wrapper>
  );
}
