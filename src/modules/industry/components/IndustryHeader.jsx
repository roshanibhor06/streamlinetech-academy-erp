import React from "react";

export default function IndustryHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3478C8]">
          SkillBridge · Industry &amp; Hiring Portal
        </p>
        <h1 className="mt-0.5 text-xl font-bold text-[#142B4A] sm:text-2xl">
          {title}
        </h1>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
