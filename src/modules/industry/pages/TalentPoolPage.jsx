import React, { useState } from "react";
import { GitCompare, Users } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import CandidateSearchPage from "./CandidateSearchPage";
import CandidateComparisonPage from "./CandidateComparisonPage";

export default function TalentPoolPage() {
  const { candidates, compareIds, toggleCompare } = useIndustry();
  const [tab, setTab] = useState("browse");

  const availableToAdd = candidates.filter((c) => !compareIds.includes(c.id));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab("browse")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === "browse"
                ? "bg-[#142B4A] text-white"
                : "text-slate-600 hover:text-[#142B4A]"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Browse &amp; Filter
          </button>
          <button
            type="button"
            onClick={() => setTab("compare")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === "compare"
                ? "bg-[#142B4A] text-white"
                : "text-slate-600 hover:text-[#142B4A]"
            }`}
          >
            <GitCompare className="h-3.5 w-3.5" />
            Compare ({compareIds.length})
          </button>
        </div>

        {tab === "compare" &&
          availableToAdd.length > 0 &&
          compareIds.length < 4 && (
            <select
              value=""
              onChange={(e) => e.target.value && toggleCompare(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#142B4A] shadow-xs"
            >
              <option value="">+ Add Candidate to Compare...</option>
              {availableToAdd.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.course} · {c.academicScore}%)
                </option>
              ))}
            </select>
          )}
      </div>

      {tab === "browse" ? (
        <CandidateSearchPage embedded />
      ) : (
        <CandidateComparisonPage embedded />
      )}
    </div>
  );
}
