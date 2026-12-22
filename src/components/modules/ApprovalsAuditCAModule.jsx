import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  ShieldAlert,
  Mail,
  Send,
  RefreshCw,
  FileCheck2,
  Eye,
  Clock,
  Paperclip,
  UserPlus,
  Lock,
} from "lucide-react";
import { BRANCH_LIST } from "../../data/mockData";
import { formatCurrency, formatDate } from "../../utils/formatters";
import StatusBadge from "../common/StatusBadge";
import Modal from "../common/Modal";
import {
  ERP_SYNC_EVENT,
  loadErpSyncState,
  submitAuditReport,
  submitCARequest,
} from "../../utils/erpSyncStore";

export default function ApprovalsAuditCAModule({
  approvals,
  auditLogs,
  caData,
  caDetails = [],
  branches = [],
  selectedBranch,
  onApprovalAction,
  onToggleChecklist,
  onSendCAEmail,
  onUpdateCAStatus,
  onAddCADetails,
}) {
  const [activeTab, setActiveTab] = useState("approvals"); // 'approvals' | 'audit' | 'ca'
  const [showCAPreviewModal, setShowCAPreviewModal] = useState(false);
  const [showAddCAModal, setShowAddCAModal] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [selectedAuditInvoice, setSelectedAuditInvoice] = useState(null);
  const [syncState, setSyncState] = useState(() => loadErpSyncState());
  const [caForm, setCaForm] = useState({
    requestType: "Add New CA",
    name: "",
    firm_name: "",
    reg_number: "",
    email: "",
    phone: "",
    branch: "",
    notes: "",
  });
  const [auditForm, setAuditForm] = useState({
    title: "",
    period: "Dec 2026",
    branch: selectedBranch === "All Branches" ? "Pune" : selectedBranch,
    totalAmount: "",
    discrepancies: "0",
    findings: "",
  });
  const [caFormError, setCaFormError] = useState("");
  const [auditFormError, setAuditFormError] = useState("");
  const [savingCA, setSavingCA] = useState(false);

  useEffect(() => {
    const sync = () => setSyncState(loadErpSyncState());
    window.addEventListener(ERP_SYNC_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const branchChoices =
    branches.length > 0
      ? branches
      : BRANCH_LIST.map((name, i) => ({ id: i + 1, name }));

  // const approvedSyncCA = syncState.caRequests.find((r) => r.status === 'Approved');
  // const activeApprovedCA = caDetails.find((c) => String(c?.status || '').trim().toUpperCase() === 'APPROVED') || approvedSyncCA;

  const approvedSyncCA = syncState.caRequests.find(
    (r) => r.status === "Approved",
  );
  const activeApprovedCA =
    caDetails.find(
      (c) =>
        String(c?.status || "")
          .trim()
          .toUpperCase() === "APPROVED",
    ) || approvedSyncCA;
  // const activeApprovedCA = caDetails.find((c) => String(c?.status || '').trim().toUpperCase() === 'APPROVED') || approvedSyncCA;

  const latestCA = caDetails[0] || activeApprovedCA;
  const canSubmitCA = Boolean(activeApprovedCA);

  const handleAddCASubmit = async (e) => {
    e.preventDefault();
    setCaFormError("");
    if (
      !caForm.name.trim() ||
      !caForm.firm_name.trim() ||
      !caForm.reg_number.trim() ||
      !caForm.email.trim() ||
      !caForm.phone.trim()
    ) {
      setCaFormError(
        "Name, Firm Name, Registration/Membership Number, Email, and Phone are required.",
      );
      return;
    }
    setSavingCA(true);
    try {
      submitCARequest({
        requestType: caForm.requestType,
        name: caForm.name,
        firm_name: caForm.firm_name,
        reg_number: caForm.reg_number,
        email: caForm.email,
        phone: caForm.phone,
        branch: caForm.branch || "Pune",
        reason: caForm.notes,
        requestedBy: "Accountant",
      });
      if (onAddCADetails) {
        const selectedBranchObj = branchChoices.find(
          (b) => b.name === caForm.branch,
        );
        await onAddCADetails({
          ...caForm,
          branch_id: selectedBranchObj?.id || null,
        });
      }
      setSyncState(loadErpSyncState());
      setCaForm({
        requestType: "Add New CA",
        name: "",
        firm_name: "",
        reg_number: "",
        email: "",
        phone: "",
        branch: "",
        notes: "",
      });
      setShowAddCAModal(false);
    } catch (err) {
      setCaFormError(err?.message || "Failed to submit CA request.");
    } finally {
      setSavingCA(false);
    }
  };

  const handleAuditSubmit = (e) => {
    e.preventDefault();
    setAuditFormError("");
    if (!auditForm.title.trim() || !auditForm.findings.trim()) {
      setAuditFormError(
        "Report title and audit findings summary are required.",
      );
      return;
    }
    submitAuditReport({
      ...auditForm,
      submittedBy: "Accountant",
    });
    setSyncState(loadErpSyncState());
    setAuditForm({
      title: "",
      period: "Dec 2026",
      branch: selectedBranch === "All Branches" ? "Pune" : selectedBranch,
      totalAmount: "",
      discrepancies: "0",
      findings: "",
    });
    setShowAuditModal(false);
  };

  const matchesBranch = (branch) =>
    selectedBranch === "All Branches" ||
    branch === "All Branches" ||
    branch === selectedBranch;

  const filteredApprovals = approvals.filter((a) => matchesBranch(a.branch));
  const pendingApprovals = filteredApprovals.filter(
    (a) => a.status === "Pending",
  );
  const historyApprovals = filteredApprovals.filter(
    (a) => a.status !== "Pending",
  );

  const filteredAuditLogs = auditLogs.filter((l) => matchesBranch(l.branch));

  const allChecklistReady = caData.checklist.every((item) => item.ready);

  return (
    <div className="space-y-6">
      {/* Three Clean Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-2.5 shadow-sm border border-slate-200/80">
        {[
          {
            id: "approvals",
            label: `Approvals Queue (${pendingApprovals.length})`,
          },
          { id: "audit", label: "Internal Audit Logs" },
          { id: "ca", label: "Monthly CA Report Submission" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === tab.id
                ? "bg-[#3478C8] text-white shadow-sm"
                : "text-[#142B4A] hover:bg-[#8EC5F5]/25"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Sub-Tab 1: Approvals Queue */}
      {activeTab === "approvals" && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
            <h3 className="text-base font-bold text-[#142B4A] mb-1">
              Pending Approval Requests ({pendingApprovals.length})
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Review Branch Expenses, Salary Runs, and Student Refunds
            </p>

            <div className="space-y-3">
              {pendingApprovals.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[#F3F6FB] p-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-[#8EC5F5]/40 px-2.5 py-0.5 text-xs font-bold text-[#142B4A]">
                        {item.type}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        {item.id} • {item.branch} • {formatDate(item.date)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#142B4A]">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-600">
                      Requested by: <strong>{item.requestedBy}</strong> —{" "}
                      {item.details}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-base font-bold text-[#3478C8]">
                      {formatCurrency(item.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onApprovalAction(item.id, "Approved")}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => onApprovalAction(item.id, "Rejected")}
                      className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      <XCircle className="h-4 w-4" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}

              {pendingApprovals.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-500">
                  No pending approvals for the selected branch.
                </p>
              )}
            </div>
          </div>

          {/* History Log */}
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
            <h3 className="text-base font-bold text-[#142B4A] mb-3">
              Approvals Decision History
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                    <th className="px-4 py-2.5">ID</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">Request</th>
                    <th className="px-4 py-2.5">Branch</th>
                    <th className="px-4 py-2.5">Amount</th>
                    <th className="px-4 py-2.5">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historyApprovals.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3 font-semibold text-[#142B4A]">
                        {item.id}
                      </td>
                      <td className="px-4 py-3 text-xs">{item.type}</td>
                      <td className="px-4 py-3">{item.title}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {item.branch}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {formatCurrency(item.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 2: Internal Audit Logs */}
      {activeTab === "audit" && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-[#3478C8]" />
                  Audit Reports Sent to Admin
                </h3>
                <p className="text-xs text-slate-500">
                  Generate and submit financial audit reports for Admin review
                  and approval
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAuditFormError("");
                  setShowAuditModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3478C8] transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                Submit Audit Report to Admin
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                    <th className="px-4 py-2.5">Report ID</th>
                    <th className="px-4 py-2.5">Title &amp; Period</th>
                    <th className="px-4 py-2.5">Branch</th>
                    <th className="px-4 py-2.5">Amount</th>
                    <th className="px-4 py-2.5">Admin Status</th>
                    <th className="px-4 py-2.5">Admin Remark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {syncState.auditReports
                    .filter((r) => matchesBranch(r.branch))
                    .map((r) => (
                      <tr key={r.id} className="hover:bg-[#8EC5F5]/10">
                        <td className="px-4 py-3 font-semibold text-[#142B4A]">
                          {r.id}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#142B4A]">
                            {r.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {r.period} · Submitted {r.submittedOn}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {r.branch}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#142B4A]">
                          {formatCurrency(r.totalAmount)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {r.reviewRemark || "Awaiting Admin review"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-[#3478C8]" />
                  Internal Financial Audit Trail
                </h3>
                <p className="text-xs text-slate-500">
                  Tracks record creation/edits, duplicate/missing entry flags,
                  and attached invoices
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                    <th className="px-4 py-3">Log ID & Time</th>
                    <th className="px-4 py-3">User / Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Target Record</th>
                    <th className="px-4 py-3">Audit Flag</th>
                    <th className="px-4 py-3">Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAuditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#8EC5F5]/10">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#142B4A]">{log.id}</p>
                        <p className="text-xs text-slate-500">
                          {log.timestamp}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-800">
                        {log.actor}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {log.action}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-[#142B4A]">
                        {log.target}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={log.flag} />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedAuditInvoice(log)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#3478C8] hover:underline"
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                          {log.invoiceLink}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 3: Monthly CA Report Submission */}
      {activeTab === "ca" && (
        <div className="space-y-6">
          {/* CA Details Directory & Super Admin Approval Status */}
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#142B4A]">
                  CA Details & Approval Status
                </h3>
                <p className="text-xs text-slate-500">
                  New Chartered Accountant profiles require Super Admin approval
                  before they can submit monthly reports
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCaFormError("");
                  setShowAddCAModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3478C8] transition-colors"
              >
                <UserPlus className="h-4 w-4" />
                Add / Change CA
              </button>
            </div>

            <div className="mb-4 rounded-xl border border-slate-200 bg-[#F3F6FB] p-3 text-xs text-slate-600">
              Accountant cannot modify the active Chartered Accountant directly.
              Any request to add a new CA or change the existing CA requires{" "}
              <strong>Admin Approval</strong>.
            </div>

            {syncState.caRequests.length > 0 && (
              <div className="mb-5 overflow-x-auto">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#142B4A]">
                  CA Add / Change Approval Requests
                </p>
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                      <th className="px-4 py-2">Request</th>
                      <th className="px-4 py-2">CA &amp; Firm</th>
                      <th className="px-4 py-2">Branch</th>
                      <th className="px-4 py-2">Status</th>
                      <th className="px-4 py-2">Admin Remark</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {syncState.caRequests.map((req) => (
                      <tr key={req.id}>
                        <td className="px-4 py-2.5 text-xs">
                          <p className="font-semibold text-[#142B4A]">
                            {req.requestType}
                          </p>
                          <p className="text-slate-500">
                            {req.id} · {req.requestedOn}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          <p className="font-semibold text-[#142B4A]">
                            {req.name}
                          </p>
                          <p className="text-slate-500">
                            {req.firm_name} ({req.reg_number})
                          </p>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">
                          {req.branch}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={req.status} />
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {req.reviewRemark ||
                            (req.status === "Pending"
                              ? "Awaiting Admin approval"
                              : "—")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                    <th className="px-4 py-2.5">CA Name & Code</th>
                    <th className="px-4 py-2.5">Firm & Reg No</th>
                    <th className="px-4 py-2.5">Contact</th>
                    <th className="px-4 py-2.5">Branch</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Super Admin Remark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {caDetails.map((ca) => (
                    <tr
                      key={ca.id || ca.ca_code}
                      className="hover:bg-[#8EC5F5]/10"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#142B4A]">
                          {ca.name}
                        </p>
                        <p className="text-xs text-slate-500">{ca.ca_code}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">
                          {ca.firm_name}
                        </p>
                        <p className="text-xs font-mono text-slate-500">
                          {ca.reg_number}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <p>{ca.email}</p>
                        <p>{ca.phone}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {ca.branch_name || ca.branch || "All Branches"}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={ca.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {ca.review_remark ||
                          (ca.status === "PENDING"
                            ? "Awaiting Super Admin approval"
                            : "—")}
                      </td>
                    </tr>
                  ))}
                  {caDetails.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-6 text-center text-xs text-slate-500"
                      >
                        No CA details registered yet. Click &quot;Add CA
                        Details&quot; to submit one for approval.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {!canSubmitCA && (
            <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
              <Lock className="h-4 w-4 text-amber-600 shrink-0" />
              <span>
                No APPROVED CA profile is active (
                {latestCA
                  ? `latest: ${latestCA.name} — ${latestCA.status}`
                  : "none registered"}
                ). Report submission is blocked by the backend until Super Admin
                approves a CA.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* CA Profile Card */}
            <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#142B4A] text-[#8EC5F5]">
                  <FileCheck2 className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#142B4A]">
                    {activeApprovedCA?.firm_name || caData.profile.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {activeApprovedCA?.reg_number || caData.profile.firmRegNo}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#F3F6FB] p-3.5 text-xs space-y-2">
                <div className="flex items-center gap-2 text-slate-700">
                  <Mail className="h-4 w-4 text-[#3478C8]" />
                  <span>{caData.profile.email}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Clock className="h-4 w-4 text-[#3478C8]" />
                  <span>Auto-Schedule: {caData.profile.autoSchedule}</span>
                </div>
                <p className="text-slate-600">
                  <strong>Contact:</strong> {caData.profile.contact}
                </p>
              </div>

              <div className="rounded-xl border border-[#8EC5F5] bg-[#8EC5F5]/15 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#142B4A]">
                    {caData.currentPeriod} Status:
                  </span>
                  <StatusBadge status={caData.deliveryStatus} />
                </div>
              </div>

              {/* Delivery Simulation Buttons */}
              <div className="space-y-2">
                {caData.deliveryStatus === "Failed" ? (
                  <button
                    type="button"
                    disabled={!canSubmitCA}
                    onClick={() => onSendCAEmail(true, activeApprovedCA?.id)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Delivery Failed — Resend to CA
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!allChecklistReady || !canSubmitCA}
                    onClick={() => onSendCAEmail(false, activeApprovedCA?.id)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#142B4A] disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    Send to CA via Email
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onUpdateCAStatus("Failed")}
                    className="rounded-lg border border-slate-200 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Simulate Failure
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateCAStatus("CA Acknowledged")}
                    className="rounded-lg border border-slate-200 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
                  >
                    Mark CA Acknowledged
                  </button>
                </div>
              </div>
            </div>

            {/* Branch Statements Checklist */}
            <div className="lg:col-span-2 rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="text-base font-bold text-[#142B4A]">
                      Monthly CA Statement Package Checklist (
                      {caData.currentPeriod})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Verify all branch statements before dispatching email
                      package
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCAPreviewModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#3478C8] px-3.5 py-2 text-xs font-semibold text-[#3478C8] hover:bg-[#8EC5F5]/20"
                  >
                    <Eye className="h-4 w-4" />
                    Preview & Verify Package
                  </button>
                </div>

                <div className="space-y-2.5">
                  {caData.checklist.map((chk) => (
                    <label
                      key={chk.id}
                      className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-[#F3F6FB] px-4 py-3 hover:border-[#8EC5F5]"
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={chk.ready}
                          onChange={() => onToggleChecklist(chk.id)}
                          className="h-4 w-4 accent-[#3478C8]"
                        />
                        <div>
                          <p className="text-sm font-semibold text-[#142B4A]">
                            {chk.item}
                          </p>
                          <p className="text-xs text-slate-500">
                            Branch: {chk.branch}
                          </p>
                        </div>
                      </div>
                      <StatusBadge
                        status={chk.ready ? "Completed" : "Pending"}
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Past CA Submissions History */}
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
            <h3 className="text-base font-bold text-[#142B4A] mb-3">
              Past Monthly CA Submissions
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                    <th className="px-4 py-2.5">Submission ID</th>
                    <th className="px-4 py-2.5">Month</th>
                    <th className="px-4 py-2.5">Sent On</th>
                    <th className="px-4 py-2.5">Dispatched By</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">CA Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {caData.pastSubmissions.map((sub) => (
                    <tr key={sub.id}>
                      <td className="px-4 py-3 font-semibold text-[#142B4A]">
                        {sub.id}
                      </td>
                      <td className="px-4 py-3 font-medium">{sub.month}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {sub.sentOn}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {sub.sentBy}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={sub.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {sub.remarks}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Preview & Verify CA Package Modal */}
      <Modal
        isOpen={showCAPreviewModal}
        onClose={() => setShowCAPreviewModal(false)}
        title={`CA Filing Package Preview — ${caData.currentPeriod}`}
        subtitle={`Recipient: ${caData.profile.name} (${caData.profile.email})`}
      >
        <div className="space-y-3 text-xs">
          <div className="rounded-xl bg-[#F3F6FB] p-4 border border-slate-200 space-y-2">
            <p className="font-bold text-[#142B4A] text-sm">
              Included Financial Schedules:
            </p>
            {caData.checklist.map((c) => (
              <div key={c.id} className="flex justify-between">
                <span>
                  • {c.item} ({c.branch})
                </span>
                <span
                  className={
                    c.ready ? "text-emerald-700 font-bold" : "text-amber-700"
                  }
                >
                  {c.ready ? "Verified" : "Incomplete"}
                </span>
              </div>
            ))}
          </div>
          <p className="text-slate-500">
            Format: Consolidated ZIP containing Excel Ledgers, PDF Vouchers, and
            GST B2C Summary.
          </p>
        </div>
      </Modal>

      {/* Add / Change CA Request Modal */}
      <Modal
        isOpen={showAddCAModal}
        onClose={() => setShowAddCAModal(false)}
        title="Add / Change CA Request"
        subtitle="Requests start as Pending and require Admin approval before taking effect"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAddCASubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-[#142B4A] mb-1">
              Request Type *
            </label>
            <select
              value={caForm.requestType}
              onChange={(e) =>
                setCaForm((p) => ({ ...p, requestType: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
            >
              <option value="Add New CA">Add New CA</option>
              <option value="Change Existing CA">Change Existing CA</option>
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-[#142B4A] mb-1">
                CA Name *
              </label>
              <input
                type="text"
                required
                value={caForm.name}
                onChange={(e) =>
                  setCaForm((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="CA Rajesh Kulkarni"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#142B4A] mb-1">
                Firm Name *
              </label>
              <input
                type="text"
                required
                value={caForm.firm_name}
                onChange={(e) =>
                  setCaForm((p) => ({ ...p, firm_name: e.target.value }))
                }
                placeholder="Kulkarni & Co. Chartered Accountants"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#142B4A] mb-1">
                Registration / Membership No *
              </label>
              <input
                type="text"
                required
                value={caForm.reg_number}
                onChange={(e) =>
                  setCaForm((p) => ({ ...p, reg_number: e.target.value }))
                }
                placeholder="FRN-310940W"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#142B4A] mb-1">
                Branch
              </label>
              <select
                value={caForm.branch}
                onChange={(e) =>
                  setCaForm((p) => ({ ...p, branch: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
              >
                <option value="">All Branches</option>
                {branchChoices.map((b) => (
                  <option key={b.id || b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#142B4A] mb-1">
                Email *
              </label>
              <input
                type="email"
                required
                value={caForm.email}
                onChange={(e) =>
                  setCaForm((p) => ({ ...p, email: e.target.value }))
                }
                placeholder="ca.firm@example.in"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#142B4A] mb-1">
                Phone *
              </label>
              <input
                type="tel"
                required
                value={caForm.phone}
                onChange={(e) =>
                  setCaForm((p) => ({ ...p, phone: e.target.value }))
                }
                placeholder="+91 98230 00000"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#142B4A] mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              value={caForm.notes}
              onChange={(e) =>
                setCaForm((p) => ({ ...p, notes: e.target.value }))
              }
              placeholder="Audit scope or GST filing notes"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
            />
          </div>

          {caFormError && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 font-medium text-rose-700">
              {caFormError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddCAModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingCA}
              className="rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A] disabled:opacity-60"
            >
              {savingCA ? "Submitting..." : "Submit for Super Admin Approval"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Submit Audit Report Modal */}
      <Modal
        isOpen={showAuditModal}
        onClose={() => setShowAuditModal(false)}
        title="Submit Audit Report to Admin"
        subtitle="Submitted audit reports appear in Admin Audit for approval"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAuditSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-[#142B4A] mb-1">
              Report Title *
            </label>
            <input
              type="text"
              required
              value={auditForm.title}
              onChange={(e) =>
                setAuditForm((p) => ({ ...p, title: e.target.value }))
              }
              placeholder="e.g. Monthly Fee & Expense Audit Report"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A]"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-[#142B4A] mb-1">
                Audit Period
              </label>
              <input
                type="text"
                value={auditForm.period}
                onChange={(e) =>
                  setAuditForm((p) => ({ ...p, period: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#142B4A] mb-1">
                Branch
              </label>
              <select
                value={auditForm.branch}
                onChange={(e) =>
                  setAuditForm((p) => ({ ...p, branch: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#142B4A]"
              >
                {branchChoices.map((b) => (
                  <option key={b.id || b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#142B4A] mb-1">
                Audited Amount (₹)
              </label>
              <input
                type="number"
                min="0"
                value={auditForm.totalAmount}
                onChange={(e) =>
                  setAuditForm((p) => ({ ...p, totalAmount: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#142B4A] mb-1">
                Discrepancy Count
              </label>
              <input
                type="number"
                min="0"
                value={auditForm.discrepancies}
                onChange={(e) =>
                  setAuditForm((p) => ({ ...p, discrepancies: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#142B4A] mb-1">
              Findings Summary *
            </label>
            <textarea
              rows={3}
              required
              value={auditForm.findings}
              onChange={(e) =>
                setAuditForm((p) => ({ ...p, findings: e.target.value }))
              }
              placeholder="Summarize ledger reconciliation, vouchers, and GST compliance findings..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A]"
            />
          </div>
          {auditFormError && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 font-medium text-rose-700">
              {auditFormError}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAuditModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#142B4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3478C8]"
            >
              Submit Report to Admin
            </button>
          </div>
        </form>
      </Modal>

      {/* Audit Invoice Attachment Preview Modal */}
      <Modal
        isOpen={Boolean(selectedAuditInvoice)}
        onClose={() => setSelectedAuditInvoice(null)}
        title="Audit Trail Attachment Preview"
        subtitle={
          selectedAuditInvoice
            ? `${selectedAuditInvoice.id} • ${selectedAuditInvoice.invoiceLink}`
            : ""
        }
        maxWidth="max-w-md"
      >
        {selectedAuditInvoice && (
          <div className="rounded-xl bg-[#F3F6FB] p-4 border border-slate-200 text-xs space-y-2">
            <p>
              <strong>Record:</strong> {selectedAuditInvoice.target}
            </p>
            <p>
              <strong>Action:</strong> {selectedAuditInvoice.action} by{" "}
              {selectedAuditInvoice.actor}
            </p>
            <p>
              <strong>Timestamp:</strong> {selectedAuditInvoice.timestamp}
            </p>
            <p>
              <strong>Attachment:</strong> {selectedAuditInvoice.invoiceLink}{" "}
              (Verified PDF/Scan)
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
