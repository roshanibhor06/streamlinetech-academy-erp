import React from "react";

export default function IndustryHeader({ actions }) {
  if (!actions) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
      {actions}
    </div>
  );
}
