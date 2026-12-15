import React, { useState } from "react";
import {
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderGit2,
  GitCompare,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import Modal from "../../../components/common/Modal";
import { useIndustry } from "../context/IndustryContext";
import StatusPill from "./StatusPill";

export default function CandidateProfileModal({ onRequestScheduleInterview }) {
  const {
    candidates,
    opportunities,
    applications,
    compareIds,
    viewingCandidateId,
    setViewingCandidateId,
    shortlistCandidate,
    toggleCompare,
    notify,
  } = useIndustry();

  const [tab, setTab] = useState("overview");
  const [selectedOppId, setSelectedOppId] = useState("");

  const candidate = candidates.find((c) => c.id === viewingCandidateId) || null;
  const activeOpps = opportunities.filter((o) => o.status === "Active");
  const candidateApp = candidate
    ? applications.find((a) => a.candidateId === candidate.id)
    : null;
  const isCompared = candidate ? compareIds.includes(candidate.id) : false;

  const handleDownloadResume = () => {
    if (!candidate) return;
    const text = [
      `${candidate.name} (${candidate.id})`,
      `${candidate.course} · ${candidate.branch} · Graduation ${candidate.graduationYear}`,
      `Academic Performance: ${candidate.academicScore}% (${candidate.cgpa})`,
      "",
      "SUMMARY",
      candidate.resumeSummary,
      "",
      `TECHNICAL SKILLS: ${candidate.technicalSkills.join(", ")}`,
      `SOFT SKILLS: ${candidate.softSkills.join(", ")}`,
      `CERTIFICATIONS: ${candidate.certifications.join(", ")}`,
      "",
      "PROJECTS",
      ...candidate.projects.map(
        (p) => `- ${p.title} [${p.stack}]: ${p.summary}`,
      ),
      "",
      "INTERNSHIP EXPERIENCE",
      ...(candidate.internships.length
        ? candidate.internships.map(
            (i) => `- ${i.role} at ${i.company} (${i.duration})`,
          )
        : ["- Fresher / Academic Capstone"]),
    ].join("\n");

    const blob = new Blob([text], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = candidate.resumeFileName.replace(/\.pdf$/i, ".txt");
    a.click();
    URL.revokeObjectURL(url);
    notify(`Downloaded resume summary for ${candidate.name}.`);
  };

  return (
    <Modal
      isOpen={Boolean(candidate)}
      onClose={() => {
        setViewingCandidateId(null);
        setTab("overview");
      }}
      title={candidate ? candidate.name : "Candidate Profile"}
      subtitle={
        candidate
          ? `${candidate.id} • ${candidate.course} • ${candidate.branch}`
          : ""
      }
      maxWidth="max-w-3xl"
    >
      {candidate && (
        <div className="space-y-5">
          {/* Top Candidate Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-[#F3F6FB] p-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#142B4A] text-lg font-bold text-white">
                {candidate.initials}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-bold text-[#142B4A]">
                    {candidate.name}
                  </h4>
                  <StatusPill status={candidate.placementStatus} />
                  {candidateApp && <StatusPill status={candidateApp.stage} />}
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  {candidate.specialization} · Graduating {candidate.graduationYear}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Industry-approved profile · Student data-sharing consent verified
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="rounded-xl bg-white px-3 py-2 border border-slate-200/80">
                <p className="text-[10px] uppercase text-slate-400 font-semibold">
                  Score
                </p>
                <p className="text-sm font-bold text-[#3478C8]">
                  {candidate.academicScore}%
                </p>
              </div>
              <div className="rounded-xl bg-white px-3 py-2 border border-slate-200/80">
                <p className="text-[10px] uppercase text-slate-400 font-semibold">
                  CGPA
                </p>
                <p className="text-sm font-bold text-[#142B4A]">
                  {candidate.cgpa.replace(" CGPA", "")}
                </p>
              </div>
              <div className="rounded-xl bg-white px-3 py-2 border border-slate-200/80">
                <p className="text-[10px] uppercase text-slate-400 font-semibold">
                  Projects
                </p>
                <p className="text-sm font-bold text-[#142B4A]">
                  {candidate.projects.length}
                </p>
              </div>
            </div>
          </div>

          {/* Profile Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
            {[
              { id: "overview", label: "Profile & Skills" },
              { id: "portfolio", label: "Projects & Internships" },
              { id: "resume", label: "Resume Preview" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? "bg-[#142B4A] text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "overview" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="font-semibold text-[#142B4A] mb-2">
                    Academic &amp; Readiness Details
                  </p>
                  <div className="space-y-1.5 text-slate-600">
                    <p><strong>Student ID:</strong> {candidate.id}</p>
                    <p><strong>Course:</strong> {candidate.course}</p>
                    <p><strong>Branch:</strong> {candidate.branch}</p>
                    <p><strong>Attendance:</strong> {candidate.attendance}%</p>
                    <p>
                      <strong>Internship Availability:</strong>{" "}
                      {candidate.internshipAvailable ? "Available Immediately" : "Full-Time Only"}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="font-semibold text-[#142B4A] mb-2">
                    Verified Certifications
                  </p>
                  <ul className="space-y-1.5 text-slate-600">
                    {candidate.certifications.map((cert) => (
                      <li key={cert} className="flex items-start gap-1.5">
                        <Award className="h-3.5 w-3.5 text-[#3478C8] mt-0.5 shrink-0" />
                        <span>{cert}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
                <div>
                  <p className="text-xs font-semibold text-[#142B4A] mb-2">
                    Technical Skills
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {candidate.technicalSkills.map((s) => (
                      <span
                        key={s}
                        className="rounded-lg bg-[#8EC5F5]/25 px-2.5 py-1 text-xs font-semibold text-[#142B4A]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#142B4A] mb-2">
                    Soft Skills
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {candidate.softSkills.map((s) => (
                      <span
                        key={s}
                        className="rounded-lg border border-slate-200 bg-[#F3F6FB] px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "portfolio" && (
            <div className="space-y-4">
              <div>
                <h5 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1.5">
                  <FolderGit2 className="h-4 w-4 text-[#3478C8]" />
                  Verified Project Portfolio
                </h5>
                <div className="space-y-2.5">
                  {candidate.projects.map((proj) => (
                    <div
                      key={proj.title}
                      className="rounded-xl border border-slate-200 p-3.5 bg-white"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#142B4A]">
                          {proj.title}
                        </p>
                        {proj.verified && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" /> Academy Verified
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-[#3478C8] mt-0.5">
                        {proj.stack}
                      </p>
                      <p className="text-xs text-slate-600 mt-1.5">
                        {proj.summary}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h5 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1.5">
                  <Briefcase className="h-4 w-4 text-[#3478C8]" />
                  Internship History
                </h5>
                {candidate.internships.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                    No prior external internships recorded (completed academy capstone projects).
                  </p>
                ) : (
                  <div className="space-y-2">
                    {candidate.internships.map((intern) => (
                      <div
                        key={`${intern.company}-${intern.duration}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F3F6FB] p-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#142B4A]">{intern.role}</p>
                          <p className="text-slate-600">{intern.company}</p>
                        </div>
                        <span className="font-semibold text-[#3478C8]">
                          {intern.duration}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "resume" && (
            <div className="rounded-2xl border border-slate-200 bg-[#F3F6FB] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h5 className="text-base font-bold text-[#142B4A]">
                    {candidate.name}
                  </h5>
                  <p className="text-xs text-slate-600">
                    {candidate.course} · {candidate.branch} · {candidate.resumeFileName}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#3478C8] font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <ExternalLink className="h-3.5 w-3.5" />
                    {candidate.githubHandle}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-white p-4 border border-slate-200 text-xs space-y-3">
                <div>
                  <p className="font-bold uppercase text-[11px] text-[#142B4A] mb-1">
                    Candidate Summary
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    {candidate.resumeSummary}
                  </p>
                </div>
                <div>
                  <p className="font-bold uppercase text-[11px] text-[#142B4A] mb-1">
                    Core Competencies
                  </p>
                  <p className="text-slate-600">
                    {candidate.technicalSkills.join(" • ")}
                  </p>
                </div>
                <div>
                  <p className="font-bold uppercase text-[11px] text-[#142B4A] mb-1">
                    Education &amp; Academic Standing
                  </p>
                  <p className="text-slate-600">
                    {candidate.course} — SkillBridge Training Academy ({candidate.branch}) ·{" "}
                    <strong>{candidate.academicScore}%</strong> ({candidate.cgpa})
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadResume}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-[#3478C8]" />
                Download Resume
              </button>
              <button
                type="button"
                onClick={() => toggleCompare(candidate.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  isCompared
                    ? "border-[#3478C8] bg-[#8EC5F5]/25 text-[#142B4A]"
                    : "border-slate-200 bg-white text-[#142B4A] hover:bg-slate-50"
                }`}
              >
                <GitCompare className="h-3.5 w-3.5 text-[#3478C8]" />
                {isCompared ? "In Comparison" : "Compare Candidate"}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeOpps.length > 0 && (
                <select
                  value={selectedOppId || activeOpps[0].id}
                  onChange={(e) => setSelectedOppId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-2.5 py-2 text-xs font-medium text-[#142B4A]"
                >
                  {activeOpps.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() =>
                  shortlistCandidate(
                    candidate.id,
                    selectedOppId || activeOpps[0]?.id,
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Shortlist Candidate
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = candidate.id;
                  const oppId = selectedOppId || activeOpps[0]?.id;
                  setViewingCandidateId(null);
                  if (onRequestScheduleInterview) {
                    onRequestScheduleInterview(id, oppId);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3478C8]"
              >
                <Calendar className="h-3.5 w-3.5" />
                Schedule Interview
              </button>
            </div>
          </div>

          {tab !== "resume" && (
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <FileText className="h-3.5 w-3.5" />
              Only academy-verified and student-consented profile sections are displayed.
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
