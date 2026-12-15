import React, { useState } from "react";
import { GitCompare, Users } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import IndustryHeader from "../components/IndustryHeader";
import CandidateSearchPage from "./CandidateSearchPage";
import CandidateComparisonPage from "./CandidateComparisonPage";

export default function TalentPoolPage() {
  const { compareIds } = useIndustry();
  const [tab, setTab] = useState("browse");

  return (
    <div className="space-y-5">
      <IndustryHeader
        title="Talent Pool"
        subtitle="Browse, filter, and compare industry-approved student candidates."
        actions={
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
        }
      />

      {tab === "browse" ? (
        <CandidateSearchPage embedded />
      ) : (
        <CandidateComparisonPage embedded />
      )}
    </div>
  );
}
