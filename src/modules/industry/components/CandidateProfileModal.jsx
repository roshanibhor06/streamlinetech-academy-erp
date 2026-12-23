import React, { useMemo, useState } from "react";
import {
  Download,
  UserCheck,
  CalendarClock,
  CheckCircle2,
  XCircle,
  Award,
  Briefcase,
  FolderGit2,
  FileText,
  GraduationCap,
  MapPin,
} from "lucide-react";
import Modal from "../../../components/common/Modal";
import { useIndustry } from "../context/IndustryContext";
import { displayStatusLabel } from "../config/navigation";
import StatusPill from "./StatusPill";
import ConfirmDialog from "./ConfirmDialog";

const PROFILE_TABS = [
  { id: "overview", label: "Overview & Skills" },
  { id: "projects", label: "Projects & Experience" },
  { id: "performance", label: "Performance & Resume" },
];

export default function CandidateProfileModal({ onScheduleInterview }) {
  const {
    candidates,
    opportunities,
    applications,
    viewingCandidateId,
    setViewingCandidateId,
    shortlistCandidate,
    setCandidateDirectStage,
    navigate,
    notify,
  } = useIndustry();

  const candidate = useMemo(
    () => candidates.find((c) => c.id === viewingCandidateId) || null,
    [candidates, viewingCandidateId],
  );

  const [tab, setTab] = useState("overview");
  const [selectedOppId, setSelectedOppId] = useState("");
  const [pendingDecision, setPendingDecision] = useState(null); // "Selected" | "Rejected" | null

  const candidateApps = useMemo(() => {
    if (!candidate) return [];
    return applications.filter((a) => a.candidateId === candidate.id);
  }, [applications, candidate]);

  const activeOppId =
    selectedOppId ||
    candidateApps[0]?.opportunityId ||
    opportunities.find((o) => o.status === "Active")?.id ||
    opportunities[0]?.id ||
    "";

  const activeApp = useMemo(
    () => candidateApps.find((a) => a.opportunityId === activeOppId) || candidateApps[0],
    [candidateApps, activeOppId],
  );

  if (!candidate) return null;

  const handleClose = () => {
    setViewingCandidateId(null);
    setTab("overview");
    setPendingDecision(null);
  };

  const handleDownloadResume = () => {
    const content = [
      `STREAMLINE TECH ACADEMY - CANDIDATE RESUME`,
      `==========================================`,
      `Name: ${candidate.name} (${candidate.id})`,
      `Course: ${candidate.course}`,
      `Specialization: ${candidate.specialization}`,
      `Branch: ${candidate.branch}`,
      `Graduation Year: ${candidate.graduationYear}`,
      `Academic Score: ${candidate.academicScore}% | CGPA: ${candidate.cgpa}`,
      `Internship Available: ${candidate.internshipAvailable ? "Yes" : "No"}`,
      ``,
      `SUMMARY`,
      candidate.resumeSummary || "Verified academy candidate profile.",
      ``,
      `TECHNICAL SKILLS`,
      (candidate.technicalSkills || []).join(", "),
      ``,
      `SOFT SKILLS`,
      (candidate.softSkills || []).join(", "),
      ``,
      `CERTIFICATIONS`,
      (candidate.certifications || []).join(", ") || "None listed",
      ``,
      `PROJECTS`,
      ...(candidate.projects || []).map(
        (p) => `- ${p.title} (${p.stack}): ${p.summary}`,
      ),
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = candidate.resumeFileName || `${candidate.name.replace(/\s+/g, "_")}_Resume.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify(`Downloaded resume for ${candidate.name}.`, "success");
  };

  const handleSchedule = () => {
    const candId = candidate.id;
    const oppId = activeOppId;
    handleClose();
    if (onScheduleInterview) {
      onScheduleInterview(candId, oppId);
    } else {
      navigate("industry-hiring");
    }
  };

  const handleDecisionConfirm = () => {
    if (!pendingDecision) return;
    setCandidateDirectStage(
      candidate.id,
      activeOppId,
      pendingDecision,
      pendingDecision === "Selected"
        ? "Selected candidate from profile review."
        : "Application closed after profile review.",
    );
    setPendingDecision(null);
  };

  return (
    <>
      <Modal
        isOpen={Boolean(candidate)}
        onClose={handleClose}
        title="Student Profile"
        subtitle={`${candidate.id} · ${candidate.course}`}
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4 font-['Inter',sans-serif]">
          {/* Candidate Header Card */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-[#F3F6FB]/70 p-4">
            <div className="flex items-center gap-3.5">
              {candidate.avatarUrl ? (
                <img
                  src={candidate.avatarUrl}
                  alt={candidate.name}
                  className="h-14 w-14 rounded-full object-cover border border-slate-200"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#142B4A] text-base font-bold text-white">
                  {candidate.initials}
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-[#142B4A]">
                    {candidate.name}
                  </h3>
                  {activeApp && (
                    <StatusPill status={displayStatusLabel(activeApp.stage)} />
                  )}
                </div>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <GraduationCap className="h-3.5 w-3.5 text-[#3478C8]" />
                    {candidate.course} ({candidate.graduationYear})
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {candidate.branch}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                  candidate.internshipAvailable
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-200/70 text-slate-700"
                }`}
              >
                {candidate.internshipAvailable
                  ? "Available for Internship"
                  : "Full-Time Only"}
              </span>
              <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#142B4A] border border-slate-200">
                Score {candidate.academicScore}%
              </span>
            </div>
          </div>

          {/* Clean Section Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
            {PROFILE_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  tab === t.id
                    ? "bg-[#142B4A] text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {tab === "overview" && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 rounded-xl border border-slate-200/80 bg-white p-3.5">
                <div>
                  <p className="text-[11px] text-slate-400">Specialization</p>
                  <p className="mt-0.5 font-semibold text-[#142B4A]">
                    {candidate.specialization}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Experience</p>
                  <p className="mt-0.5 font-semibold text-[#142B4A]">
                    {candidate.experienceLabel || "Fresher"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Placement Status</p>
                  <p className="mt-0.5 font-semibold text-[#142B4A]">
                    {candidate.placementStatus}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold text-[#142B4A]">
                  Technical Skills
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(candidate.technicalSkills || []).map((sk) => (
                    <span
                      key={sk}
                      className="rounded-lg bg-[#3478C8]/10 px-2.5 py-1 text-xs font-medium text-[#142B4A]"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold text-[#142B4A]">
                  Soft Skills
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(candidate.softSkills || []).map((sk) => (
                    <span
                      key={sk}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#142B4A]">
                  <Award className="h-3.5 w-3.5 text-[#3478C8]" />
                  Certifications
                </h4>
                {(candidate.certifications || []).length === 0 ? (
                  <p className="text-slate-400">No certifications listed.</p>
                ) : (
                  <ul className="list-disc pl-5 space-y-1 text-slate-600">
                    {candidate.certifications.map((cert) => (
                      <li key={cert}>{cert}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {tab === "projects" && (
            <div className="space-y-4 text-xs">
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#142B4A]">
                  <FolderGit2 className="h-3.5 w-3.5 text-[#3478C8]" />
                  Projects
                </h4>
                {(candidate.projects || []).length === 0 ? (
                  <p className="rounded-xl border border-slate-200 p-4 text-center text-slate-400">
                    No project submissions yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {candidate.projects.map((p, idx) => (
                      <div
                        key={p.title || idx}
                        className="rounded-xl border border-slate-200/80 bg-white p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-[#142B4A]">
                            {p.title}
                          </p>
                          {p.verified && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Verified
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] font-medium text-[#3478C8]">
                          {p.stack}
                        </p>
                        <p className="mt-1.5 text-slate-600">{p.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#142B4A]">
                  <Briefcase className="h-3.5 w-3.5 text-[#3478C8]" />
                  Internship Experience
                </h4>
                {(candidate.internships || []).length === 0 ? (
                  <p className="text-slate-400">No prior internship records.</p>
                ) : (
                  <div className="space-y-2">
                    {candidate.internships.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5"
                      >
                        <div>
                          <p className="font-semibold text-[#142B4A]">
                            {item.role}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {item.company}
                          </p>
                        </div>
                        <span className="text-[11px] font-medium text-slate-500">
                          {item.duration}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "performance" && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200/80 bg-[#F3F6FB]/60 p-3.5 text-center">
                  <p className="text-[11px] text-slate-500">Academic Score</p>
                  <p className="mt-1 text-lg font-bold text-[#142B4A]">
                    {candidate.academicScore}%
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-[#F3F6FB]/60 p-3.5 text-center">
                  <p className="text-[11px] text-slate-500">CGPA</p>
                  <p className="mt-1 text-lg font-bold text-[#142B4A]">
                    {candidate.cgpa}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-[#F3F6FB]/60 p-3.5 text-center">
                  <p className="text-[11px] text-slate-500">Attendance</p>
                  <p className="mt-1 text-lg font-bold text-[#142B4A]">
                    {candidate.attendance}%
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#3478C8]" />
                    <div>
                      <p className="font-semibold text-[#142B4A]">
                        {candidate.resumeFileName || "Candidate_Resume.pdf"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Verified academy resume shared with consent
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadResume}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e3d66] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Resume
                  </button>
                </div>
                {candidate.resumeSummary && (
                  <p className="mt-3 rounded-lg bg-[#F3F6FB] p-3 text-slate-600 leading-relaxed">
                    {candidate.resumeSummary}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Simple Recruitment Action Bar */}
          <div className="space-y-2.5 border-t border-slate-200 pt-3">
            {opportunities.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-slate-500">Target Role:</span>
                <select
                  value={activeOppId}
                  onChange={(e) => setSelectedOppId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#142B4A]"
                >
                  {opportunities.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title} ({o.kind})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleDownloadResume}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#142B4A] hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download Resume
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => shortlistCandidate(candidate.id, activeOppId)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2a65ac] cursor-pointer"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Shortlist
                </button>
                <button
                  type="button"
                  onClick={handleSchedule}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e3d66] cursor-pointer"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  Schedule Interview
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDecision("Selected")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Select Candidate
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDecision("Rejected")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject Candidate
                </button>
              </div>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(pendingDecision)}
        onClose={() => setPendingDecision(null)}
        onConfirm={handleDecisionConfirm}
        title={
          pendingDecision === "Selected"
            ? "Select Candidate?"
            : "Reject Candidate?"
        }
        message={
          pendingDecision === "Selected"
            ? `Confirm selecting ${candidate.name} for this opportunity?`
            : `Are you sure you want to mark ${candidate.name} as Rejected?`
        }
        confirmLabel={
          pendingDecision === "Selected" ? "Confirm Select" : "Confirm Reject"
        }
        tone={pendingDecision === "Rejected" ? "danger" : "primary"}
      />
    </>
  );
}
