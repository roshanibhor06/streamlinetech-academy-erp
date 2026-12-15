import React, { useState } from "react";
import { Award, CheckCircle2, FilePlus2, XCircle } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import IndustryHeader from "../components/IndustryHeader";
import StatusPill from "../components/StatusPill";
import Modal from "../../../components/common/Modal";

export default function SelectionOffersPage({ embedded = false }) {
  const {
    applications,
    candidates,
    opportunities,
    offers,
    releaseOffer,
    updateOfferStatus,
    setViewingCandidateId,
  } = useIndustry();

  const [offerModal, setOfferModal] = useState(null);
  const [form, setForm] = useState({
    roleTitle: "",
    offerType: "Full-Time",
    compensation: "",
    joiningDate: "2027-01-05",
    location: "Pune Main (Hybrid)",
    notes: "",
  });

  const candidateOf = (id) => candidates.find((c) => c.id === id);
  const oppOf = (id) => opportunities.find((o) => o.id === id);

  // Selected candidates who don't yet have an offer released
  const selectedQueue = applications.filter(
    (a) =>
      a.stage === "Selected" &&
      !offers.some((o) => o.applicationId === a.id),
  );

  const openGenerateOffer = (app) => {
    const opp = oppOf(app.opportunityId);
    setForm({
      roleTitle: opp?.title || "Trainee Engineer",
      offerType: opp?.kind === "Internship" ? "Internship" : "Full-Time",
      compensation: opp?.compensation || "5.8 LPA",
      joiningDate: "2027-01-05",
      location: `${opp?.location || "Pune Main"} (${opp?.workMode || "Hybrid"})`,
      notes: "Standard offer package with 15-day onboarding orientation.",
    });
    setOfferModal(app);
  };

  const handleReleaseSubmit = async (e) => {
    e.preventDefault();
    if (!offerModal) return;
    await releaseOffer({
      applicationId: offerModal.id,
      candidateId: offerModal.candidateId,
      opportunityId: offerModal.opportunityId,
      ...form,
    });
    setOfferModal(null);
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <IndustryHeader
          title="Selection & Offers"
          subtitle="Generate official offers for selected candidates, define compensation & joining dates, and track acceptance."
        />
      )}

      {/* Selected Candidates Awaiting Offer */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#142B4A] flex items-center gap-2">
              <Award className="h-4 w-4 text-[#3478C8]" />
              Selected Candidates Ready for Offer ({selectedQueue.length})
            </h3>
            <p className="text-xs text-slate-500">
              Candidates who cleared interviews and are queued for offer generation
            </p>
          </div>
        </div>

        {selectedQueue.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-[#F3F6FB]/60 p-6 text-center text-xs text-slate-500">
            All currently selected candidates already have offers released.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {selectedQueue.map((app) => {
              const cand = candidateOf(app.candidateId);
              const opp = oppOf(app.opportunityId);
              return (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F3F6FB] p-4"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => cand && setViewingCandidateId(cand.id)}
                      className="text-sm font-bold text-[#142B4A] hover:text-[#3478C8]"
                    >
                      {cand?.name || app.candidateId}
                    </button>
                    <p className="text-xs text-slate-600">
                      {opp?.title} · {opp?.compensation}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {app.remarks}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openGenerateOffer(app)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    Generate Offer
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Offers Released & Acceptance Tracking */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-[#142B4A]">
          Released Offers &amp; Acceptance Tracking ({offers.length})
        </h3>

        <div className="overflow-x-auto rounded-xl border border-slate-200/80">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB] text-[11px] font-semibold uppercase text-[#142B4A]">
                <th className="px-4 py-3">Offer ID</th>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Role &amp; Type</th>
                <th className="px-4 py-3">Salary / Stipend</th>
                <th className="px-4 py-3">Joining Date</th>
                <th className="px-4 py-3">Offer Status</th>
                <th className="px-4 py-3 text-right">Tracking Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {offers.map((ofr) => {
                const cand = candidateOf(ofr.candidateId);
                return (
                  <tr key={ofr.id} className="hover:bg-[#8EC5F5]/10">
                    <td className="px-4 py-3 text-xs font-bold text-[#142B4A]">
                      {ofr.id}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <button
                        type="button"
                        onClick={() => cand && setViewingCandidateId(cand.id)}
                        className="font-bold text-[#142B4A] hover:text-[#3478C8]"
                      >
                        {cand?.name || ofr.candidateId}
                      </button>
                      <p className="text-[11px] text-slate-400">
                        {ofr.location}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-[#142B4A]">{ofr.roleTitle}</p>
                      <p className="text-[11px] text-slate-500">{ofr.offerType}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-[#3478C8]">
                      {ofr.compensation}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {ofr.joiningDate}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={ofr.status} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      {ofr.status === "Released" && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateOfferStatus(ofr.id, "Accepted")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Mark Accepted
                          </button>
                          <button
                            type="button"
                            onClick={() => updateOfferStatus(ofr.id, "Declined")}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Declined
                          </button>
                        </>
                      )}
                      {ofr.status !== "Released" && (
                        <span className="text-[11px] text-slate-400">
                          Updated {ofr.releasedOn}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generate Offer Modal */}
      <Modal
        isOpen={Boolean(offerModal)}
        onClose={() => setOfferModal(null)}
        title="Generate & Release Offer"
        subtitle={
          offerModal
            ? `${candidateOf(offerModal.candidateId)?.name || ""} · ${offerModal.id}`
            : ""
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleReleaseSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Role Title
            </label>
            <input
              type="text"
              required
              value={form.roleTitle}
              onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Offer Type
              </label>
              <select
                value={form.offerType}
                onChange={(e) => setForm({ ...form, offerType: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="Full-Time">Full-Time</option>
                <option value="Internship">Internship</option>
                <option value="Apprenticeship">Apprenticeship</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Salary / Stipend
              </label>
              <input
                type="text"
                required
                value={form.compensation}
                onChange={(e) =>
                  setForm({ ...form, compensation: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Joining Date
              </label>
              <input
                type="date"
                required
                value={form.joiningDate}
                onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Work Location
              </label>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Offer Notes
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOfferModal(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              Release Offer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
