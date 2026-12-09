import React, { useState } from 'react';
import {
  UserCheck,
  Wallet,
  BookOpen,
  Printer,
  Plus,
  CheckCircle2,
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import StatusBadge from '../common/StatusBadge';
import Modal from '../common/Modal';

export default function TrainerPortalView({
  employee,
  trainerBatches,
  trainerClaims,
  activeTrainerTab,
  loggedInUser,
  onSubmitClaim,
}) {
  const [showSlipModal, setShowSlipModal] = useState(false);
  const [showClaimModal, setShowClaimModal] = useState(false);

  const [claimTitle, setClaimTitle] = useState('');
  const [claimBatch, setClaimBatch] = useState(trainerBatches[0]?.batchName || '');
  const [claimAmount, setClaimAmount] = useState('');

  if (!employee) return null;

  const grossPay = employee.basic + employee.allowances + employee.bonuses;
  const totalDeductions =
    employee.deductions + employee.leaveDeduction + employee.salaryAdvance;
  const netPay = grossPay - totalDeductions;

  const sessionStipendTotal = trainerBatches.reduce(
    (sum, b) => sum + b.sessionsCompleted * b.stipendPerSession,
    0
  );

  const handleClaimSubmit = (e) => {
    e.preventDefault();
    const amt = Number(claimAmount) || 0;
    if (!claimTitle.trim() || amt <= 0) return;

    onSubmitClaim({
      title: claimTitle.trim(),
      batch: claimBatch,
      amount: amt,
    });
    setClaimTitle('');
    setClaimAmount('');
    setShowClaimModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Trainer / Mentor Header Card */}
      <div className="rounded-2xl bg-[#142B4A] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#8EC5F5] text-[#142B4A]">
              <UserCheck className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold">
                {loggedInUser?.name || employee.name}
              </h3>
              <p className="text-xs text-[#8EC5F5]">
                {employee.id} • {employee.designation} • {employee.branch}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-5 text-right">
            <div>
              <p className="text-[11px] text-slate-300">Monthly Net Salary</p>
              <p className="text-base font-bold text-[#8EC5F5]">
                {formatCurrency(netPay)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-300">Active Batches</p>
              <p className="text-base font-bold">{trainerBatches.length}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-300">Session Earnings</p>
              <p className="text-base font-bold text-emerald-300">
                {formatCurrency(sessionStipendTotal)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tab 1: My Salary & Payslips */}
      {activeTrainerTab === 'trainer-payroll' && (
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
                <Wallet className="h-5 w-5 text-[#3478C8]" />
                Trainer Salary Breakdown ({employee.month})
              </h4>
              <p className="text-xs text-slate-500">
                Bank A/C: {employee.bankAccount} • Paid Date:{' '}
                {employee.paidDate ? formatDate(employee.paidDate) : 'Scheduled'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <StatusBadge status={employee.status} />
              <button
                type="button"
                onClick={() => setShowSlipModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
              >
                <Printer className="h-4 w-4" />
                Download Salary Slip
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl bg-[#F3F6FB] p-4 border border-slate-200 space-y-2">
              <p className="text-xs font-bold uppercase text-[#142B4A] border-b border-slate-200 pb-1.5">
                Earnings
              </p>
              <div className="flex justify-between">
                <span>Basic Honorarium</span>
                <span className="font-semibold">{formatCurrency(employee.basic)}</span>
              </div>
              <div className="flex justify-between">
                <span>Allowances</span>
                <span className="font-semibold">{formatCurrency(employee.allowances)}</span>
              </div>
              <div className="flex justify-between">
                <span>Mentorship Bonuses</span>
                <span className="font-semibold">{formatCurrency(employee.bonuses)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-[#3478C8]">
                <span>Gross Earnings</span>
                <span>{formatCurrency(grossPay)}</span>
              </div>
            </div>

            <div className="rounded-xl bg-[#F3F6FB] p-4 border border-slate-200 space-y-2">
              <p className="text-xs font-bold uppercase text-rose-700 border-b border-slate-200 pb-1.5">
                Deductions & Net Pay
              </p>
              <div className="flex justify-between">
                <span>PF / TDS</span>
                <span className="font-semibold">{formatCurrency(employee.deductions)}</span>
              </div>
              <div className="flex justify-between">
                <span>Leave Adjustments</span>
                <span className="font-semibold">
                  {formatCurrency(employee.leaveDeduction)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Salary Advances</span>
                <span className="font-semibold">
                  {formatCurrency(employee.salaryAdvance)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-emerald-700">
                <span>Net Payable</span>
                <span>{formatCurrency(netPay)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Batches & Reimbursement Claims */}
      {activeTrainerTab === 'trainer-batches' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
            <h4 className="text-base font-bold text-[#142B4A] flex items-center gap-2 mb-4">
              <BookOpen className="h-5 w-5 text-[#3478C8]" />
              Assigned Training Batches & Session Stipends
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {trainerBatches.map((batch) => {
                const pct = Math.round(
                  (batch.sessionsCompleted / batch.totalSessions) * 100
                );
                return (
                  <div
                    key={batch.id}
                    className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-4"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-bold text-[#142B4A]">
                          {batch.batchName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {batch.course} • {batch.branch}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#8EC5F5]/35 px-2.5 py-0.5 text-xs font-semibold text-[#142B4A]">
                        {batch.studentsCount} Learners
                      </span>
                    </div>
                    <div className="mt-3 flex justify-between text-xs text-slate-600">
                      <span>
                        Sessions: {batch.sessionsCompleted} / {batch.totalSessions}
                      </span>
                      <span className="font-bold text-[#3478C8]">
                        {formatCurrency(batch.stipendPerSession)} / session
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full rounded-full bg-[#8EC5F5]/30 overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full rounded-full bg-[#3478C8]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h4 className="text-base font-bold text-[#142B4A]">
                  Reimbursement & Honorarium Claims
                </h4>
                <p className="text-xs text-slate-500">
                  Submitted claims go directly to the Finance Approvals Queue
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowClaimModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
              >
                <Plus className="h-4 w-4" />
                Submit New Claim
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                    <th className="px-4 py-2.5">Claim ID</th>
                    <th className="px-4 py-2.5">Particulars</th>
                    <th className="px-4 py-2.5">Batch</th>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Amount</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trainerClaims.map((clm) => (
                    <tr key={clm.id}>
                      <td className="px-4 py-3 font-semibold text-[#142B4A]">
                        {clm.id}
                      </td>
                      <td className="px-4 py-3">{clm.title}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{clm.batch}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDate(clm.date)}
                      </td>
                      <td className="px-4 py-3 font-bold text-[#3478C8]">
                        {formatCurrency(clm.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={clm.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Printable Trainer Salary Slip Modal */}
      <Modal
        isOpen={showSlipModal}
        onClose={() => setShowSlipModal(false)}
        title="Trainer Salary Slip"
        subtitle={`${employee.name} (${employee.id})`}
        maxWidth="max-w-lg"
      >
        <div className="printable-document space-y-4">
          <div className="rounded-xl border-2 border-[#142B4A]/20 bg-[#F3F6FB] p-5 text-xs space-y-3">
            <div className="flex justify-between border-b border-slate-300 pb-2">
              <div>
                <h5 className="text-base font-bold text-[#142B4A]">
                  STREAMLINE TECH ERP
                </h5>
                <p className="text-slate-600">
                  {employee.month} • {employee.branch}
                </p>
              </div>
              <StatusBadge status={employee.status} />
            </div>
            <p>
              <strong>Trainer:</strong> {employee.name} ({employee.designation})
            </p>
            <div className="rounded-lg bg-white p-3 border border-slate-200 space-y-1">
              <div className="flex justify-between">
                <span>Gross Earnings</span>
                <span className="font-semibold">{formatCurrency(grossPay)}</span>
              </div>
              <div className="flex justify-between text-rose-700">
                <span>Total Deductions</span>
                <span>-{formatCurrency(totalDeductions)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-[#3478C8]">
                <span>Net Salary</span>
                <span>{formatCurrency(netPay)}</span>
              </div>
            </div>
          </div>
          <div className="no-print flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSlipModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              <Printer className="h-4 w-4" />
              Print Slip
            </button>
          </div>
        </div>
      </Modal>

      {/* New Claim Modal */}
      <Modal
        isOpen={showClaimModal}
        onClose={() => setShowClaimModal(false)}
        title="Submit Trainer Claim / Honorarium"
        subtitle="Creates a pending approval request for the Finance team"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleClaimSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Claim Description
            </label>
            <input
              type="text"
              required
              value={claimTitle}
              onChange={(e) => setClaimTitle(e.target.value)}
              placeholder="e.g., Extra Doubt-Clearing Session Honorarium"
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Batch
              </label>
              <select
                value={claimBatch}
                onChange={(e) => setClaimBatch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                {trainerBatches.map((b) => (
                  <option key={b.id} value={b.batchName}>
                    {b.batchName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Amount (₹)
              </label>
              <input
                type="number"
                min="100"
                required
                value={claimAmount}
                onChange={(e) => setClaimAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowClaimModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              <CheckCircle2 className="h-4 w-4" />
              Submit Claim
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
