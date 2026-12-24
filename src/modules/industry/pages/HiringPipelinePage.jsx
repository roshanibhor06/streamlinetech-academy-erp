import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  CalendarClock,
  CheckCircle2,
  XCircle,
  UserCheck,
  Gift,
  Eye,
  RotateCcw,
  ClipboardList,
  Briefcase,
} from "lucide-react";
import Modal from "../../../components/common/Modal";
import { useIndustry } from "../context/IndustryContext";
import { displayStatusLabel } from "../config/navigation";
import StatusPill from "../components/StatusPill";
import ConfirmDialog from "../components/ConfirmDialog";

export default function HiringPipelinePage({
  externalInterviewPrefill = null,
  onClearExternalInterviewPrefill,
  initialOpportunityId = "",
  onClearOpportunityFilter,
}) {
  const {
    candidates,
    opportunities,
    applications,
    interviews,
    offers,
    placements,
    setViewingCandidateId,
    updateApplicationStage,
    scheduleInterview,
    updateInterview,
    releaseOffer,
    updateOfferStatus,
    updatePlacement,
  } = useIndustry();

  const [tab, setTab] = useState("applications");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("All");
  const [roleFilter, setRoleFilter] = useState(initialOpportunityId || "All");
  const [branchFilter, setBranchFilter] = useState("All");

  // Confirmations
  const [confirmAction, setConfirmAction] = useState(null); // { app, nextStage, candName }
  const [confirmOfferAction, setConfirmOfferAction] = useState(null);

  // Modals
  const [scheduleModal, setScheduleModal] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    candidateId: candidates[0]?.id || "",
    opportunityId: opportunities[0]?.id || "",
    date: "2026-04-28",
    time: "11:00 AM",
    mode: "Video Call (Google Meet)",
    interviewer: "Engineering Panel",
  });

  const [feedbackIntv, setFeedbackIntv] = useState(null);
  const [fbForm, setFbForm] = useState({
    outcomeStage: "Selected",
    rating: "4.5",
    feedback: "",
  });

  const [offerApp, setOfferApp] = useState(null);
  const [offerForm, setOfferForm] = useState({
    roleTitle: "",
    compensation: "",
    joiningDate: "2026-05-15",
  });

  const [editingPlacement, setEditingPlacement] = useState(null);
  const [plcForm, setPlcForm] = useState({
    joiningStatus: "Pending Joining",
    internshipProgress: "0",
    remarks: "",
  });

  useEffect(() => {
    if (initialOpportunityId) {
      setTab("applications");
      setRoleFilter(initialOpportunityId);
    }
  }, [initialOpportunityId]);

  useEffect(() => {
    if (externalInterviewPrefill) {
      setTab("interviews");
      setScheduleForm((prev) => ({
        ...prev,
        candidateId: externalInterviewPrefill.candidateId || prev.candidateId,
        opportunityId:
          externalInterviewPrefill.opportunityId ||
          opportunities[0]?.id ||
          prev.opportunityId,
      }));
      setScheduleModal(true);
    }
  }, [externalInterviewPrefill, opportunities]);

  const branches = useMemo(
    () =>
      Array.from(
        new Set(candidates.map((c) => c.branch).filter(Boolean)),
      ).sort(),
    [candidates],
  );

  const findCandidate = (cid = "") => {
    const clean = String(cid || "").trim().toUpperCase().replace(/^(STL|STU)-/, "");
    return candidates.find(
      (c) =>
        c.id === cid ||
        String(c.id || "").trim().toUpperCase().replace(/^(STL|STU)-/, "") === clean,
    );
  };

  const enrichedApps = useMemo(
    () =>
      applications.map((app) => ({
        ...app,
        candidate: findCandidate(app.candidateId),
        opportunity: opportunities.find((o) => o.id === app.opportunityId),
        statusLabel: displayStatusLabel(app.stage),
      })),
    [applications, candidates, opportunities],
  );

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedApps.filter((a) => {
      if (stageFilter !== "All" && a.statusLabel !== stageFilter) return false;
      if (roleFilter !== "All" && a.opportunityId !== roleFilter) return false;
      if (branchFilter !== "All" && a.candidate?.branch !== branchFilter)
        return false;
      if (!q) return true;
      return (
        (a.candidate?.name || "").toLowerCase().includes(q) ||
        (a.opportunity?.title || "").toLowerCase().includes(q) ||
        (a.candidate?.branch || "").toLowerCase().includes(q)
      );
    });
  }, [enrichedApps, search, stageFilter, roleFilter, branchFilter]);

  const openScheduleFor = (candidateId, opportunityId) => {
    setScheduleForm((prev) => ({
      ...prev,
      candidateId: candidateId || candidates[0]?.id || "",
      opportunityId: opportunityId || opportunities[0]?.id || "",
    }));
    setScheduleModal(true);
  };

  const handleScheduleSubmit = (e) => {
    e.preventDefault();
    scheduleInterview(scheduleForm);
    setScheduleModal(false);
    if (onClearExternalInterviewPrefill) onClearExternalInterviewPrefill();
  };

  const handleFeedbackSubmit = (e) => {
    e.preventDefault();
    if (!feedbackIntv) return;
    updateInterview(feedbackIntv.id, {
      status: "Completed",
      rating: Number(fbForm.rating) || 4,
      feedback: fbForm.feedback,
      outcomeStage: fbForm.outcomeStage,
    });
    const matchedApp = applications.find(
      (a) =>
        a.candidateId === feedbackIntv.candidateId &&
        a.opportunityId === feedbackIntv.opportunityId,
    );
    if (matchedApp && fbForm.outcomeStage) {
      updateApplicationStage(
        matchedApp.id,
        fbForm.outcomeStage,
        fbForm.feedback || `Interview outcome: ${fbForm.outcomeStage}`,
      );
    }
    setFeedbackIntv(null);
  };

  const handleOfferSubmit = (e) => {
    e.preventDefault();
    if (!offerApp) return;
    releaseOffer({
      applicationId: offerApp.id,
      candidateId: offerApp.candidateId,
      opportunityId: offerApp.opportunityId,
      roleTitle: offerForm.roleTitle,
      offerType: offerApp.opportunity?.type || "Full-time",
      compensation: offerForm.compensation,
      joiningDate: offerForm.joiningDate,
    });
    setOfferApp(null);
  };

  const handlePlacementSave = (e) => {
    e.preventDefault();
    if (!editingPlacement) return;
    updatePlacement(editingPlacement.id, {
      joiningStatus: plcForm.joiningStatus,
      internshipProgress: Number(plcForm.internshipProgress) || 0,
      remarks: plcForm.remarks,
    });
    setEditingPlacement(null);
  };

  const hasAppFilters =
    search.trim() !== "" ||
    stageFilter !== "All" ||
    roleFilter !== "All" ||
    branchFilter !== "All";

  const clearAppFilters = () => {
    setSearch("");
    setStageFilter("All");
    setRoleFilter("All");
    setBranchFilter("All");
    if (onClearOpportunityFilter) onClearOpportunityFilter();
  };

  return (
    <div className="space-y-4 font-['Inter',sans-serif]">
      {/* Simple Navigation Tabs & Primary Schedule Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "applications", label: `Applications (${applications.length})` },
            { id: "interviews", label: `Interviews (${interviews.length})` },
            { id: "offers", label: `Offers & Placements (${offers.length})` },
          ].map((t) => (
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

        <button
          type="button"
          onClick={() => openScheduleFor(candidates[0]?.id, opportunities[0]?.id)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2a65ac] cursor-pointer"
        >
          <CalendarClock className="h-3.5 w-3.5" />
          Schedule Interview
        </button>
      </div>

      {/* TAB 1: APPLICATIONS */}
      {tab === "applications" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or applied role..."
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB]/60 py-2 pl-9 pr-3 text-xs text-[#142B4A] focus:border-[#3478C8] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              aria-label="Filter by Status"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#142B4A]"
            >
              <option value="All">All Statuses</option>
              <option value="New">New</option>
              <option value="Shortlisted">Shortlisted</option>
              <option value="Interview Scheduled">Interview Scheduled</option>
              <option value="Selected">Selected</option>
              <option value="Offer Released">Offer Released</option>
              <option value="Joined">Joined</option>
              <option value="Rejected">Rejected</option>
            </select>

            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                if (e.target.value === "All" && onClearOpportunityFilter) {
                  onClearOpportunityFilter();
                }
              }}
              aria-label="Filter by Role"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#142B4A]"
            >
              <option value="All">All Roles</option>
              {opportunities.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>

            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              aria-label="Filter by Branch"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#142B4A]"
            >
              <option value="All">All Branches</option>
              {branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            {hasAppFilters && (
              <button
                type="button"
                onClick={clearAppFilters}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>

          {filteredApps.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-xs">
              <ClipboardList className="h-8 w-8 text-[#3478C8]" />
              <h4 className="mt-3 text-sm font-semibold text-[#142B4A]">
                No applications match your filter
              </h4>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing filters or shortlist students from the Students directory.
              </p>
              {hasAppFilters && (
                <button
                  type="button"
                  onClick={clearAppFilters}
                  className="mt-4 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F3F6FB]/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Applied Role</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3">Application Date</th>
                    <th className="px-4 py-3">Current Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredApps.map((app) => {
                    const candName = app.candidate?.name || "Student";
                    const canShortlist = app.statusLabel === "New";
                    const canSchedule = ["New", "Shortlisted"].includes(
                      app.statusLabel,
                    );
                    const canSelect = [
                      "New",
                      "Shortlisted",
                      "Interview Scheduled",
                    ].includes(app.statusLabel);
                    const canOffer = app.statusLabel === "Selected";
                    const canReject = ![
                      "Selected",
                      "Offer Released",
                      "Joined",
                      "Rejected",
                    ].includes(app.statusLabel);

                    return (
                      <tr key={app.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#142B4A] text-[11px] font-bold text-white">
                              {app.candidate?.initials || "ST"}
                            </div>
                            <div>
                              <button
                                type="button"
                                onClick={() =>
                                  app.candidate &&
                                  setViewingCandidateId(app.candidate.id)
                                }
                                className="font-semibold text-[#142B4A] hover:text-[#3478C8] cursor-pointer"
                              >
                                {candName}
                              </button>
                              <p className="text-[11px] text-slate-400">
                                {app.candidate?.course || ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-[#142B4A]">
                          {app.opportunity?.title || "Opportunity"}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {app.candidate?.branch || "—"}
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {app.appliedDate}
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={app.statusLabel} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                app.candidate &&
                                setViewingCandidateId(app.candidate.id)
                              }
                              title="View profile"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#142B4A] hover:border-[#3478C8] cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              View
                            </button>

                            {canShortlist && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateApplicationStage(
                                    app.id,
                                    "Shortlisted",
                                    "Shortlisted from Applications list.",
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[#3478C8] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#2a65ac] cursor-pointer"
                              >
                                <UserCheck className="h-3 w-3" />
                                Shortlist
                              </button>
                            )}

                            {canSchedule && (
                              <button
                                type="button"
                                onClick={() =>
                                  openScheduleFor(
                                    app.candidateId,
                                    app.opportunityId,
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[#142B4A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1e3d66] cursor-pointer"
                              >
                                <CalendarClock className="h-3 w-3" />
                                Interview
                              </button>
                            )}

                            {canSelect && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({
                                    app,
                                    nextStage: "Selected",
                                    candName,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Select
                              </button>
                            )}

                            {canOffer && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOfferApp(app);
                                  setOfferForm({
                                    roleTitle: app.opportunity?.title || "",
                                    compensation:
                                      app.opportunity?.compensation ||
                                      "₹15,000/mo",
                                    joiningDate: "2026-05-15",
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#3478C8] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#2a65ac] cursor-pointer"
                              >
                                <Gift className="h-3 w-3" />
                                Release Offer
                              </button>
                            )}

                            {canReject && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({
                                    app,
                                    nextStage: "Rejected",
                                    candName,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                              >
                                <XCircle className="h-3 w-3" />
                                Reject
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
      )}

      {/* TAB 2: INTERVIEWS */}
      {tab === "interviews" && (
        <div className="space-y-3">
          {interviews.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-xs text-slate-500 shadow-xs">
              No interviews scheduled yet. Click "Schedule Interview" to arrange one.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {interviews.map((intv) => {
                const cand = findCandidate(intv.candidateId);
                const opp = opportunities.find(
                  (o) => o.id === intv.opportunityId,
                );
                return (
                  <div
                    key={intv.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => cand && setViewingCandidateId(cand.id)}
                          className="text-sm font-bold text-[#142B4A] hover:text-[#3478C8] cursor-pointer"
                        >
                          {cand?.name || "Candidate"}
                        </button>
                        <p className="text-xs text-slate-500">
                          {opp?.title || "Role"} · {intv.mode}
                        </p>
                      </div>
                      <StatusPill status={intv.status} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span>
                        <strong>Date:</strong> {intv.date} at {intv.time}
                      </span>
                      <span>·</span>
                      <span>
                        <strong>Interviewer:</strong> {intv.interviewer}
                      </span>
                    </div>
                    {intv.feedback && (
                      <p className="mt-2 rounded-lg bg-[#F3F6FB] p-2.5 text-xs text-slate-600">
                        {intv.feedback}
                      </p>
                    )}
                    {intv.status === "Scheduled" && (
                      <div className="mt-3 flex justify-end border-t border-slate-100 pt-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setFeedbackIntv(intv);
                            setFbForm({
                              outcomeStage: "Selected",
                              rating: "4.5",
                              feedback: "",
                            });
                          }}
                          className="rounded-xl bg-[#142B4A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e3d66] cursor-pointer"
                        >
                          Complete & Submit Outcome
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: OFFERS & PLACEMENTS */}
      {tab === "offers" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <h3 className="mb-3 text-sm font-semibold text-[#142B4A]">
              Released Offers
            </h3>
            {offers.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No offers released yet. Select a candidate first to release an offer.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="pb-2.5">Student</th>
                      <th className="pb-2.5">Role</th>
                      <th className="pb-2.5">Compensation</th>
                      <th className="pb-2.5">Joining Date</th>
                      <th className="pb-2.5">Status</th>
                      <th className="pb-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {offers.map((off) => {
                      const cand = findCandidate(off.candidateId);
                      return (
                        <tr key={off.id}>
                          <td className="py-2.5 font-semibold text-[#142B4A]">
                            {cand?.name || "Student"}
                          </td>
                          <td className="py-2.5 text-slate-600">
                            {off.roleTitle}
                          </td>
                          <td className="py-2.5 text-slate-600">
                            {off.compensation}
                          </td>
                          <td className="py-2.5 text-slate-600">
                            {off.joiningDate}
                          </td>
                          <td className="py-2.5">
                            <StatusPill status={off.status} />
                          </td>
                          <td className="py-2.5 text-right">
                            {off.status === "Pending" && (
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateOfferStatus(off.id, "Accepted")
                                  }
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                                >
                                  Mark Joined
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmOfferAction({
                                      offerId: off.id,
                                      status: "Declined",
                                      name: cand?.name || "Student",
                                    })
                                  }
                                  className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700 cursor-pointer"
                                >
                                  Declined
                                </button>
                              </div>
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

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-[#142B4A]">
              <Briefcase className="h-4 w-4 text-[#3478C8]" />
              Placed & Onboarding Students
            </h3>
            {placements.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No confirmed placements recorded yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {placements.map((plc) => {
                  const cand = findCandidate(plc.candidateId);
                  return (
                    <div
                      key={plc.id}
                      className="rounded-xl border border-slate-200/80 p-3.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#142B4A]">
                            {cand?.name || "Student"}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {plc.roleTitle} · Joined {plc.joiningDate}
                          </p>
                        </div>
                        <StatusPill status={plc.joiningStatus} />
                      </div>
                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-[11px] text-slate-500">
                          Progress: {plc.internshipProgress}%
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPlacement(plc);
                            setPlcForm({
                              joiningStatus: plc.joiningStatus,
                              internshipProgress: String(
                                plc.internshipProgress || 0,
                              ),
                              remarks: plc.remarks || "",
                            });
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#142B4A] hover:border-[#3478C8] cursor-pointer"
                        >
                          Update Status
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction) {
            updateApplicationStage(
              confirmAction.app.id,
              confirmAction.nextStage,
              confirmAction.nextStage === "Selected"
                ? "Candidate selected for the role."
                : "Application rejected.",
            );
          }
          setConfirmAction(null);
        }}
        title={
          confirmAction?.nextStage === "Selected"
            ? "Select Candidate?"
            : "Reject Application?"
        }
        message={
          confirmAction?.nextStage === "Selected"
            ? `Mark ${confirmAction?.candName} as Selected?`
            : `Reject ${confirmAction?.candName}'s application?`
        }
        confirmLabel={
          confirmAction?.nextStage === "Selected" ? "Select" : "Reject"
        }
        tone={confirmAction?.nextStage === "Rejected" ? "danger" : "primary"}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmOfferAction)}
        onClose={() => setConfirmOfferAction(null)}
        onConfirm={() => {
          if (confirmOfferAction) {
            updateOfferStatus(
              confirmOfferAction.offerId,
              confirmOfferAction.status,
            );
          }
          setConfirmOfferAction(null);
        }}
        title="Mark Offer Declined?"
        message={`Record that ${confirmOfferAction?.name} declined this offer?`}
        confirmLabel="Mark Declined"
        tone="danger"
      />

      {/* Schedule Interview Modal */}
      {scheduleModal && (
        <Modal
          isOpen={scheduleModal}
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
                  setScheduleForm((f) => ({
                    ...f,
                    opportunityId: e.target.value,
                  }))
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
                    setScheduleForm((f) => ({
                      ...f,
                      interviewer: e.target.value,
                    }))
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
          isOpen={Boolean(feedbackIntv)}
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
        <Modal
          isOpen={Boolean(offerApp)}
          title="Release Offer"
          onClose={() => setOfferApp(null)}
        >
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
                className="inline-flex items-center gap-1 rounded-xl bg-[#3478C8] px-4 py-2 font-semibold text-white"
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
          isOpen={Boolean(editingPlacement)}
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
