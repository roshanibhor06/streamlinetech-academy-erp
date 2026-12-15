import React, { useState } from "react";
import { CalendarPlus, MessageSquare, Star, Video, MapPin } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import IndustryHeader from "../components/IndustryHeader";
import StatusPill from "../components/StatusPill";
import Modal from "../../../components/common/Modal";

export default function InterviewManagementPage({
  prefill,
  onClearPrefill,
  embedded = false,
}) {
  const {
    interviews,
    candidates,
    opportunities,
    applications,
    scheduleInterview,
    updateInterview,
    setViewingCandidateId,
  } = useIndustry();

  const [statusFilter, setStatusFilter] = useState("All");
  const [showSchedule, setShowSchedule] = useState(() => Boolean(prefill));
  const [feedbackModal, setFeedbackModal] = useState(null);

  const [form, setForm] = useState(() => ({
    candidateId: prefill?.candidateId || candidates[0]?.id || "",
    opportunityId:
      prefill?.opportunityId ||
      opportunities.find((o) => o.status === "Active")?.id ||
      opportunities[0]?.id ||
      "",
    applicationId: prefill?.applicationId || "",
    date: "2026-12-20",
    time: "11:00 AM",
    mode: "Video Call (Google Meet)",
    interviewer: "Kunal Deshpande (Staff Engineer)",
    round: "Technical Round 1",
    meetingLink: "https://meet.google.com/sb-tnv-meet",
  }));

  const [fbForm, setFbForm] = useState({
    status: "Completed",
    rating: "4.5",
    feedback: "",
    outcomeStage: "Selected",
  });

  const candidateOf = (id) => candidates.find((c) => c.id === id);
  const oppOf = (id) => opportunities.find((o) => o.id === id);

  const filtered = interviews.filter(
    (i) => statusFilter === "All" || i.status === statusFilter,
  );

  const openScheduleNew = () => {
    const defaultCand = candidates[0]?.id || "";
    const defaultOpp =
      opportunities.find((o) => o.status === "Active")?.id ||
      opportunities[0]?.id ||
      "";
    const linked = applications.find((a) => a.candidateId === defaultCand);
    setForm((prev) => ({
      ...prev,
      candidateId: defaultCand,
      opportunityId: linked?.opportunityId || defaultOpp,
      applicationId: linked?.id || "",
    }));
    setShowSchedule(true);
  };

  const handleScheduleSubmit = async (e) => {
    e.preventDefault();
    if (!form.candidateId || !form.opportunityId || !form.interviewer.trim()) return;
    await scheduleInterview(form);
    setShowSchedule(false);
    if (onClearPrefill) onClearPrefill();
  };

  const openFeedback = (intv) => {
    setFbForm({
      status: intv.status === "Scheduled" ? "Completed" : intv.status,
      rating: String(intv.rating || "4.5"),
      feedback: intv.feedback || "",
      outcomeStage: "Selected",
    });
    setFeedbackModal(intv);
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (!feedbackModal) return;
    await updateInterview(
      feedbackModal.id,
      {
        status: fbForm.status,
        rating: fbForm.status === "Completed" ? Number(fbForm.rating) : null,
        feedback: fbForm.feedback.trim(),
      },
      fbForm.status === "Completed" && fbForm.outcomeStage !== "Keep Current"
        ? fbForm.outcomeStage
        : undefined,
    );
    setFeedbackModal(null);
  };

  return (
    <div className="space-y-5">
      {!embedded && (
        <IndustryHeader
          title="Interview Management"
          subtitle="Schedule technical & HR interviews, assign interviewers, and record structured feedback."
          actions={
            <button
              type="button"
              onClick={openScheduleNew}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              <CalendarPlus className="h-4 w-4" />
              Schedule Interview
            </button>
          }
        />
      )}

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {["All", "Scheduled", "Completed", "Rescheduled", "Cancelled"].map((st) => {
            const cnt =
              st === "All"
                ? interviews.length
                : interviews.filter((i) => i.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  statusFilter === st
                    ? "bg-[#142B4A] text-white"
                    : "bg-[#F3F6FB] text-slate-600 hover:bg-[#8EC5F5]/25"
                }`}
              >
                {st} ({cnt})
              </button>
            );
          })}
        </div>

        {embedded && (
          <button
            type="button"
            onClick={openScheduleNew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#142B4A]"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Schedule Interview
          </button>
        )}
      </div>

      {/* Interviews List */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filtered.map((intv) => {
          const cand = candidateOf(intv.candidateId);
          const opp = oppOf(intv.opportunityId);
          const isVideo = intv.mode.toLowerCase().includes("video");

          return (
            <div
              key={intv.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => cand && setViewingCandidateId(cand.id)}
                    className="flex items-center gap-3 text-left hover:opacity-80"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#142B4A] text-xs font-bold text-white">
                      {cand?.initials || "ST"}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#142B4A]">
                        {cand?.name || intv.candidateId}
                      </h3>
                      <p className="text-xs text-[#3478C8] font-semibold">
                        {opp?.title || intv.opportunityId} · {intv.round}
                      </p>
                    </div>
                  </button>
                  <StatusPill status={intv.status} />
                </div>

                <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#F3F6FB] p-3 text-xs">
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 font-semibold block">
                      Date &amp; Time
                    </span>
                    <span className="font-bold text-[#142B4A]">
                      {intv.date} · {intv.time}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 font-semibold block">
                      Interviewer
                    </span>
                    <span className="font-semibold text-[#142B4A]">
                      {intv.interviewer}
                    </span>
                  </div>
                  <div className="col-span-2 flex items-center gap-1.5 text-slate-600">
                    {isVideo ? (
                      <Video className="h-3.5 w-3.5 text-[#3478C8]" />
                    ) : (
                      <MapPin className="h-3.5 w-3.5 text-[#3478C8]" />
                    )}
                    <span>{intv.mode}</span>
                    {intv.meetingLink && (
                      <span className="text-slate-400 truncate">
                        ({intv.meetingLink})
                      </span>
                    )}
                  </div>
                </div>

                {intv.feedback && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-[#142B4A]">
                        Interview Feedback
                      </span>
                      {intv.rating && (
                        <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {intv.rating}/5
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600">{intv.feedback}</p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <span className="text-[11px] font-semibold text-slate-400">
                  {intv.id}
                </span>
                <div className="flex items-center gap-2">
                  {intv.status === "Scheduled" && (
                    <button
                      type="button"
                      onClick={() =>
                        updateInterview(intv.id, { status: "Rescheduled" })
                      }
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Mark Rescheduled
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openFeedback(intv)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#3478C8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#142B4A]"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    {intv.feedback ? "Update Feedback" : "Record Feedback & Status"}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Schedule Interview Modal */}
      <Modal
        isOpen={showSchedule}
        onClose={() => {
          setShowSchedule(false);
          if (onClearPrefill) onClearPrefill();
        }}
        title="Schedule Candidate Interview"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleScheduleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Candidate
            </label>
            <select
              value={form.candidateId}
              onChange={(e) => {
                const cid = e.target.value;
                const linked = applications.find((a) => a.candidateId === cid);
                setForm((prev) => ({
                  ...prev,
                  candidateId: cid,
                  applicationId: linked?.id || "",
                  opportunityId: linked?.opportunityId || prev.opportunityId,
                }));
              }}
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.course})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Job / Internship Opening
            </label>
            <select
              value={form.opportunityId}
              onChange={(e) => setForm({ ...form, opportunityId: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
            >
              {opportunities.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title} ({o.kind} · {o.location})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Interview Date
              </label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Time Slot
              </label>
              <input
                type="text"
                required
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                placeholder="11:00 AM"
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Interview Mode
              </label>
              <select
                value={form.mode}
                onChange={(e) => setForm({ ...form, mode: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option>Video Call (Google Meet)</option>
                <option>Technical Panel (Video)</option>
                <option>On-site (Pune Hinjewadi)</option>
                <option>On-site (Bangalore Campus)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Round Name
              </label>
              <input
                type="text"
                required
                value={form.round}
                onChange={(e) => setForm({ ...form, round: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Assigned Interviewer
            </label>
            <input
              type="text"
              required
              value={form.interviewer}
              onChange={(e) => setForm({ ...form, interviewer: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Meeting Link or Venue
            </label>
            <input
              type="text"
              value={form.meetingLink}
              onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSchedule(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              Confirm Schedule
            </button>
          </div>
        </form>
      </Modal>

      {/* Feedback & Outcome Modal */}
      <Modal
        isOpen={Boolean(feedbackModal)}
        onClose={() => setFeedbackModal(null)}
        title="Interview Feedback & Candidate Progress"
        subtitle={
          feedbackModal
            ? `${candidateOf(feedbackModal.candidateId)?.name || ""} · ${feedbackModal.round}`
            : ""
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleFeedbackSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Interview Status
              </label>
              <select
                value={fbForm.status}
                onChange={(e) => setFbForm({ ...fbForm, status: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="Completed">Completed</option>
                <option value="Rescheduled">Rescheduled</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Rating (out of 5)
              </label>
              <select
                value={fbForm.rating}
                onChange={(e) => setFbForm({ ...fbForm, rating: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="5.0">5.0 — Exceptional</option>
                <option value="4.5">4.5 — Strong Hire</option>
                <option value="4.0">4.0 — Good</option>
                <option value="3.5">3.5 — Borderline</option>
                <option value="2.5">2.5 — Not Ready</option>
              </select>
            </div>
          </div>

          {fbForm.status === "Completed" && (
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Update Recruitment Stage
              </label>
              <select
                value={fbForm.outcomeStage}
                onChange={(e) =>
                  setFbForm({ ...fbForm, outcomeStage: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="Selected">Move to Selected</option>
                <option value="Shortlisted">Keep in Shortlisted (Next Round)</option>
                <option value="Rejected">Move to Rejected</option>
                <option value="Keep Current">Do Not Change Pipeline Stage</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Interviewer Feedback
            </label>
            <textarea
              rows={3}
              required
              value={fbForm.feedback}
              onChange={(e) => setFbForm({ ...fbForm, feedback: e.target.value })}
              placeholder="Summarize technical strengths, communication, and recommendation..."
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFeedbackModal(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              Save Evaluation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
