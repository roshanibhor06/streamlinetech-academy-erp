import React from "react";
import { STAGE_COLORS } from "../config/navigation";

export default function StatusPill({ status, className = "" }) {
  const palette =
    STAGE_COLORS[status] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${palette} ${className}`}
    >
      {status}
    </span>
  );
}
