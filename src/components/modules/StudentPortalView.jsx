import React, { useState } from 'react';
import { GraduationCap, Printer, CalendarClock, CheckCircle2 } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import StatusBadge from '../common/StatusBadge';
import Modal from '../common/Modal';

export default function StudentPortalView({ student, activeStudentTab }) {
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  if (!student) return null;

  const netPayable = student.totalFee - student.concession;
  const balance = Math.max(0, netPayable - student.paidAmount);
  const paidInstallments = student.installments.filter((i) => i.status === 'Paid');

  return (
    <div className="space-y-6">
      {/* Student Profile Summary Banner */}
      <div className="rounded-2xl bg-[#142B4A] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#8EC5F5] text-[#142B4A]">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold">{student.name}</h3>
              <p className="text-xs text-[#8EC5F5]">
                {student.id} • {student.course} • {student.branch}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 text-right">
            <div>
              <p className="text-[11px] text-slate-300">Net Course Fee</p>
              <p className="text-base font-bold">{formatCurrency(netPayable)}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-300">Total Paid</p>
              <p className="text-base font-bold text-[#8EC5F5]">
                {formatCurrency(student.paidAmount)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-300">Pending Balance</p>
              <p className="text-base font-bold text-amber-300">
                {formatCurrency(balance)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tab 1: My Fee Installments */}
      {activeStudentTab === 'student-installments' && (
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
          <h4 className="text-base font-bold text-[#142B4A] flex items-center gap-2 mb-1">
            <CalendarClock className="h-5 w-5 text-[#3478C8]" />
            My Fee Installment Schedule
          </h4>
          <p className="text-xs text-slate-500 mb-4">
            Track upcoming installment due dates and download paid receipts
          </p>

          <div className="space-y-3">
            {student.installments.map((inst) => (
              <div
                key={inst.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F3F6FB] p-4"
              >
                <div>
                  <p className="text-sm font-bold text-[#142B4A]">{inst.label}</p>
                  <p className="text-xs text-slate-500">
                    Due Date: {formatDate(inst.dueDate)}
                    {inst.paidDate
                      ? ` • Paid on ${formatDate(inst.paidDate)} via ${inst.mode}`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-base font-bold text-[#142B4A]">
                    {formatCurrency(inst.amount)}
                  </span>
                  <StatusBadge status={inst.status} />
                  {inst.status === 'Paid' && (
                    <button
                      type="button"
                      onClick={() => setSelectedReceipt(inst)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#142B4A]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Download Receipt
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Payment History & Receipts */}
      {activeStudentTab === 'student-history' && (
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
          <h4 className="text-base font-bold text-[#142B4A] flex items-center gap-2 mb-4">
            <CheckCircle2 className="h-5 w-5 text-[#3478C8]" />
            My Payment History & Receipts
          </h4>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                  <th className="px-4 py-3">Receipt No</th>
                  <th className="px-4 py-3">Installment</th>
                  <th className="px-4 py-3">Paid Date</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paidInstallments.map((inst) => (
                  <tr key={inst.id}>
                    <td className="px-4 py-3 font-bold text-[#3478C8]">
                      {inst.receiptNo}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#142B4A]">
                      {inst.label}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDate(inst.paidDate)}
                    </td>
                    <td className="px-4 py-3 text-xs">{inst.mode}</td>
                    <td className="px-4 py-3 font-bold text-emerald-700">
                      {formatCurrency(inst.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedReceipt(inst)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#8EC5F5]/30 px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-[#8EC5F5]/50"
                      >
                        <Printer className="h-3.5 w-3.5 text-[#3478C8]" />
                        Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Receipt Download Modal */}
      <Modal
        isOpen={Boolean(selectedReceipt)}
        onClose={() => setSelectedReceipt(null)}
        title="Official Student Fee Receipt"
        subtitle={`${student.name} (${student.id})`}
        maxWidth="max-w-lg"
      >
        {selectedReceipt && (
          <div className="printable-document space-y-4">
            <div className="rounded-xl border-2 border-[#142B4A]/20 bg-[#F3F6FB] p-5 text-xs space-y-3">
              <div className="flex items-start justify-between border-b border-slate-300 pb-3">
                <div>
                  <h5 className="text-base font-bold text-[#142B4A]">
                    STREAMLINE TECH ERP
                  </h5>
                  <p className="text-slate-600">Branch: {student.branch}</p>
                </div>
                <span className="rounded-lg bg-[#142B4A] px-2.5 py-1 font-bold text-white">
                  {selectedReceipt.receiptNo}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <p>
                  <strong>Student:</strong> {student.name}
                </p>
                <p>
                  <strong>Course:</strong> {student.course}
                </p>
                <p>
                  <strong>Installment:</strong> {selectedReceipt.label}
                </p>
                <p>
                  <strong>Paid On:</strong> {formatDate(selectedReceipt.paidDate)}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3 border border-slate-200 flex justify-between text-sm font-bold text-[#3478C8]">
                <span>Amount Paid ({selectedReceipt.mode})</span>
                <span>{formatCurrency(selectedReceipt.amount)}</span>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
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
                Download / Print Receipt
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
