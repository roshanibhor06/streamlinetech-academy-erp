import React, { useEffect, useState } from 'react';
import { Building2, Clock, Lock, Send, ShieldAlert } from 'lucide-react';
import DashboardOverview from './DashboardOverview';
import StatusBadge from '../common/StatusBadge';
import { apiRequest } from '../../utils/apiClient';

export default function BranchOwnerFinanceOverview({
  loggedInUser,
  branches = [],
  students,
  employees,
  expenses,
  transactions,
  approvals,
  caData,
  branchAccessRequests = [],
  branchAccessGrants = [],
  onRequestBranchAccess,
  onNavigate,
}) {
  const ownBranch = loggedInUser?.branch || 'Pune';
  const [selectedBranch, setSelectedBranch] = useState(ownBranch);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [apiDashboard, setApiDashboard] = useState(null);
  const [apiBlockInfo, setApiBlockInfo] = useState(null);

  const branchOptions =
    branches.length > 0
      ? branches
      : [
          { id: 1, name: 'Pune' },
          { id: 2, name: 'Nashik' },
          { id: 3, name: 'Bangalore' },
        ];

  const selectedBranchObj = branchOptions.find((b) => b.name === selectedBranch);

  // Check local fallback grant/request state (also verified on backend when token present)
  const hasGrantLocal =
    selectedBranch === ownBranch ||
    branchAccessGrants.some(
      (g) =>
        g.ownerEmail?.toLowerCase() === loggedInUser?.email?.toLowerCase() &&
        g.branch === selectedBranch &&
        (!g.expiresAt || new Date(g.expiresAt).getTime() > Date.now())
    );

  const latestReqLocal = branchAccessRequests.find(
    (r) =>
      r.ownerEmail?.toLowerCase() === loggedInUser?.email?.toLowerCase() &&
      r.targetBranch === selectedBranch
  );

  useEffect(() => {
    let cancelled = false;
    setApiBlockInfo(null);
    setApiDashboard(null);

    if (!selectedBranchObj?.id) return () => {};

    apiRequest(`/api/finance/dashboard?branch_id=${selectedBranchObj.id}`)
      .then((res) => {
        if (!cancelled && res?.ok) {
          setApiDashboard(res);
          setApiBlockInfo(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 403 && err.detail) {
          setApiBlockInfo(err.detail);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedBranch, selectedBranchObj?.id]);

  // If user selects another branch that isn't granted yet, automatically surface request status or allow submitting
  const effectiveBlocked =
    selectedBranch !== ownBranch &&
    (apiBlockInfo !== null || (!apiDashboard && !hasGrantLocal));

  const effectiveStatus =
    apiBlockInfo?.request_status || latestReqLocal?.status || 'NONE';

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (selectedBranch === ownBranch) return;
    setSubmitting(true);
    try {
      await onRequestBranchAccess({
        targetBranch: selectedBranch,
        targetBranchId: selectedBranchObj?.id,
        reason:
          reason.trim() ||
          `Cross-branch finance overview request for ${selectedBranch}`,
      });
      setReason('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Branch Selector & Access Status Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#3478C8]" />
              Finance Overview ({selectedBranch})
            </h3>
            <p className="text-xs text-slate-500">
              Read-only financial overview scoped to your branch. Cross-branch viewing requires Super Admin approval.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <label
              htmlFor="bo-finance-branch-select"
              className="text-xs font-semibold text-[#142B4A]"
            >
              Branch:
            </label>
            <select
              id="bo-finance-branch-select"
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
            >
              {branchOptions.map((b) => (
                <option key={b.id || b.name} value={b.name}>
                  {b.name} {b.name === ownBranch ? '(My Branch)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Blocked Cross-Branch State */}
      {effectiveBlocked ? (
        <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
                {effectiveStatus === 'PENDING' ? (
                  <Clock className="h-5 w-5" />
                ) : effectiveStatus === 'REJECTED' ? (
                  <ShieldAlert className="h-5 w-5 text-rose-600" />
                ) : (
                  <Lock className="h-5 w-5" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-base font-bold text-[#142B4A]">
                    Cross-Branch Access Required for {selectedBranch}
                  </h4>
                  <StatusBadge
                    status={
                      effectiveStatus === 'PENDING'
                        ? 'Pending'
                        : effectiveStatus === 'REJECTED'
                        ? 'Rejected'
                        : 'Pending Approval'
                    }
                  />
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {effectiveStatus === 'PENDING'
                    ? 'Access request sent to Super Admin, awaiting approval. No financial data for this branch can be displayed until approved.'
                    : effectiveStatus === 'REJECTED'
                    ? `Your previous request to view ${selectedBranch} was rejected by Super Admin.${
                        latestReqLocal?.reviewRemark
                          ? ` Remark: ${latestReqLocal.reviewRemark}`
                          : ''
                      }`
                    : `By default you can only view ${ownBranch} financial data. Submit an access request to Super Admin to view ${selectedBranch}.`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedBranch(ownBranch)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3.5 py-2 text-xs font-semibold text-[#142B4A] hover:bg-slate-200/70"
            >
              Return to {ownBranch}
            </button>
          </div>

          {effectiveStatus !== 'PENDING' && (
            <form
              onSubmit={handleRequestSubmit}
              className="mt-5 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-[#F3F6FB] p-4"
            >
              <div className="flex-1 min-w-[240px]">
                <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                  Reason for {selectedBranch} Finance Access
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={`e.g. Monthly revenue comparison with ${selectedBranch}`}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A] disabled:opacity-60 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                <span>
                  {submitting
                    ? 'Sending...'
                    : `Request Access for ${selectedBranch}`}
                </span>
              </button>
            </form>
          )}
        </div>
      ) : (
        /* Authorized Branch Data: Reuse Accountant DashboardOverview in Read-Only mode */
        <DashboardOverview
          students={students}
          employees={employees}
          expenses={expenses}
          transactions={transactions}
          approvals={approvals}
          caData={caData}
          selectedBranch={selectedBranch}
          isReadOnly
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}
