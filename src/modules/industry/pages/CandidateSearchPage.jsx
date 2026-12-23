import React, { useMemo, useState } from "react";
import {
  Search,
  RotateCcw,
  Eye,
  UserCheck,
  LayoutGrid,
  List,
  MapPin,
  GraduationCap,
  GitCompare,
  Users,
} from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import StatusPill from "../components/StatusPill";

export default function CandidateSearchPage({ embedded = false }) {
  const {
    candidates,
    applications,
    compareIds,
    setViewingCandidateId,
    shortlistCandidate,
    toggleCompare,
  } = useIndustry();

  const [keyword, setKeyword] = useState("");
  const [branch, setBranch] = useState("All");
  const [course, setCourse] = useState("All");
  const [skill, setSkill] = useState("All");
  const [availability, setAvailability] = useState("All");
  const [viewMode, setViewMode] = useState("cards");

  const allBranches = useMemo(
    () =>
      Array.from(
        new Set(
          candidates
            .filter((c) => c.industryConsentApproved)
            .map((c) => c.branch),
        ),
      ).sort(),
    [candidates],
  );

  const allCourses = useMemo(
    () =>
      Array.from(
        new Set(
          candidates
            .filter((c) => c.industryConsentApproved)
            .map((c) => c.course),
        ),
      ).sort(),
    [candidates],
  );

  const allSkills = useMemo(
    () =>
      Array.from(
        new Set(
          candidates
            .filter((c) => c.industryConsentApproved)
            .flatMap((c) => c.technicalSkills || []),
        ),
      ).sort(),
    [candidates],
  );

  const hasFilters =
    keyword.trim() !== "" ||
    branch !== "All" ||
    course !== "All" ||
    skill !== "All" ||
    availability !== "All";

  const resetFilters = () => {
    setKeyword("");
    setBranch("All");
    setCourse("All");
    setSkill("All");
    setAvailability("All");
  };

  const results = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return candidates
      .filter((c) => {
        if (!c.industryConsentApproved) return false;
        if (branch !== "All" && c.branch !== branch) return false;
        if (course !== "All" && c.course !== course) return false;
        if (skill !== "All" && !(c.technicalSkills || []).includes(skill)) {
          return false;
        }
        if (availability === "intern" && !c.internshipAvailable) return false;
        if (availability === "fulltime" && c.internshipAvailable) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          c.course.toLowerCase().includes(q) ||
          c.branch.toLowerCase().includes(q) ||
          (c.technicalSkills || []).some((s) => s.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => (b.academicScore || 0) - (a.academicScore || 0));
  }, [candidates, keyword, branch, course, skill, availability]);

  const getCandidateStage = (candidateId) => {
    const app = applications.find((a) => a.candidateId === candidateId);
    return app?.stage || null;
  };

  return (
    <div className="space-y-4 font-['Inter',sans-serif]">
      {/* Prominent Search & Simple Filter Bar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Search students by name, skills, course, or branch..."
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB]/60 py-2.5 pl-10 pr-3 text-xs text-[#142B4A] placeholder:text-slate-400 focus:border-[#3478C8] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === "cards"
                  ? "bg-white text-[#142B4A] shadow-xs"
                  : "text-slate-500 hover:text-[#142B4A]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === "table"
                  ? "bg-white text-[#142B4A] shadow-xs"
                  : "text-slate-500 hover:text-[#142B4A]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            aria-label="Filter by Branch"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
          >
            <option value="All">All Branches</option>
            {allBranches.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            aria-label="Filter by Course"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
          >
            <option value="All">All Courses</option>
            {allCourses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
            aria-label="Filter by Skill"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
          >
            <option value="All">All Skills</option>
            {allSkills.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            aria-label="Filter by Availability"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
          >
            <option value="All">All Availability</option>
            <option value="intern">Available for Internship</option>
            <option value="fulltime">Full-Time Roles Only</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}

          <span className="ml-auto text-xs font-medium text-slate-500">
            Showing <strong className="text-[#142B4A]">{results.length}</strong>{" "}
            {results.length === 1 ? "student" : "students"}
          </span>
        </div>
      </div>

      {/* Empty State */}
      {results.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3F6FB] text-[#3478C8]">
            <Users className="h-6 w-6" />
          </div>
          <h4 className="mt-3 text-sm font-semibold text-[#142B4A]">
            No matching students found
          </h4>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Try clearing one or more filters or searching with a broader skill or course keyword.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2a65ac] cursor-pointer"
            >
              Clear All Filters
            </button>
          )}
        </div>
      ) : viewMode === "cards" ? (
        /* Clean Card Grid */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {results.map((c) => {
            const stage = getCandidateStage(c.id);
            const inCompare = compareIds.includes(c.id);
            return (
              <div
                key={c.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition-all hover:border-[#8EC5F5] hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {c.avatarUrl ? (
                        <img
                          src={c.avatarUrl}
                          alt={c.name}
                          className="h-11 w-11 shrink-0 rounded-full object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#142B4A] text-xs font-bold text-white">
                          {c.initials}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h4 className="truncate text-sm font-semibold text-[#142B4A]">
                          {c.name}
                        </h4>
                        <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                          <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[#3478C8]" />
                          <span className="truncate">{c.course}</span>
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        c.internshipAvailable
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {c.internshipAvailable ? "Available" : "Full-Time"}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-slate-400" />
                      {c.branch}
                    </span>
                    <span>·</span>
                    <span>Score: {c.academicScore}%</span>
                    {stage && (
                      <>
                        <span>·</span>
                        <StatusPill status={stage} />
                      </>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(c.technicalSkills || []).slice(0, 4).map((sk) => (
                      <span
                        key={sk}
                        className="rounded-lg bg-[#F3F6FB] px-2 py-0.5 text-[11px] font-medium text-[#142B4A]"
                      >
                        {sk}
                      </span>
                    ))}
                    {(c.technicalSkills || []).length > 4 && (
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                        +{c.technicalSkills.length - 4}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setViewingCandidateId(c.id)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#3478C8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2a65ac] transition-colors cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => shortlistCandidate(c.id)}
                    title="Shortlist candidate"
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#142B4A] hover:border-[#3478C8] hover:text-[#3478C8] transition-colors cursor-pointer"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Shortlist
                  </button>
                  {!embedded ? null : (
                    <button
                      type="button"
                      onClick={() => toggleCompare(c.id)}
                      title={inCompare ? "Remove from compare" : "Add to compare"}
                      className={`inline-flex items-center justify-center rounded-xl border p-2 text-xs transition-colors cursor-pointer ${
                        inCompare
                          ? "border-[#3478C8] bg-[#3478C8]/10 text-[#3478C8]"
                          : "border-slate-200 text-slate-500 hover:border-slate-300"
                      }`}
                    >
                      <GitCompare className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Clean Responsive Table */
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F3F6FB]/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Course & Branch</th>
                <th className="px-4 py-3">Technical Skills</th>
                <th className="px-4 py-3">Availability</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {results.map((c) => {
                const inCompare = compareIds.includes(c.id);
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#142B4A] text-[11px] font-bold text-white">
                          {c.initials}
                        </div>
                        <div>
                          <p className="font-semibold text-[#142B4A]">{c.name}</p>
                          <p className="text-[11px] text-slate-400">
                            {c.id} · Score {c.academicScore}%
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#142B4A]">{c.course}</p>
                      <p className="text-[11px] text-slate-500">{c.branch}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(c.technicalSkills || []).slice(0, 3).map((sk) => (
                          <span
                            key={sk}
                            className="rounded-md bg-[#F3F6FB] px-2 py-0.5 text-[11px] font-medium text-[#142B4A]"
                          >
                            {sk}
                          </span>
                        ))}
                        {(c.technicalSkills || []).length > 3 && (
                          <span className="text-[11px] text-slate-400">
                            +{c.technicalSkills.length - 3}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          c.internshipAvailable
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {c.internshipAvailable ? "Available" : "Full-Time"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingCandidateId(c.id)}
                          className="rounded-lg bg-[#3478C8] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#2a65ac] cursor-pointer"
                        >
                          View Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => shortlistCandidate(c.id)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-[#142B4A] hover:border-[#3478C8] cursor-pointer"
                        >
                          Shortlist
                        </button>
                        {embedded && (
                          <button
                            type="button"
                            onClick={() => toggleCompare(c.id)}
                            title={inCompare ? "Remove compare" : "Compare"}
                            className={`rounded-lg border p-1.5 cursor-pointer ${
                              inCompare
                                ? "border-[#3478C8] bg-[#3478C8]/10 text-[#3478C8]"
                                : "border-slate-200 text-slate-500"
                            }`}
                          >
                            <GitCompare className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
