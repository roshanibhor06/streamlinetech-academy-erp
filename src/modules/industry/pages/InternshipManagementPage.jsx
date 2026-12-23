import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Users,
  Calendar,
  MapPin,
  Briefcase,
  CheckCircle2,
  PauseCircle,
} from "lucide-react";
import Modal from "../../../components/common/Modal";
import { useIndustry } from "../context/IndustryContext";
import StatusPill from "../components/StatusPill";
import ConfirmDialog from "../components/ConfirmDialog";

const EMPTY_FORM = {
  kind: "Internship",
  title: "",
  skillsText: "",
  openings: 2,
  eligibility: "",
  deadline: "",
  location: "Pune",
  workMode: "Hybrid",
  compensation: "",
  status: "Active",
  description: "",
};

export default function InternshipManagementPage({ onViewApplications }) {
  const {
    opportunities,
    applications,
    saveOpportunity,
    changeOpportunityStatus,
    deleteOpportunity,
  } = useIndustry();

  const [statusTab, setStatusTab] = useState("All");
  const [kindFilter, setKindFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOpp, setEditingOpp] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const applicantCountMap = useMemo(() => {
    const counts = {};
    for (const app of applications) {
      counts[app.opportunityId] = (counts[app.opportunityId] || 0) + 1;
    }
    return counts;
  }, [applications]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return opportunities.filter((o) => {
      if (statusTab !== "All" && o.status !== statusTab) return false;
      if (kindFilter !== "All" && o.kind !== kindFilter) return false;
      if (!q) return true;
      const skills = (o.technicalSkills || o.requiredSkills || []).join(" ").toLowerCase();
      return (
        o.title.toLowerCase().includes(q) ||
        (o.location || "").toLowerCase().includes(q) ||
        skills.includes(q)
      );
    });
  }, [opportunities, statusTab, kindFilter, search]);

  const openCreate = (kind = "Internship") => {
    setEditingOpp(null);
    setForm({ ...EMPTY_FORM, kind });
    setModalOpen(true);
  };

  const openEdit = (opp) => {
    setEditingOpp(opp);
    setForm({
      kind: opp.kind || "Internship",
      title: opp.title || "",
      skillsText: (opp.technicalSkills || opp.requiredSkills || []).join(", "),
      openings: opp.openings || 1,
      eligibility: opp.qualifications || opp.eligibility || "",
      deadline: opp.deadline || "",
      location: opp.location || "",
      workMode: opp.workMode || "Hybrid",
      compensation: opp.compensation || "",
      status: opp.status || "Active",
      description: opp.description || "",
    });
    setModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const skills = form.skillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    saveOpportunity({
      ...(editingOpp || {}),
      id: editingOpp?.id,
      kind: form.kind,
      title: form.title.trim(),
      technicalSkills: skills,
      requiredSkills: skills,
      openings: Number(form.openings) || 1,
      qualifications: form.eligibility.trim(),
      eligibility: form.eligibility.trim(),
      deadline: form.deadline,
      location: form.location.trim() || "Pune",
      workMode: form.workMode,
      isPaid: true,
      compensation: form.compensation.trim() || "As per industry standards",
      status: form.status,
      description: form.description.trim(),
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-4 font-['Inter',sans-serif]">
      {/* Simple Top Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-xs">
        <div>
          <h2 className="text-base font-semibold text-[#142B4A]">
            Internships & Job Openings
          </h2>
          <p className="text-xs text-slate-500">
            Post roles, manage deadlines, and review received student applications.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreate("Internship")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2a65ac] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Post Internship
          </button>
          <button
            type="button"
            onClick={() => openCreate("Job")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e3d66] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Post Job
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
        <div className="flex items-center gap-1 rounded-xl bg-[#F3F6FB] p-1">
          {["All", "Active", "Draft", "Closed"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusTab(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                statusTab === st
                  ? "bg-[#142B4A] text-white"
                  : "text-slate-600 hover:text-[#142B4A]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value)}
          aria-label="Filter by Opportunity Type"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#142B4A]"
        >
          <option value="All">All Types</option>
          <option value="Internship">Internships</option>
          <option value="Job">Jobs</option>
        </select>

        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search role, skill, or location..."
            className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB]/60 py-2 pl-9 pr-3 text-xs text-[#142B4A] focus:border-[#3478C8] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Empty State or Opportunities List */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3F6FB] text-[#3478C8]">
            <Briefcase className="h-6 w-6" />
          </div>
          <h4 className="mt-3 text-sm font-semibold text-[#142B4A]">
            No opportunities found
          </h4>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Post a new internship or job opening to start receiving applications from Streamline Tech students.
          </p>
          <button
            type="button"
            onClick={() => openCreate("Internship")}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2a65ac] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Post First Opportunity
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((opp) => {
            const count = applicantCountMap[opp.id] || 0;
            const skills = opp.technicalSkills || opp.requiredSkills || [];
            return (
              <div
                key={opp.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#3478C8]/10 px-2 py-0.5 text-[10px] font-semibold text-[#3478C8]">
                          {opp.kind}
                        </span>
                        <StatusPill status={opp.status} />
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-[#142B4A]">
                        {opp.title}
                      </h3>
                    </div>

                    <span className="rounded-xl bg-[#F3F6FB] px-2.5 py-1 text-[11px] font-semibold text-[#142B4A]">
                      {opp.openings || 1}{" "}
                      {(opp.openings || 1) === 1 ? "Opening" : "Openings"}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {opp.location} ({opp.workMode})
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      Deadline: {opp.deadline || "Open"}
                    </span>
                    {opp.compensation && (
                      <>
                        <span>·</span>
                        <span className="font-medium text-[#142B4A]">
                          {opp.compensation}
                        </span>
                      </>
                    )}
                  </div>

                  {(opp.qualifications || opp.eligibility) && (
                    <p className="mt-2 text-xs text-slate-600">
                      <span className="font-semibold text-[#142B4A]">
                        Eligibility:{" "}
                      </span>
                      {opp.qualifications || opp.eligibility}
                    </p>
                  )}

                  {skills.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {skills.slice(0, 5).map((sk) => (
                        <span
                          key={sk}
                          className="rounded-lg bg-[#F3F6FB] px-2 py-0.5 text-[11px] font-medium text-[#142B4A]"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => onViewApplications?.(opp.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F6FB] px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-[#8EC5F5]/25 cursor-pointer"
                  >
                    <Users className="h-3.5 w-3.5 text-[#3478C8]" />
                    {count} {count === 1 ? "Application" : "Applications"}
                  </button>

                  <div className="flex items-center gap-1.5">
                    {opp.status !== "Active" ? (
                      <button
                        type="button"
                        onClick={() => changeOpportunityStatus(opp.id, "Active")}
                        title="Publish opening"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Publish
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => changeOpportunityStatus(opp.id, "Closed")}
                        title="Close opening"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        Close
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(opp)}
                      title="Edit opening"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-[#3478C8] hover:text-[#3478C8] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(opp)}
                      title="Delete opening"
                      className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Essential-Fields Opportunity Form Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingOpp
            ? `Edit ${form.kind}`
            : `Post ${form.kind} Opportunity`
        }
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Type
              </label>
              <select
                value={form.kind}
                onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                <option value="Internship">Internship</option>
                <option value="Job">Job</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Role / Title
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g., Frontend React Intern"
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#142B4A]">
              Required Skills (comma separated)
            </label>
            <input
              type="text"
              required
              value={form.skillsText}
              onChange={(e) =>
                setForm((f) => ({ ...f, skillsText: e.target.value }))
              }
              placeholder="e.g., React, JavaScript, REST APIs"
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Number of Openings
              </label>
              <input
                type="number"
                min="1"
                required
                value={form.openings}
                onChange={(e) =>
                  setForm((f) => ({ ...f, openings: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Application Deadline
              </label>
              <input
                type="date"
                required
                value={form.deadline}
                onChange={(e) =>
                  setForm((f) => ({ ...f, deadline: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#142B4A]">
              Eligibility Criteria
            </label>
            <input
              type="text"
              required
              value={form.eligibility}
              onChange={(e) =>
                setForm((f) => ({ ...f, eligibility: e.target.value }))
              }
              placeholder="e.g., Final year or recent graduate with 70%+ score"
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Location
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) =>
                  setForm((f) => ({ ...f, location: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Work Mode
              </label>
              <select
                value={form.workMode}
                onChange={(e) =>
                  setForm((f) => ({ ...f, workMode: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              >
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
                <option value="Remote">Remote</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Stipend / Salary
              </label>
              <input
                type="text"
                value={form.compensation}
                onChange={(e) =>
                  setForm((f) => ({ ...f, compensation: e.target.value }))
                }
                placeholder="e.g., ₹15,000/mo"
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#3478C8] px-4 py-2 font-semibold text-white hover:bg-[#2a65ac] cursor-pointer"
            >
              {editingOpp ? "Save Changes" : `Publish ${form.kind}`}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteOpportunity(deleteTarget.id);
          setDeleteTarget(null);
        }}
        title="Delete Opportunity?"
        message={`Remove "${deleteTarget?.title || ""}" from active listings?`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}
