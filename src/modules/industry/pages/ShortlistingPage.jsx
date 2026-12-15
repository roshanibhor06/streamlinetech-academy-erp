import React, { useMemo, useState } from "react";
import { History, MessageSquarePlus, Calendar, XCircle, Eye } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import { PIPELINE_STAGES } from "../config/navigation";
import IndustryHeader from "../components/IndustryHeader";
import StatusPill from "../components/StatusPill";
import Modal from "../../../components/common/Modal";

export default function ShortlistingPage({
  onRequestScheduleInterview,
  embedded = false,
}) {
  const {
    applications,
    candidates,
    opportunities,
    updateApplicationStage,
    setViewingCandidateId,
  } = useIndustry();

  const [stageFilter, setStageFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [historyApp, setHistoryApp] = useState(null);
  const [actionModal, setActionModal] = useState(null); // { app, nextStage }
  const [remark, setRemark] = useState("");

  const candidateOf = (id) => candidates.find((c) => c.id === id);
  const oppOf = (id) => opportunities.find((o) => o.id === id);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((app) => {
      if (stageFilter !== "All" && app.stage !== stageFilter) return false;
      if (!q) return true;
      const cand = candidates.find((c) => c.id === app.candidateId);
      const opp = opportunities.find((o) => o.id === app.opportunityId);
      return (
        app.id.toLowerCase().includes(q) ||
        (cand?.name || "").toLowerCase().includes(q) ||
        (opp?.title || "").toLowerCase().includes(q)
      );
    });
  }, [applications, stageFilter, search, candidates, opportunities]);

  const openStageModal = (app, nextStage) => {
    setRemark("");
    setActionModal({ app, nextStage });
  };

  const submitStageUpdate = async (e) => {
    e.preventDefault();
    if (!actionModal) return;
    await updateApplicationStage(
      actionModal.app.id,
      actionModal.nextStage,
      remark || `Moved to ${actionModal.nextStage}`,
    );
    setActionModal(null);
  };

  return (
    <div className="space-y-5">
      {!embedded && (
        <IndustryHeader
          title="Shortlisting & Recruitment Pipeline"
          subtitle="Move applicants from New Application through Shortlisted, Interviews, Offers, and Joined with full history."
        />
      )}

      {/* Pipeline Stage Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setStageFilter("All")}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              stageFilter === "All"
                ? "bg-[#142B4A] text-white"
                : "bg-[#F3F6FB] text-slate-600 hover:bg-[#8EC5F5]/25"
            }`}
          >
            All ({applications.length})
          </button>
          {PIPELINE_STAGES.map((st) => {
            const count = applications.filter((a) => a.stage === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  stageFilter === st
                    ? "bg-[#3478C8] text-white"
                    : "bg-[#F3F6FB] text-slate-600 hover:bg-[#8EC5F5]/25"
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search applicant or role..."
          className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-1.5 text-xs text-[#142B4A] outline-none focus:border-[#3478C8] focus:bg-white"
        />
      </div>

      {/* Pipeline Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No applications in this stage.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200/80">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F3F6FB] text-[11px] font-semibold uppercase text-[#142B4A]">
                  <th className="px-4 py-3">Applicant</th>
                  <th className="px-4 py-3">Opportunity</th>
                  <th className="px-4 py-3">Match</th>
                  <th className="px-4 py-3">Current Stage</th>
                  <th className="px-4 py-3">Internal Remarks</th>
                  <th className="px-4 py-3 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((app) => {
                  const cand = candidateOf(app.candidateId);
                  const opp = oppOf(app.opportunityId);
                  return (
                    <tr key={app.id} className="hover:bg-[#8EC5F5]/10">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#142B4A] text-xs font-bold text-white">
                            {cand?.initials || "ST"}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-[#142B4A]">
                              {cand?.name || app.candidateId}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {app.id} · Applied {app.appliedOn}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-[#142B4A]">
                          {opp?.title || app.opportunityId}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {opp?.kind} · {opp?.location}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-[#3478C8]">
                        {app.matchScore}%
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={app.stage} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                        {app.remarks}
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => cand && setViewingCandidateId(cand.id)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
                          title="View candidate profile"
                        >
                          <Eye className="h-3.5 w-3.5 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryApp(app)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
                        >
                          <History className="h-3.5 w-3.5 inline mr-1 text-[#3478C8]" />
                          History
                        </button>
                        <select
                          value=""
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) return;
                            if (val === "__schedule__" && onRequestScheduleInterview) {
                              onRequestScheduleInterview(
                                app.candidateId,
                                app.opportunityId,
                                app.id,
                              );
                            } else {
                              openStageModal(app, val);
                            }
                          }}
                          className="rounded-lg border border-[#3478C8]/40 bg-[#F3F6FB] px-2.5 py-1 text-xs font-semibold text-[#142B4A]"
                        >
                          <option value="">Move Stage...</option>
                          {PIPELINE_STAGES.filter((s) => s !== app.stage).map((s) => (
                            <option key={s} value={s}>
                              → {s}
                            </option>
                          ))}
                          <option value="__schedule__">📅 Schedule Interview...</option>
                        </select>
                        {app.stage !== "Rejected" && app.stage !== "Joined" && (
                          <button
                            type="button"
                            onClick={() => openStageModal(app, "Rejected")}
                            className="rounded-lg border border-rose-200 px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                            title="Reject application"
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

      {/* Update Stage & Remarks Modal */}
      <Modal
        isOpen={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={`Move to "${actionModal?.nextStage || ""}"`}
        subtitle={
          actionModal
            ? `${candidateOf(actionModal.app.candidateId)?.name || actionModal.app.candidateId} · ${actionModal.app.id}`
            : ""
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={submitStageUpdate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Internal Remarks / Decision Note
            </label>
            <textarea
              rows={3}
              required={actionModal?.nextStage === "Rejected"}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder={
                actionModal?.nextStage === "Rejected"
                  ? "Provide brief reason for rejection..."
                  : "Add evaluation notes or feedback..."
              }
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActionModal(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                actionModal?.nextStage === "Rejected"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "bg-[#3478C8] hover:bg-[#142B4A]"
              }`}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Confirm Update
            </button>
          </div>
        </form>
      </Modal>

      {/* Application History Timeline Modal */}
      <Modal
        isOpen={Boolean(historyApp)}
        onClose={() => setHistoryApp(null)}
        title="Recruitment History"
        subtitle={
          historyApp
            ? `${candidateOf(historyApp.candidateId)?.name || ""} · ${oppOf(historyApp.opportunityId)?.title || ""}`
            : ""
        }
        maxWidth="max-w-lg"
      >
        {historyApp && (
          <div className="space-y-3">
            {historyApp.history.map((h, idx) => (
              <div
                key={`${h.date}-${h.stage}-${idx}`}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-[#F3F6FB] p-3 text-xs"
              >
                <div className="space-y-1">
                  <StatusPill status={h.stage} />
                  <p className="text-[#142B4A] font-medium pt-0.5">{h.note}</p>
                  <p className="text-[11px] text-slate-400">By {h.actor}</p>
                </div>
                <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                  {h.date}
                </span>
              </div>
            ))}
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  const app = historyApp;
                  setHistoryApp(null);
                  if (onRequestScheduleInterview) {
                    onRequestScheduleInterview(
                      app.candidateId,
                      app.opportunityId,
                      app.id,
                    );
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3478C8]"
              >
                <Calendar className="h-3.5 w-3.5" />
                Schedule Interview
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
