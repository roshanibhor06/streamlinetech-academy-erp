import React from "react";
import { Plus, X, UserCheck, Eye } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import IndustryHeader from "../components/IndustryHeader";
import StatusPill from "../components/StatusPill";

export default function CandidateComparisonPage({ embedded = false }) {
  const {
    candidates,
    compareIds,
    toggleCompare,
    setViewingCandidateId,
    shortlistCandidate,
  } = useIndustry();

  const selected = candidates.filter((c) => compareIds.includes(c.id));
  const availableToAdd = candidates.filter((c) => !compareIds.includes(c.id));

  const bestScore = selected.length
    ? Math.max(...selected.map((c) => c.academicScore))
    : 0;

  return (
    <div className="space-y-5">
      {!embedded && (
        <IndustryHeader
          title="Candidate Comparison"
          subtitle="Compare up to 4 candidates side-by-side on technical skills, academic scores, projects, certifications, and internship experience."
          actions={
            availableToAdd.length > 0 &&
            selected.length < 4 && (
              <select
                value=""
                onChange={(e) => e.target.value && toggleCompare(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="">+ Add Candidate to Compare...</option>
                {availableToAdd.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.course} · {c.academicScore}%)
                  </option>
                ))}
              </select>
            )
          }
        />
      )}

      {embedded && availableToAdd.length > 0 && selected.length < 4 && (
        <div className="flex justify-end">
          <select
            value=""
            onChange={(e) => e.target.value && toggleCompare(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#142B4A]"
          >
            <option value="">+ Add Candidate to Compare...</option>
            {availableToAdd.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.course} · {c.academicScore}%)
              </option>
            ))}
          </select>
        </div>
      )}

      {selected.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center space-y-3">
          <p className="text-sm font-bold text-[#142B4A]">
            No candidates selected for comparison
          </p>
          <p className="text-xs text-slate-500">
            Select candidates from the dropdown above or click &ldquo;Compare&rdquo; from the Student Database.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {candidates.slice(0, 4).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleCompare(c.id)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:border-[#3478C8]"
              >
                <Plus className="h-3.5 w-3.5 text-[#3478C8]" />
                {c.name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB]">
                <th className="w-44 px-4 py-4 font-bold uppercase text-[#142B4A]">
                  Evaluation Criteria
                </th>
                {selected.map((c) => (
                  <th key={c.id} className="min-w-56 px-4 py-4 align-top">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#142B4A] text-xs font-bold text-white">
                          {c.initials}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#142B4A]">{c.name}</p>
                          <p className="text-[11px] font-normal text-slate-500">
                            {c.id} · {c.branch}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleCompare(c.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-rose-600"
                        aria-label={`Remove ${c.name}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-3 font-semibold text-[#142B4A] bg-[#F3F6FB]/40">
                  Course &amp; Specialization
                </td>
                {selected.map((c) => (
                  <td key={c.id} className="px-4 py-3">
                    <p className="font-semibold text-[#142B4A]">{c.course}</p>
                    <p className="text-slate-500 mt-0.5">{c.specialization}</p>
                  </td>
                ))}
              </tr>

              <tr>
                <td className="px-4 py-3 font-semibold text-[#142B4A] bg-[#F3F6FB]/40">
                  Academic Performance
                </td>
                {selected.map((c) => (
                  <td key={c.id} className="px-4 py-3">
                    <span
                      className={`text-sm font-bold ${
                        c.academicScore === bestScore
                          ? "text-emerald-600"
                          : "text-[#3478C8]"
                      }`}
                    >
                      {c.academicScore}% ({c.cgpa})
                    </span>
                    <p className="text-slate-500 mt-0.5">
                      Attendance: {c.attendance}% · Grad {c.graduationYear}
                    </p>
                  </td>
                ))}
              </tr>

              <tr>
                <td className="px-4 py-3 font-semibold text-[#142B4A] bg-[#F3F6FB]/40">
                  Technical Skills
                </td>
                {selected.map((c) => (
                  <td key={c.id} className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {c.technicalSkills.map((s) => (
                        <span
                          key={s}
                          className="rounded bg-[#8EC5F5]/25 px-2 py-0.5 text-[11px] font-semibold text-[#142B4A]"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </td>
                ))}
              </tr>

              <tr>
                <td className="px-4 py-3 font-semibold text-[#142B4A] bg-[#F3F6FB]/40">
                  Soft Skills
                </td>
                {selected.map((c) => (
                  <td key={c.id} className="px-4 py-3 text-slate-600">
                    {c.softSkills.join(", ")}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="px-4 py-3 font-semibold text-[#142B4A] bg-[#F3F6FB]/40">
                  Projects Portfolio
                </td>
                {selected.map((c) => (
                  <td key={c.id} className="px-4 py-3 space-y-1">
                    <p className="font-bold text-[#142B4A]">
                      {c.projects.length} Verified Project(s)
                    </p>
                    {c.projects.map((p) => (
                      <p key={p.title} className="text-slate-600">
                        • {p.title}
                      </p>
                    ))}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="px-4 py-3 font-semibold text-[#142B4A] bg-[#F3F6FB]/40">
                  Certifications
                </td>
                {selected.map((c) => (
                  <td key={c.id} className="px-4 py-3 space-y-1 text-slate-600">
                    {c.certifications.map((cert) => (
                      <p key={cert}>• {cert}</p>
                    ))}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="px-4 py-3 font-semibold text-[#142B4A] bg-[#F3F6FB]/40">
                  Internship Experience
                </td>
                {selected.map((c) => (
                  <td key={c.id} className="px-4 py-3">
                    <p className="font-semibold text-[#142B4A]">{c.experienceLabel}</p>
                    {c.internships.map((i) => (
                      <p key={i.company} className="text-slate-500 mt-0.5">
                        {i.role} at {i.company}
                      </p>
                    ))}
                  </td>
                ))}
              </tr>

              <tr>
                <td className="px-4 py-3 font-semibold text-[#142B4A] bg-[#F3F6FB]/40">
                  Placement Status
                </td>
                {selected.map((c) => (
                  <td key={c.id} className="px-4 py-3">
                    <StatusPill status={c.placementStatus} />
                  </td>
                ))}
              </tr>

              <tr>
                <td className="px-4 py-3 font-semibold text-[#142B4A] bg-[#F3F6FB]/40">
                  Quick Actions
                </td>
                {selected.map((c) => (
                  <td key={c.id} className="px-4 py-3 space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setViewingCandidateId(c.id)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5 inline mr-1 text-[#3478C8]" />
                      Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => shortlistCandidate(c.id)}
                      className="rounded-lg bg-[#3478C8] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#142B4A]"
                    >
                      <UserCheck className="h-3.5 w-3.5 inline mr-1" />
                      Shortlist
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
