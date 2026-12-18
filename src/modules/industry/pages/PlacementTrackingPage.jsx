import React, { useState } from "react";
import { Download, Plus, Users, Edit3 } from "lucide-react";
import { useIndustry } from "../context/IndustryContext";
import IndustryHeader from "../components/IndustryHeader";
import StatusPill from "../components/StatusPill";
import Modal from "../../../components/common/Modal";

export default function PlacementTrackingPage({
  placementDrives = [],
  onAddPlacementDrive,
  embedded = false,
}) {
  const {
    placements,
    candidates,
    updatePlacement,
    setViewingCandidateId,
    notify,
  } = useIndustry();

  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({
    joiningStatus: "Joined",
    internshipProgress: 0,
    remarks: "",
  });

  const [showDriveModal, setShowDriveModal] = useState(false);
  const [driveForm, setDriveForm] = useState({
    roleTitle: "",
    branch: "Pune Main",
    driveDate: "2026-12-22",
    ctcPackage: "6.0 LPA",
  });

  const candidateOf = (id) => candidates.find((c) => c.id === id);

  const openEdit = (p) => {
    setEditForm({
      joiningStatus: p.joiningStatus,
      internshipProgress: p.internshipProgress,
      remarks: p.remarks,
    });
    setEditing(p);
  };

  const handleSavePlacement = (e) => {
    e.preventDefault();
    if (!editing) return;
    updatePlacement(editing.id, {
      joiningStatus: editForm.joiningStatus,
      internshipProgress: Number(editForm.internshipProgress),
      remarks: editForm.remarks.trim(),
    });
    setEditing(null);
  };

  const exportPlacementReport = () => {
    const header = [
      "Placement ID",
      "Candidate",
      "Role",
      "Company",
      "Academy Branch",
      "Package",
      "Joining Date",
      "Joining Status",
      "Progress %",
    ];
    const rows = placements.map((p) => [
      p.id,
      candidateOf(p.candidateId)?.name || p.candidateId,
      p.roleTitle,
      p.company,
      p.branch,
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
    a.download = "industry-placement-report.csv";
    a.click();
    URL.revokeObjectURL(url);
    notify("Placement report exported as CSV.");
  };

  const handleDriveSubmit = (e) => {
    e.preventDefault();
    if (!driveForm.roleTitle.trim() || !onAddPlacementDrive) return;
    onAddPlacementDrive({
      roleTitle: driveForm.roleTitle.trim(),
      branch: driveForm.branch,
      driveDate: driveForm.driveDate,
      ctcPackage: driveForm.ctcPackage,
    });
    setDriveForm({
      roleTitle: "",
      branch: "Pune Main",
      driveDate: "2026-12-22",
      ctcPackage: "6.0 LPA",
    });
    setShowDriveModal(false);
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <IndustryHeader
          title="Placement Tracking"
          subtitle="Monitor placed students, joining confirmations, internship onboarding progress, and campus drives."
          actions={
            <button
              type="button"
              onClick={exportPlacementReport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-[#3478C8]" />
              Export Placement Report
            </button>
          }
        />
      )}

      {/* Placed Students Tracker */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#142B4A]">
            Placed &amp; Onboarding Students ({placements.length})
          </h3>
          {embedded && (
            <button
              type="button"
              onClick={exportPlacementReport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-[#3478C8]" />
              Export CSV
            </button>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200/80">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB] text-[11px] font-semibold uppercase text-[#142B4A]">
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Company &amp; Role</th>
                <th className="px-4 py-3">Joining Date</th>
                <th className="px-4 py-3">Joining Status</th>
                <th className="px-4 py-3">Internship / Onboarding Progress</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {placements.map((p) => {
                const cand = candidateOf(p.candidateId);
                return (
                  <tr key={p.id} className="hover:bg-[#8EC5F5]/10">
                    <td className="px-4 py-3 text-xs">
                      <button
                        type="button"
                        onClick={() => cand && setViewingCandidateId(cand.id)}
                        className="font-bold text-[#142B4A] hover:text-[#3478C8]"
                      >
                        {cand?.name || p.candidateId}
                      </button>
                      <p className="text-[11px] text-slate-400">
                        {p.branch} · Mentor: {p.mentorName}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-[#142B4A]">{p.roleTitle}</p>
                      <p className="text-[11px] text-slate-500">
                        {p.company} · {p.packageLabel}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p.joiningDate}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={p.joiningStatus} />
                    </td>
                    <td className="px-4 py-3 text-xs min-w-44">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-[#142B4A]">
                          {p.internshipProgress}%
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Check-in {p.lastCheckIn}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#F3F6FB]">
                        <div
                          className="h-full rounded-full bg-[#3478C8]"
                          style={{ width: `${p.internshipProgress}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5 inline mr-1 text-[#3478C8]" />
                        Update
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Campus Placement & Apprentice Drives (Integrated from ERP) */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#142B4A] flex items-center gap-2">
              <Users className="h-4 w-4 text-[#3478C8]" />
              Campus Placement &amp; Apprentice Drives
            </h3>
            <p className="text-xs text-slate-500">
              Scheduled hiring drives across Streamline Tech Academy branches
            </p>
          </div>
          {onAddPlacementDrive && (
            <button
              type="button"
              onClick={() => setShowDriveModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              <Plus className="h-3.5 w-3.5" />
              Schedule Hiring Drive
            </button>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200/80">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB] text-[11px] font-semibold uppercase text-[#142B4A]">
                <th className="px-4 py-3">Drive ID</th>
                <th className="px-4 py-3">Role Title</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Drive Date</th>
                <th className="px-4 py-3">Shortlisted / Selected</th>
                <th className="px-4 py-3">CTC / Stipend</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {placementDrives.map((drv) => (
                <tr key={drv.id}>
                  <td className="px-4 py-3 text-xs font-bold text-[#142B4A]">
                    {drv.id}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#142B4A]">
                    {drv.roleTitle}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{drv.branch}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {drv.driveDate}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#142B4A]">
                    {drv.shortlisted} Shortlisted · {drv.selected} Selected
                  </td>
                  <td className="px-4 py-3 text-xs font-bold text-[#3478C8]">
                    {drv.ctcPackage}
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill status={drv.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Update Placement Modal */}
      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Update Placement & Onboarding"
        subtitle={editing ? `${candidateOf(editing.candidateId)?.name || ""} · ${editing.id}` : ""}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSavePlacement} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Joining Status
            </label>
            <select
              value={editForm.joiningStatus}
              onChange={(e) =>
                setEditForm({ ...editForm, joiningStatus: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
            >
              <option value="Pending Joining">Pending Joining</option>
              <option value="Onboarding">Onboarding</option>
              <option value="Joined">Joined</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Internship / Onboarding Progress ({editForm.internshipProgress}%)
            </label>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={editForm.internshipProgress}
              onChange={(e) =>
                setEditForm({ ...editForm, internshipProgress: e.target.value })
              }
              className="w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Check-In Remarks
            </label>
            <textarea
              rows={2}
              value={editForm.remarks}
              onChange={(e) => setEditForm({ ...editForm, remarks: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              Save Progress
            </button>
          </div>
        </form>
      </Modal>

      {/* Schedule Hiring Drive Modal */}
      <Modal
        isOpen={showDriveModal}
        onClose={() => setShowDriveModal(false)}
        title="Schedule Campus Placement Drive"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleDriveSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Role Title
            </label>
            <input
              type="text"
              required
              value={driveForm.roleTitle}
              onChange={(e) =>
                setDriveForm({ ...driveForm, roleTitle: e.target.value })
              }
              placeholder="e.g., Associate Data Engineer"
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Branch
              </label>
              <select
                value={driveForm.branch}
                onChange={(e) =>
                  setDriveForm({ ...driveForm, branch: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="Pune Main">Pune Main</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Bangalore">Bangalore</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                CTC / Stipend
              </label>
              <input
                type="text"
                required
                value={driveForm.ctcPackage}
                onChange={(e) =>
                  setDriveForm({ ...driveForm, ctcPackage: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Drive Date
            </label>
            <input
              type="date"
              required
              value={driveForm.driveDate}
              onChange={(e) =>
                setDriveForm({ ...driveForm, driveDate: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs text-[#142B4A]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDriveModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              Publish Drive
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
