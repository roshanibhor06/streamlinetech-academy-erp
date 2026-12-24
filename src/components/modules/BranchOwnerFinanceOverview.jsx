import React, { useEffect, useState } from 'react';
import { Building2, Clock, Lock, Send, ShieldAlert } from 'lucide-react';
import DashboardOverview from './DashboardOverview';
import StatusBadge from '../common/StatusBadge';
import { apiRequest, getAuthToken } from '../../utils/apiClient';
import { BRANCH_LIST } from '../../data/mockData';

export function normalizeOwnerBranchName(branchName) {
  const raw = String(branchName || '').trim();
  if (!raw || /^all\s+branches$/i.test(raw)) return 'Pune';
  if (/^pune/i.test(raw)) return 'Pune';
  if (/^nashik/i.test(raw) || /^mumbai/i.test(raw)) return 'Nashik';
  if (/^bangalore/i.test(raw) || /^bengaluru/i.test(raw)) return 'Bangalore';
  return raw;
}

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
  selectedBranch: controlledBranch,
  onSelectBranch,
  sectionTitle = 'Finance Overview',
  sectionSubtitle = 'Read-only financial overview scoped to your branch. Cross-branch viewing requires Super Admin approval.',
  onRequestBranchAccess,
  onNavigate,
  children,
}) {
  const ownBranch = normalizeOwnerBranchName(loggedInUser?.branch);
  const [internalBranch, setInternalBranch] = useState(ownBranch);
  const selectedBranch = controlledBranch || internalBranch;
  const setSelectedBranch = onSelectBranch || setInternalBranch;

  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [apiDashboard, setApiDashboard] = useState(null);
  const [apiBlockInfo, setApiBlockInfo] = useState(null);

  const canonicalFallback = BRANCH_LIST.map((name, idx) => ({ id: idx + 1, name }));
  const branchOptions = BRANCH_LIST.map((name, idx) => {
    const found = (branches || []).find(
      (b) => normalizeOwnerBranchName(b.name) === name
    );
    return found ? { id: found.id, name } : canonicalFallback[idx];
  });

  const isOwnBranch = selectedBranch === ownBranch;
  const selectedBranchObj = branchOptions.find((b) => b.name === selectedBranch);

  const hasGrantLocal =
    isOwnBranch ||
    branchAccessGrants.some(
      (g) =>
        (!g.ownerEmail ||
          !loggedInUser?.email ||
          g.ownerEmail.toLowerCase() === loggedInUser.email.toLowerCase()) &&
        normalizeOwnerBranchName(g.branch || g.branch_name) === selectedBranch &&
        (!g.expiresAt || new Date(g.expiresAt).getTime() > Date.now())
    );

  const latestReqLocal = branchAccessRequests.find(
    (r) =>
      (!r.ownerEmail ||
        !loggedInUser?.email ||
        r.ownerEmail.toLowerCase() === loggedInUser.email.toLowerCase()) &&
      normalizeOwnerBranchName(r.targetBranch || r.target_branch_name) === selectedBranch
  );

  useEffect(() => {
    let cancelled = false;

    // Default branch (ownBranch, e.g. Pune) ALWAYS has direct access without approval.
    if (isOwnBranch) {
      setApiBlockInfo(null);
      setApiDashboard(null);
      return () => {
        cancelled = true;
      };
    }

    setApiBlockInfo(null);
    setApiDashboard(null);

    if (!getAuthToken() || !selectedBranchObj?.id) {
      return () => {
        cancelled = true;
      };
    }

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
  }, [isOwnBranch, selectedBranch, selectedBranchObj?.id]);

  // Own branch is NEVER blocked; foreign branches require active grant or approved API response.
  const effectiveBlocked =
    !isOwnBranch &&
    (apiBlockInfo !== null || (!apiDashboard && !hasGrantLocal));

  const effectiveStatus =
    apiBlockInfo?.request_status || latestReqLocal?.status || 'NONE';

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (isOwnBranch || !onRequestBranchAccess) return;
    setSubmitting(true);
    try {
      await onRequestBranchAccess({
        targetBranch: selectedBranch,
        targetBranchId: selectedBranchObj?.id,
        reason:
          reason.trim() ||
          `Cross-branch finance access request for ${selectedBranch}`,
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
              {sectionTitle} ({selectedBranch})
            </h3>
            <p className="text-xs text-slate-500">{sectionSubtitle}</p>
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
                    : `By default you have access to ${ownBranch}. Submit an access request to Super Admin to view ${selectedBranch}.`}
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
                  placeholder={`e.g. Monthly revenue & student fee check for ${selectedBranch}`}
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
      ) : children ? (
        children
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
          availableBranches={BRANCH_LIST}
          isReadOnly
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}
