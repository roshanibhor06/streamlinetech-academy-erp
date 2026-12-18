import React, { useMemo, useState } from "react";
import { Plus, Edit3, Trash2, CheckCircle2, XCircle } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import IndustryHeader from "../components/IndustryHeader";
import StatusPill from "../components/StatusPill";
import ConfirmDialog from "../components/ConfirmDialog";
import Modal from "../../../components/common/Modal";

const EMPTY_FORM = {
  id: null,
  kind: "Internship",
  title: "",
  qualifications: "",
  technicalSkills: "",
  softSkills: "Communication, Teamwork",
  experience: "Fresher",
  location: "Pune Main",
  workMode: "Hybrid",
  compensationType: "Paid",
  compensation: "",
  openings: 2,
  deadline: "2027-01-15",
  status: "Active",
  description: "",
};

export default function InternshipManagementPage() {
  const {
    opportunities,
    saveOpportunity,
    changeOpportunityStatus,
    deleteOpportunity,
  } = useIndustry();

  const [statusFilter, setStatusFilter] = useState("All");
  const [kindFilter, setKindFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return opportunities.filter((o) => {
      if (statusFilter !== "All" && o.status !== statusFilter) return false;
      if (kindFilter !== "All" && o.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        o.title.toLowerCase().includes(q) ||
        o.technicalSkills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [opportunities, statusFilter, kindFilter, search]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (opp) => {
    setForm({
      ...opp,
      technicalSkills: opp.technicalSkills.join(", "),
      softSkills: opp.softSkills.join(", "),
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.technicalSkills.trim()) {
      setFormError("Role title and technical skills are required.");
      return;
    }
    await saveOpportunity({
      ...form,
      title: form.title.trim(),
      department: form.department || "Engineering",
      qualifications: form.qualifications.trim() || "Streamline Tech Track Graduate",
      technicalSkills: form.technicalSkills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      softSkills: form.softSkills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      compensation:
        form.compensationType === "Unpaid"
          ? "Unpaid · Certificate"
          : form.compensation.trim() || "Competitive",
      openings: Number(form.openings) || 1,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <IndustryHeader
        title="Job & Internship Openings"
        subtitle="Create, publish, edit, and close opportunities for Streamline Tech students."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
          >
            <Plus className="h-4 w-4" />
            Post Opening
          </button>
        }
      />

      {/* Simple Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          {["All", "Active", "Draft", "Closed"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                statusFilter === tab
                  ? "bg-[#142B4A] text-white"
                  : "bg-[#F3F6FB] text-slate-600 hover:bg-[#8EC5F5]/25"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-1.5 text-xs font-semibold text-[#142B4A]"
          >
            <option value="All">All Types</option>
            <option value="Internship">Internships</option>
            <option value="Job">Full-Time Jobs</option>
          </select>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search role or skill..."
            className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-1.5 text-xs text-[#142B4A] outline-none focus:border-[#3478C8] focus:bg-white"
          />
        </div>
      </div>

      {/* Clean Openings Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No openings match this filter.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200/80">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F3F6FB] text-[11px] font-semibold uppercase text-[#142B4A]">
                  <th className="px-4 py-3">Role &amp; Type</th>
                  <th className="px-4 py-3">Location &amp; Mode</th>
                  <th className="px-4 py-3">Skills</th>
                  <th className="px-4 py-3">Stipend / CTC</th>
                  <th className="px-4 py-3">Deadline</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((opp) => (
                  <tr key={opp.id} className="hover:bg-[#8EC5F5]/10">
                    <td className="px-4 py-3 text-xs">
                      <p className="font-bold text-[#142B4A]">{opp.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {opp.kind} · {opp.applicantsCount} applicants · {opp.openings} seats
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {opp.location} · {opp.workMode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {opp.technicalSkills.slice(0, 3).map((s) => (
                          <span
                            key={s}
                            className="rounded bg-[#8EC5F5]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#142B4A]"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-[#3478C8]">
                      {opp.compensation}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {opp.deadline}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={opp.status} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(opp)}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
                        title="Edit"
                      >
                        <Edit3 className="h-3.5 w-3.5 inline" />
                      </button>
                      {opp.status !== "Active" ? (
                        <button
                          type="button"
                          onClick={() => changeOpportunityStatus(opp.id, "Active")}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 inline mr-1" />
                          Publish
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => changeOpportunityStatus(opp.id, "Closed")}
                          className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-600"
                        >
                          <XCircle className="h-3.5 w-3.5 inline mr-1" />
                          Close
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(opp)}
                        className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                        aria-label="Delete opening"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Simple Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? `Edit ${form.title}` : "Post New Opportunity"}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {formError && (
            <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Type
              </label>
              <select
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="Internship">Internship</option>
                <option value="Job">Full-Time Job</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="Active">Publish Now (Active)</option>
                <option value="Draft">Save as Draft</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Role Title *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Full Stack Engineering Intern"
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Required Skills (comma-separated) *
            </label>
            <input
              type="text"
              value={form.technicalSkills}
              onChange={(e) =>
                setForm({ ...form, technicalSkills: e.target.value })
              }
              placeholder="Python, React, SQL"
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Location
              </label>
              <select
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="Pune Main">Pune Main</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Bangalore">Bangalore</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Work Mode
              </label>
              <select
                value={form.workMode}
                onChange={(e) => setForm({ ...form, workMode: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
                <option value="Remote">Remote</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Compensation
              </label>
              <select
                value={form.compensationType}
                onChange={(e) =>
                  setForm({ ...form, compensationType: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="Paid">Paid</option>
                <option value="Unpaid">Unpaid</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Stipend / CTC
              </label>
              <input
                type="text"
                disabled={form.compensationType === "Unpaid"}
                value={form.compensation}
                onChange={(e) =>
                  setForm({ ...form, compensation: e.target.value })
                }
                placeholder="₹18,000 / mo"
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A] disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Deadline
              </label>
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Short Description
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              {form.id ? "Save Changes" : "Save Opening"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteOpportunity(confirmDelete.id)}
        title="Delete Opening"
        message={`Remove "${confirmDelete?.title}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
