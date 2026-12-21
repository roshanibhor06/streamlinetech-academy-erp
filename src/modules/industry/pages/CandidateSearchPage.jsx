import React, { useMemo, useState } from "react";
import { RotateCcw, Search, GitCompare, UserCheck, Eye, SlidersHorizontal, ShieldCheck } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import IndustryHeader from "../components/IndustryHeader";
import StatusPill from "../components/StatusPill";

export default function CandidateSearchPage({ embedded = false }) {
  const {
    candidates,
    compareIds,
    setViewingCandidateId,
    shortlistCandidate,
    toggleCompare,
  } = useIndustry();

  const [keyword, setKeyword] = useState("");
  const [skill, setSkill] = useState("All");
  const [branch, setBranch] = useState("All");
  const [minScore, setMinScore] = useState("0");
  const [placementStatus, setPlacementStatus] = useState("All");
  const [showMore, setShowMore] = useState(false);

  const [course, setCourse] = useState("All");
  const [gradYear, setGradYear] = useState("All");
  const [experience, setExperience] = useState("All");
  const [availability, setAvailability] = useState("All");
  const [sortBy, setSortBy] = useState("score-desc");

  const allSkills = useMemo(
    () => Array.from(new Set(candidates.flatMap((c) => c.technicalSkills))).sort(),
    [candidates],
  );
  const allCourses = useMemo(
    () => Array.from(new Set(candidates.map((c) => c.course))).sort(),
    [candidates],
  );

  const resetFilters = () => {
    setKeyword("");
    setSkill("All");
    setBranch("All");
    setMinScore("0");
    setPlacementStatus("All");
    setCourse("All");
    setGradYear("All");
    setExperience("All");
    setAvailability("All");
    setSortBy("score-desc");
  };

  const results = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const min = Number(minScore) || 0;

    const filtered = candidates.filter((c) => {
      if (!c.industryConsentApproved) return false;
      if (skill !== "All" && !c.technicalSkills.includes(skill)) return false;
      if (course !== "All" && c.course !== course) return false;
      if (branch !== "All" && c.branch !== branch) return false;
      if (c.academicScore < min) return false;
      if (gradYear !== "All" && String(c.graduationYear) !== gradYear) return false;
      if (experience === "experienced" && c.experienceYears <= 0) return false;
      if (experience === "fresher" && c.experienceYears > 0) return false;
      if (availability === "yes" && !c.internshipAvailable) return false;
      if (availability === "no" && c.internshipAvailable) return false;
      if (placementStatus !== "All" && c.placementStatus !== placementStatus)
        return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.specialization.toLowerCase().includes(q) ||
        c.technicalSkills.some((s) => s.toLowerCase().includes(q))
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "score-desc") return b.academicScore - a.academicScore;
      if (sortBy === "exp-desc") return b.experienceYears - a.experienceYears;
      return a.name.localeCompare(b.name);
    });
  }, [
    candidates,
    keyword,
    skill,
    course,
    branch,
    minScore,
    gradYear,
    experience,
    availability,
    placementStatus,
    sortBy,
  ]);

  return (
    <div className="space-y-4">
      {!embedded && (
        <IndustryHeader
          title="Talent Pool"
          subtitle="Browse and filter consent-approved student profiles."
        />
      )}

      {/* Clean Search & Filter Bar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-36">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Search name, ID, skill..."
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] py-2 pl-8 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8] focus:bg-white"
            />
          </div>

          <select
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
          >
            <option value="All">All Skills</option>
            {allSkills.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
          >
            <option value="All">All Branches</option>
            <option value="Pune Main">Pune Main</option>
            <option value="Mumbai">Mumbai</option>
            <option value="Bangalore">Bangalore</option>
          </select>

          <select
            value={placementStatus}
            onChange={(e) => setPlacementStatus(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
          >
            <option value="All">All Statuses</option>
            <option value="Available">Available</option>
            <option value="In Pipeline">In Pipeline</option>
            <option value="Placed">Placed</option>
          </select>

          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
              showMore
                ? "border-[#3478C8] bg-[#8EC5F5]/20 text-[#142B4A]"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            More Filters
          </button>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        {showMore && (
          <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-5">
            <select
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            >
              <option value="All">Course: All</option>
              {allCourses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={minScore}
              onChange={(e) => setMinScore(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            >
              <option value="0">Min Score: Any</option>
              <option value="80">80%+</option>
              <option value="85">85%+</option>
              <option value="90">90%+</option>
            </select>
            <select
              value={gradYear}
              onChange={(e) => setGradYear(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            >
              <option value="All">Grad Year: All</option>
              <option value="2026">2026</option>
              <option value="2027">2027</option>
            </select>
            <select
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            >
              <option value="All">Experience: All</option>
              <option value="experienced">With Internship / Exp</option>
              <option value="fresher">Fresher</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            >
              <option value="score-desc">Sort: Highest Score</option>
              <option value="exp-desc">Sort: Most Experience</option>
              <option value="name-asc">Sort: Name (A–Z)</option>
            </select>
          </div>
        )}

        <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          Showing {results.length} industry-approved profiles with verified sharing consent.
        </p>
      </div>

      {/* Results Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        {results.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No candidates match these filters.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200/80">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F3F6FB] text-[11px] font-semibold uppercase text-[#142B4A]">
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Course &amp; Branch</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Top Skills</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((c) => {
                  const isCompared = compareIds.includes(c.id);
                  return (
                    <tr key={c.id} className="hover:bg-[#8EC5F5]/10">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#142B4A] text-xs font-bold text-white">
                            {c.initials}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-[#142B4A]">{c.name}</p>
                            <p className="text-[11px] text-slate-400">
                              {c.id} · {c.experienceLabel}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-[#142B4A]">{c.course}</p>
                        <p className="text-[11px] text-slate-500">{c.branch}</p>
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-[#3478C8]">
                        {c.academicScore}%
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {c.technicalSkills.slice(0, 3).map((s) => (
                            <span
                              key={s}
                              className="rounded bg-[#8EC5F5]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#142B4A]"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={c.placementStatus} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleCompare(c.id)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                            isCompared
                              ? "border-[#3478C8] bg-[#8EC5F5]/25 text-[#142B4A]"
                              : "border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          <GitCompare className="h-3.5 w-3.5 inline mr-1" />
                          {isCompared ? "Added" : "Compare"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewingCandidateId(c.id)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5 inline mr-1 text-[#3478C8]" />
                          Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => shortlistCandidate(c.id)}
                          className="rounded-lg bg-[#3478C8] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#142B4A]"
                        >
                          <UserCheck className="h-3.5 w-3.5 inline mr-1" />
                          Shortlist
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
