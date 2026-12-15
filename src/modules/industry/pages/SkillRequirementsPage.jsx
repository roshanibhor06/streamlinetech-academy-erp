import React, { useState } from "react";
import { Plus, Trash2, TrendingUp, Edit3 } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import IndustryHeader from "../components/IndustryHeader";
import StatusPill from "../components/StatusPill";
import { HorizontalBarList } from "../components/Charts";
import ConfirmDialog from "../components/ConfirmDialog";
import Modal from "../../../components/common/Modal";

const EMPTY_SKILL = {
  id: null,
  skill: "",
  category: "Backend Engineering",
  demandTrend: "High Growth (+35%)",
  priority: "High",
  targetRole: "",
  suggestedTraining: "",
};

export default function SkillRequirementsPage({ embedded = false }) {
  const { skillRequirements, saveSkillRequirement, deleteSkillRequirement } =
    useIndustry();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_SKILL);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const openCreate = () => {
    setForm(EMPTY_SKILL);
    setModalOpen(true);
  };

  const openEdit = (req) => {
    setForm(req);
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.skill.trim() || !form.suggestedTraining.trim()) return;
    await saveSkillRequirement({
      ...form,
      skill: form.skill.trim(),
      targetRole: form.targetRole.trim() || "Graduating Cohort",
      suggestedTraining: form.suggestedTraining.trim(),
    });
    setModalOpen(false);
  };

  const trendBars = [
    { label: "Python & FastAPI Services", value: 92, displayValue: "92% Demand", color: "#142B4A" },
    { label: "React & TypeScript UI", value: 88, displayValue: "88% Demand", color: "#3478C8" },
    { label: "Docker, Cloud & CI/CD", value: 81, displayValue: "81% Demand", color: "#3478C8" },
    { label: "SQL & Power BI Modeling", value: 76, displayValue: "76% Demand", color: "#8EC5F5" },
  ];

  return (
    <div className="space-y-6">
      {!embedded && (
        <IndustryHeader
          title="Industry Skill Requirements"
          subtitle="Define required company skills, track market trends, and recommend curriculum updates to the academy."
          actions={
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              <Plus className="h-4 w-4" />
              Share Skill Requirement
            </button>
          }
        />
      )}

      {/* Industry Skill Trends Chart */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#3478C8]" />
            <h3 className="text-sm font-bold text-[#142B4A]">
              Top Hiring Skill Trends Across Partner Drives
            </h3>
          </div>
          {embedded && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              <Plus className="h-3.5 w-3.5" />
              Share Skill Requirement
            </button>
          )}
        </div>
        <HorizontalBarList items={trendBars} />
      </div>

      {/* Shared Requirements List */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {skillRequirements.map((req) => (
          <div
            key={req.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-3"
          >
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#3478C8]">
                    {req.category} · {req.demandTrend}
                  </span>
                  <h4 className="text-base font-bold text-[#142B4A] mt-0.5">
                    {req.skill}
                  </h4>
                </div>
                <StatusPill status={req.academyStatus} />
              </div>

              <p className="text-xs text-slate-500">
                <strong>Target Role:</strong> {req.targetRole} ·{" "}
                <strong>Priority:</strong> {req.priority}
              </p>

              <div className="rounded-xl bg-[#F3F6FB] p-3 text-xs text-slate-600">
                <strong className="text-[#142B4A] block mb-0.5">
                  Suggested Academy Training:
                </strong>
                {req.suggestedTraining}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
              <span className="text-slate-400">Shared on {req.sharedOn}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEdit(req)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5 inline mr-1" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(req)}
                  className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                  aria-label="Remove requirement"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? "Edit Skill Requirement" : "Share Skill Requirement with Academy"}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Required Skill / Stack *
            </label>
            <input
              type="text"
              required
              value={form.skill}
              onChange={(e) => setForm({ ...form, skill: e.target.value })}
              placeholder="e.g., Next.js App Router & REST Caching"
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option>Backend Engineering</option>
                <option>Frontend Engineering</option>
                <option>Cloud &amp; DevOps</option>
                <option>Data &amp; BI</option>
                <option>UI/UX Design</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Priority
              </label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Target Role
              </label>
              <input
                type="text"
                value={form.targetRole}
                onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
                placeholder="Full Stack Interns"
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Trend Estimate
              </label>
              <input
                type="text"
                value={form.demandTrend}
                onChange={(e) => setForm({ ...form, demandTrend: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Suggested Training / Curriculum Update *
            </label>
            <textarea
              rows={3}
              required
              value={form.suggestedTraining}
              onChange={(e) =>
                setForm({ ...form, suggestedTraining: e.target.value })
              }
              placeholder="Describe practical labs or mini-projects the academy should cover..."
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
              {form.id ? "Save Changes" : "Submit to Academy"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteSkillRequirement(confirmDelete.id)}
        title="Remove Skill Requirement"
        message={`Remove "${confirmDelete?.skill}" from your shared requirements?`}
        confirmLabel="Remove"
      />
    </div>
  );
}
