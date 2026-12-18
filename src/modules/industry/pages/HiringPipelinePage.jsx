import React, { useMemo, useState } from "react";
import {
  Award,
  CalendarPlus,
  CheckCircle2,
  Download,
  History,
  TrendingUp,
  UserCheck,
  XCircle,
} from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import { PIPELINE_STAGES } from "../config/navigation";
import IndustryHeader from "../components/IndustryHeader";
import StatusPill from "../components/StatusPill";
import Modal from "../../../components/common/Modal";

const NEXT_STAGE_MAP = {
  "New Application": { stage: "Shortlisted", label: "Shortlist" },
  "Under Review": { stage: "Shortlisted", label: "Shortlist" },
  Shortlisted: { stage: "__schedule__", label: "Schedule Interview" },
  "Interview Scheduled": { stage: "Selected", label: "Select" },
  Selected: { stage: "__offer__", label: "Release Offer" },
  "Offer Released": { stage: "Joined", label: "Mark Joined" },
};

export default function HiringPipelinePage({
  initialTab = "shortlist",
  externalInterviewPrefill = null,
  onClearExternalInterviewPrefill,
}) {
  const {
    applications,
    candidates,
    opportunities,
    interviews,
    offers,
    placements,
    updateApplicationStage,
    scheduleInterview,
    updateInterview,
    releaseOffer,
    updateOfferStatus,
    updatePlacement,
    setViewingCandidateId,
    notify,
  } = useIndustry();

  const normalizedInitial =
    initialTab === "placements" ? "offers" : initialTab || "shortlist";

  const [tab, setTab] = useState(normalizedInitial);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("All");
  const [interviewFilter, setInterviewFilter] = useState("All");

  // Modals
  const [historyApp, setHistoryApp] = useState(null);
  const [scheduleModal, setScheduleModal] = useState(() =>
    Boolean(externalInterviewPrefill),
  );
  const [scheduleForm, setScheduleForm] = useState(() => ({
    candidateId: externalInterviewPrefill?.candidateId || candidates[0]?.id || "",
    opportunityId:
      externalInterviewPrefill?.opportunityId ||
      opportunities.find((o) => o.status === "Active")?.id ||
      opportunities[0]?.id ||
      "",
    applicationId: externalInterviewPrefill?.applicationId || "",
    date: "2026-12-20",
    time: "11:00 AM",
    mode: "Video Call (Google Meet)",
    interviewer: "Kunal Deshpande",
    round: "Technical Round",
  }));

  const [feedbackIntv, setFeedbackIntv] = useState(null);
  const [fbForm, setFbForm] = useState({
    status: "Completed",
    rating: "4.5",
    feedback: "",
    outcomeStage: "Selected",
  });

  const [offerApp, setOfferApp] = useState(null);
  const [offerForm, setOfferForm] = useState({
    roleTitle: "",
    offerType: "Full-Time",
    compensation: "",
    joiningDate: "2027-01-05",
    location: "Pune Main (Hybrid)",
  });

  const [editingPlacement, setEditingPlacement] = useState(null);
  const [plcForm, setPlcForm] = useState({
    joiningStatus: "Joined",
    internshipProgress: 50,
    remarks: "",
  });

  const candidateOf = (id) => candidates.find((c) => c.id === id);
  const oppOf = (id) => opportunities.find((o) => o.id === id);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((app) => {
      if (stageFilter !== "All" && app.stage !== stageFilter) return false;
      if (!q) return true;
      const cand = candidates.find((c) => c.id === app.candidateId);
      const opp = opportunities.find((o) => o.id === app.opportunityId);
      return (
        (cand?.name || "").toLowerCase().includes(q) ||
        (opp?.title || "").toLowerCase().includes(q) ||
        app.stage.toLowerCase().includes(q)
      );
    });
  }, [applications, stageFilter, search, candidates, opportunities]);

  const filteredInterviews = useMemo(
    () =>
      interviews.filter(
        (i) => interviewFilter === "All" || i.status === interviewFilter,
      ),
    [interviews, interviewFilter],
  );

  const openScheduleModal = (candId, oppId, appId = "") => {
    const targetCand = candId || candidates[0]?.id || "";
    const linked = applications.find((a) => a.candidateId === targetCand);
    setScheduleForm((prev) => ({
      ...prev,
      candidateId: targetCand,
      opportunityId: oppId || linked?.opportunityId || opportunities[0]?.id || "",
      applicationId: appId || linked?.id || "",
    }));
    setScheduleModal(true);
  };

  const openOfferModal = (app) => {
    const opp = oppOf(app.opportunityId);
    setOfferForm({
      roleTitle: opp?.title || "Trainee Engineer",
      offerType: opp?.kind === "Internship" ? "Internship" : "Full-Time",
      compensation: opp?.compensation || "5.8 LPA",
      joiningDate: "2027-01-05",
      location: `${opp?.location || "Pune Main"} (${opp?.workMode || "Hybrid"})`,
    });
    setOfferApp(app);
  };

  const handleNextStep = async (app, action) => {
    if (action.stage === "__schedule__") {
      openScheduleModal(app.candidateId, app.opportunityId, app.id);
      return;
    }
    if (action.stage === "__offer__") {
      openOfferModal(app);
      return;
    }
    await updateApplicationStage(
      app.id,
      action.stage,
      `Moved to ${action.stage}`,
    );
  };

  const handleScheduleSubmit = async (e) => {
    e.preventDefault();
    if (!scheduleForm.candidateId || !scheduleForm.opportunityId) return;
    await scheduleInterview(scheduleForm);
    setScheduleModal(false);
    if (onClearExternalInterviewPrefill) onClearExternalInterviewPrefill();
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!feedbackIntv) return;
    await updateInterview(
      feedbackIntv.id,
      {
        status: fbForm.status,
        rating: fbForm.status === "Completed" ? Number(fbForm.rating) : null,
        feedback: fbForm.feedback.trim(),
      },
      fbForm.outcomeStage || null,
    );
    setFeedbackIntv(null);
  };

  const handleOfferSubmit = async (e) => {
    e.preventDefault();
    if (!offerApp) return;
    await releaseOffer({
      applicationId: offerApp.id,
      candidateId: offerApp.candidateId,
      opportunityId: offerApp.opportunityId,
      ...offerForm,
    });
    setOfferApp(null);
  };

  const handlePlacementSave = (e) => {
    e.preventDefault();
    if (!editingPlacement) return;
    updatePlacement(editingPlacement.id, {
      joiningStatus: plcForm.joiningStatus,
      internshipProgress: Number(plcForm.internshipProgress),
      remarks: plcForm.remarks.trim(),
    });
    setEditingPlacement(null);
  };

  const exportPlacements = () => {
    const header = ["Candidate", "Role", "Package", "Joining Date", "Status", "Progress %"];
    const rows = placements.map((p) => [
      candidateOf(p.candidateId)?.name || p.candidateId,
      p.roleTitle,
      p.packageLabel,
      p.joiningDate,
      p.joiningStatus,
      p.internshipProgress,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "placements-report.csv";
    a.click();
    URL.revokeObjectURL(url);
    notify("Placement report exported.");
  };

  const tabs = [
    { id: "shortlist", label: `Candidates (${applications.length})`, icon: UserCheck },
    { id: "interviews", label: `Interviews (${interviews.length})`, icon: CalendarPlus },
    { id: "offers", label: `Offers & Placed (${offers.length + placements.length})`, icon: Award },
  ];

  return (
    <div className="space-y-5">
      <IndustryHeader
        title="Hiring Pipeline"
        subtitle="Track candidates through shortlisting, interviews, offers, and placement."
      />

      {/* Simple 3-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#142B4A] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-[#F3F6FB]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => openScheduleModal()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2764ad]"
        >
          <CalendarPlus className="h-3.5 w-3.5" />
          Schedule Interview
        </button>
      </div>

      {/* TAB 1: Candidates Pipeline */}
      {tab === "shortlist" && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search candidate or role..."
              className="w-full sm:w-64 rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A] outline-none focus:border-[#3478C8] focus:bg-white"
            />
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A] outline-none focus:border-[#3478C8]"
            >
              <option value="All">Stage: All ({applications.length})</option>
              {PIPELINE_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st} ({applications.filter((a) => a.stage === st).length})
                </option>
              ))}
            </select>
          </div>

          {filteredApps.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No candidates match your filter.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200/80">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F3F6FB] text-[11px] font-semibold uppercase text-[#142B4A]">
                    <th className="px-4 py-3">Candidate</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3 text-right">Next Step</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredApps.map((app) => {
                    const cand = candidateOf(app.candidateId);
                    const opp = oppOf(app.opportunityId);
                    const nextAction = NEXT_STAGE_MAP[app.stage];
                    return (
                      <tr key={app.id} className="hover:bg-[#8EC5F5]/10">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => cand && setViewingCandidateId(cand.id)}
                            className="text-left group"
                          >
                            <p className="text-xs font-bold text-[#142B4A] group-hover:text-[#3478C8]">
                              {cand?.name || app.candidateId}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Match {app.matchScore}% · {app.remarks}
                            </p>
                          </button>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-[#142B4A]">
                          {opp?.title || app.opportunityId}
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={app.stage} />
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setHistoryApp(app)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                            title="View history"
                          >
                            <History className="h-3.5 w-3.5 inline" />
                          </button>
                          {nextAction && (
                            <button
                              type="button"
                              onClick={() => handleNextStep(app, nextAction)}
                              className="rounded-lg bg-[#3478C8] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#2764ad]"
                            >
                              {nextAction.label}
                            </button>
                          )}
                          {app.stage !== "Rejected" && app.stage !== "Joined" && (
                            <button
                              type="button"
                              onClick={() =>
                                updateApplicationStage(app.id, "Rejected", "Application closed")
                              }
                              className="rounded-lg border border-rose-200 px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                              title="Reject"
                            >
                              <XCircle className="h-3.5 w-3.5 inline" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Interviews */}
      {tab === "interviews" && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#142B4A]">
              Scheduled &amp; Completed Interviews
            </h3>
            <select
              value={interviewFilter}
              onChange={(e) => setInterviewFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-1.5 text-xs font-semibold text-[#142B4A]"
            >
              <option value="All">Status: All</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          {filteredInterviews.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No interviews found.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200/80">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F3F6FB] text-[11px] font-semibold uppercase text-[#142B4A]">
                    <th className="px-4 py-3">Candidate &amp; Role</th>
                    <th className="px-4 py-3">Schedule</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInterviews.map((intv) => {
                    const cand = candidateOf(intv.candidateId);
                    const opp = oppOf(intv.opportunityId);
                    return (
                      <tr key={intv.id} className="hover:bg-[#8EC5F5]/10">
                        <td className="px-4 py-3">
                          <p className="text-xs font-bold text-[#142B4A]">
                            {cand?.name || intv.candidateId}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {opp?.title || intv.opportunityId} · {intv.round}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div>
                            {intv.date} · {intv.time}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {intv.mode} · {intv.interviewer}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={intv.status} />
                          {intv.rating && (
                            <span className="ml-2 text-xs font-semibold text-amber-600">
                              ★ {intv.rating}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setFbForm({
                                status: "Completed",
                                rating: String(intv.rating || "4.5"),
                                feedback: intv.feedback || "",
                                outcomeStage: "Selected",
                              });
                              setFeedbackIntv(intv);
                            }}
                            className="rounded-lg border border-[#3478C8]/40 px-2.5 py-1 text-xs font-semibold text-[#3478C8] hover:bg-[#F3F6FB]"
                          >
                            {intv.status === "Scheduled" ? "Add Feedback" : "Edit"}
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
      )}

      {/* TAB 3: Offers & Placed */}
      {tab === "offers" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-[#142B4A]">
              Released Offers ({offers.length})
            </h3>
            {offers.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                No offers released yet. Select a candidate in the Candidates tab to release an offer.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F3F6FB] text-[11px] font-semibold uppercase text-[#142B4A]">
                      <th className="px-4 py-3">Candidate &amp; Role</th>
                      <th className="px-4 py-3">Compensation</th>
                      <th className="px-4 py-3">Joining Date</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {offers.map((o) => {
                      const cand = candidateOf(o.candidateId);
                      return (
                        <tr key={o.id} className="hover:bg-[#8EC5F5]/10">
                          <td className="px-4 py-3">
                            <p className="text-xs font-bold text-[#142B4A]">
                              {cand?.name || o.candidateId}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {o.roleTitle} · {o.offerType}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-[#142B4A]">
                            {o.compensation}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {o.joiningDate}
                          </td>
                          <td className="px-4 py-3">
                            <StatusPill status={o.status} />
                          </td>
                          <td className="px-4 py-3 text-right space-x-1.5">
                            {o.status === "Released" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => updateOfferStatus(o.id, "Accepted")}
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                                >
                                  Accept
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateOfferStatus(o.id, "Declined")}
                                  className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                >
                                  Decline
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#142B4A] flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-[#3478C8]" />
                Placed Students ({placements.length})
              </h3>
              <button
                type="button"
                onClick={exportPlacements}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-[#F3F6FB]"
              >
                <Download className="h-3.5 w-3.5 text-[#3478C8]" /> Export CSV
              </button>
            </div>

            {placements.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                No placed students yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F3F6FB] text-[11px] font-semibold uppercase text-[#142B4A]">
                      <th className="px-4 py-3">Student &amp; Role</th>
                      <th className="px-4 py-3">Package</th>
                      <th className="px-4 py-3">Joining</th>
                      <th className="px-4 py-3">Progress</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {placements.map((p) => {
                      const cand = candidateOf(p.candidateId);
                      return (
                        <tr key={p.id} className="hover:bg-[#8EC5F5]/10">
                          <td className="px-4 py-3">
                            <p className="text-xs font-bold text-[#142B4A]">
                              {cand?.name || p.candidateId}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {p.roleTitle} · {p.branch}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-[#142B4A]">
                            {p.packageLabel}
                          </td>
                          <td className="px-4 py-3">
                            <StatusPill status={p.joiningStatus} />
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-[#3478C8]">
                            {p.internshipProgress}%
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setPlcForm({
                                  joiningStatus: p.joiningStatus,
                                  internshipProgress: p.internshipProgress,
                                  remarks: p.remarks || "",
                                });
                                setEditingPlacement(p);
                              }}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
                            >
                              Update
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
      )}

      {/* Stage History Modal */}
      {historyApp && (
        <Modal
          title="Candidate History"
          onClose={() => setHistoryApp(null)}
        >
          <div className="space-y-3 text-xs">
            <div className="font-bold text-[#142B4A]">
              {candidateOf(historyApp.candidateId)?.name || historyApp.candidateId}{" "}
              · {oppOf(historyApp.opportunityId)?.title}
            </div>
            <div className="space-y-2">
              {historyApp.history.map((h, i) => (
                <div
                  key={`${h.date}-${i}`}
                  className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3"
                >
                  <div className="flex justify-between font-semibold text-[#142B4A]">
                    <span>{h.stage}</span>
                    <span className="text-slate-400">{h.date}</span>
                  </div>
                  <p className="mt-1 text-slate-600">{h.note}</p>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}

      {/* Schedule Interview Modal */}
      {scheduleModal && (
        <Modal
          title="Schedule Interview"
          onClose={() => {
            setScheduleModal(false);
            if (onClearExternalInterviewPrefill) onClearExternalInterviewPrefill();
          }}
        >
          <form onSubmit={handleScheduleSubmit} className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Candidate
              </label>
              <select
                value={scheduleForm.candidateId}
                onChange={(e) =>
                  setScheduleForm((f) => ({ ...f, candidateId: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.course})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Opportunity
              </label>
              <select
                value={scheduleForm.opportunityId}
                onChange={(e) =>
                  setScheduleForm((f) => ({ ...f, opportunityId: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                {opportunities.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#142B4A]">
                  Date
                </label>
                <input
                  type="date"
                  value={scheduleForm.date}
                  onChange={(e) =>
                    setScheduleForm((f) => ({ ...f, date: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#142B4A]">
                  Time
                </label>
                <input
                  type="text"
                  value={scheduleForm.time}
                  onChange={(e) =>
                    setScheduleForm((f) => ({ ...f, time: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#142B4A]">
                  Mode
                </label>
                <select
                  value={scheduleForm.mode}
                  onChange={(e) =>
                    setScheduleForm((f) => ({ ...f, mode: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option>Video Call (Google Meet)</option>
                  <option>In-Person (Office)</option>
                  <option>Phone Screen</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#142B4A]">
                  Interviewer
                </label>
                <input
                  type="text"
                  value={scheduleForm.interviewer}
                  onChange={(e) =>
                    setScheduleForm((f) => ({ ...f, interviewer: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setScheduleModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#3478C8] px-4 py-2 font-semibold text-white"
              >
                Confirm Schedule
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Interview Feedback Modal */}
      {feedbackIntv && (
        <Modal
          title="Interview Feedback"
          onClose={() => setFeedbackIntv(null)}
        >
          <form onSubmit={handleFeedbackSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#142B4A]">
                  Outcome
                </label>
                <select
                  value={fbForm.outcomeStage}
                  onChange={(e) =>
                    setFbForm((f) => ({ ...f, outcomeStage: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option value="Selected">Selected</option>
                  <option value="Shortlisted">Keep Shortlisted</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#142B4A]">
                  Rating (1–5)
                </label>
                <input
                  type="number"
                  min="1"
                  max="5"
                  step="0.5"
                  value={fbForm.rating}
                  onChange={(e) =>
                    setFbForm((f) => ({ ...f, rating: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Feedback Notes
              </label>
              <textarea
                rows={3}
                value={fbForm.feedback}
                onChange={(e) =>
                  setFbForm((f) => ({ ...f, feedback: e.target.value }))
                }
                placeholder="Strengths, technical depth, next steps..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFeedbackIntv(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#3478C8] px-4 py-2 font-semibold text-white"
              >
                Save Feedback
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Release Offer Modal */}
      {offerApp && (
        <Modal title="Release Offer" onClose={() => setOfferApp(null)}>
          <form onSubmit={handleOfferSubmit} className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Role Title
              </label>
              <input
                type="text"
                value={offerForm.roleTitle}
                onChange={(e) =>
                  setOfferForm((f) => ({ ...f, roleTitle: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#142B4A]">
                  Compensation / Stipend
                </label>
                <input
                  type="text"
                  value={offerForm.compensation}
                  onChange={(e) =>
                    setOfferForm((f) => ({ ...f, compensation: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#142B4A]">
                  Joining Date
                </label>
                <input
                  type="date"
                  value={offerForm.joiningDate}
                  onChange={(e) =>
                    setOfferForm((f) => ({ ...f, joiningDate: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOfferApp(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#3478C8] px-4 py-2 font-semibold text-white inline-flex items-center gap-1"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Release Offer
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Update Placement Modal */}
      {editingPlacement && (
        <Modal
          title="Update Placement"
          onClose={() => setEditingPlacement(null)}
        >
          <form onSubmit={handlePlacementSave} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#142B4A]">
                  Joining Status
                </label>
                <select
                  value={plcForm.joiningStatus}
                  onChange={(e) =>
                    setPlcForm((f) => ({ ...f, joiningStatus: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option>Pending Joining</option>
                  <option>Joined</option>
                  <option>Onboarding Complete</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#142B4A]">
                  Progress (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={plcForm.internshipProgress}
                  onChange={(e) =>
                    setPlcForm((f) => ({
                      ...f,
                      internshipProgress: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Remarks
              </label>
              <input
                type="text"
                value={plcForm.remarks}
                onChange={(e) =>
                  setPlcForm((f) => ({ ...f, remarks: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingPlacement(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#3478C8] px-4 py-2 font-semibold text-white"
              >
                Save Update
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
