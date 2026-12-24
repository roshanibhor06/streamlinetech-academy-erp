import React, { useState } from 'react';
import {
  Search,
  BookOpen,
  CreditCard,
  Printer,
  Calendar,
  CheckCircle2,
  Send,
} from 'lucide-react';
import { COURSE_FEE_STRUCTURES } from '../../data/mockData';
import { formatCurrency, formatDate } from '../../utils/formatters';
import StatusBadge from '../common/StatusBadge';
import Modal from '../common/Modal';
import UpiQrCard from '../common/UpiQrCard';

export default function StudentFeeModule({
  students,
  selectedBranch,
  isReadOnly,
  issuedReceipts = [],
  pendingStudentPayments = [],
  onRecordPayment,
  onSendDigitalReceipt,
  onVerifyStudentPayment,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Modals state
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [installmentStudent, setInstallmentStudent] = useState(null);
  const [paymentStudent, setPaymentStudent] = useState(null);
  const [receiptData, setReceiptData] = useState(null);

  // Payment Form state
  const [paymentType, setPaymentType] = useState('Online'); // Online | Offline | Refund
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [concessionAmount, setConcessionAmount] = useState('0');
  const [upiRef, setUpiRef] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [autoSendReceipt, setAutoSendReceipt] = useState(true);
  const [formError, setFormError] = useState('');

  const filteredStudents = students.filter((student) => {
    const matchesBranch =
      selectedBranch === 'All Branches' || student.branch === selectedBranch;
    const matchesStatus =
      statusFilter === 'All' || student.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      student.name.toLowerCase().includes(q) ||
      student.id.toLowerCase().includes(q) ||
      student.course.toLowerCase().includes(q) ||
      student.branch.toLowerCase().includes(q);
    return matchesBranch && matchesStatus && matchesSearch;
  });

  const openRecordPayment = (student) => {
    const pendingBalance = Math.max(
      0,
      student.totalFee - student.concession - student.paidAmount
    );
    setPaymentStudent(student);
    setPaymentType('Online');
    setPaymentMode('UPI');
    setPaymentAmount(String(pendingBalance > 0 ? Math.min(pendingBalance, 25000) : 5000));
    setConcessionAmount('0');
    setUpiRef('');
    setPaymentNote('');
    setAutoSendReceipt(true);
    setFormError('');
  };

  const handlePaymentSubmit = (e) => {
    e.preventDefault();
    if (!paymentStudent) return;
    const amt = Number(paymentAmount) || 0;
    const concession = Number(concessionAmount) || 0;
    if (amt <= 0 && concession <= 0) {
      setFormError('Enter a valid amount greater than ₹0 before recording payment.');
      return;
    }
    if (
      paymentType !== 'Refund' &&
      (paymentMode === 'UPI' || paymentMode === 'Online') &&
      amt > 0 &&
      upiRef.trim().length < 6
    ) {
      setFormError(
        'Cannot generate a receipt without payment proof. Enter the 12-digit UTR / UPI Reference No. after scanning the QR (min 6 characters).'
      );
      return;
    }
    setFormError('');

    onRecordPayment({
      studentId: paymentStudent.id,
      amount: amt,
      concession,
      paymentType,
      mode: paymentMode,
      refId: upiRef.trim(),
      note: paymentNote,
      sendDigitalReceipt: autoSendReceipt,
    });
    setPaymentStudent(null);
  };

  const openLatestReceipt = (student) => {
    const paidInstallments = student.installments.filter((i) => i.status === 'Paid');
    const latest = paidInstallments[paidInstallments.length - 1];
    setReceiptData({
      student,
      installment: latest || {
        receiptNo: 'RCP-DRAFT',
        label: 'Fee Payment',
        amount: student.paidAmount,
        paidDate: '2026-12-03',
        mode: 'UPI',
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Top Action & Filter Bar */}
      <div className="rounded-xl bg-white p-3 border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[170px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student, ID, course, branch..."
              className="w-full rounded-lg border border-slate-200 bg-[#F3F6FB] py-2 pl-9 pr-3 text-xs text-[#142B4A] focus:border-[#3478C8] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Pending">Pending</option>
              <option value="Overdue">Overdue</option>
            </select>

            {/* Course-wise Fee Structure Modal Trigger */}
            <button
              type="button"
              onClick={() => setShowCourseModal(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#3478C8] bg-white px-3.5 py-2 text-xs font-semibold text-[#3478C8] hover:bg-[#8EC5F5]/20 transition-colors"
            >
              <BookOpen className="h-4 w-4" />
              <span>Course Fee Structure</span>
            </button>
          </div>
        </div>
      </div>

      {/* Pending Student UPI QR Verification Queue */}
      {!isReadOnly &&
        pendingStudentPayments.filter(
          (p) => selectedBranch === 'All Branches' || p.branch === selectedBranch
        ).length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-bold text-[#142B4A]">
                  Pending Student UPI QR Payment Verifications
                </h3>
                <p className="text-xs text-slate-600">
                  Verify that the amount was actually received in your UPI account (sohamyeshi-1@okicici) before generating a receipt
                </p>
              </div>
            </div>
            <div className="space-y-2.5">
              {pendingStudentPayments
                .filter(
                  (p) => selectedBranch === 'All Branches' || p.branch === selectedBranch
                )
                .map((pay) => (
                  <div
                    key={pay.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#142B4A]">
                        {pay.studentName} ({pay.studentId}) · {pay.branch}
                      </p>
                      <p className="text-xs text-slate-600">
                        {pay.installmentLabel} • Amount:{' '}
                        <strong className="text-[#3478C8]">
                          {formatCurrency(pay.amount)}
                        </strong>{' '}
                        • UTR Ref:{' '}
                        <span className="font-mono font-semibold text-[#142B4A]">
                          {pay.transactionId}
                        </span>
                      </p>
                    </div>
                    {onVerifyStudentPayment && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onVerifyStudentPayment(pay, false)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Reject (Not Paid)
                        </button>
                        <button
                          type="button"
                          onClick={() => onVerifyStudentPayment(pay, true)}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Verify Payment &amp; Issue Receipt
                        </button>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}

      {/* Student Fee Table */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-[#142B4A]">
              Student Fee Accounts ({filteredStudents.length})
            </h3>
            <p className="text-xs text-slate-500">
              Track installment schedules, concessions, refunds, and downloadable receipts
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                <th className="px-4 py-3 rounded-l-lg">Student</th>
                <th className="px-4 py-3">Course & Branch</th>
                <th className="px-4 py-3">Net Payable</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Next Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 rounded-r-lg text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.map((student) => {
                const netFee = student.totalFee - student.concession;
                const balance = Math.max(0, netFee - student.paidAmount);
                const allFeesPaid = balance === 0 && student.paidAmount > 0;
                const alreadySentReceipt = issuedReceipts.some(
                  (r) =>
                    r.studentId === student.id ||
                    (r.studentEmail &&
                      student.email &&
                      r.studentEmail.toLowerCase() === student.email.toLowerCase())
                );

                return (
                  <tr key={student.id} className="hover:bg-[#8EC5F5]/10">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#142B4A]">{student.name}</p>
                      <p className="text-xs text-slate-500">{student.id}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{student.course}</p>
                      <p className="text-xs text-slate-500">{student.branch}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#142B4A]">
                        {formatCurrency(netFee)}
                      </p>
                      {student.concession > 0 && (
                        <p className="text-[11px] text-emerald-700">
                          -{formatCurrency(student.concession)} disc.
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">
                      {formatCurrency(student.paidAmount)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-amber-700">
                      {formatCurrency(balance)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {student.nextDueDate ? formatDate(student.nextDueDate) : 'Settled'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={student.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInstallmentStudent(student)}
                          className="rounded-lg bg-[#8EC5F5]/25 px-2.5 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-[#8EC5F5]/45"
                          title="Installment Tracker"
                        >
                          <Calendar className="h-3.5 w-3.5 inline mr-1 text-[#3478C8]" />
                          Schedule
                        </button>
                        {student.paidAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => openLatestReceipt(student)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
                            title="Printable Receipt"
                          >
                            <Printer className="h-3.5 w-3.5 inline mr-1 text-[#3478C8]" />
                            Receipt
                          </button>
                        )}
                        {!isReadOnly && allFeesPaid && onSendDigitalReceipt && (
                          <button
                            type="button"
                            onClick={() => onSendDigitalReceipt(student)}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                              alreadySentReceipt
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                            }`}
                            title="Send official downloadable digital receipt to Student Portal"
                          >
                            <Send className="h-3.5 w-3.5 inline mr-1" />
                            {alreadySentReceipt ? 'Resend Digital Receipt' : 'Send Digital Receipt'}
                          </button>
                        )}
                        {!isReadOnly && (
                          <button
                            type="button"
                            onClick={() => openRecordPayment(student)}
                            className="rounded-lg bg-[#3478C8] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#142B4A] transition-colors"
                          >
                            <CreditCard className="h-3.5 w-3.5 inline mr-1" />
                            Pay / Refund
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredStudents.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                    No student records match your current search or branch filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal 1: Course-wise Fee Structure */}
      <Modal
        isOpen={showCourseModal}
        onClose={() => setShowCourseModal(false)}
        title="Course-wise Fee Structure (FY 2026–27)"
        subtitle="Standard tuition, lab, and certification fees across all academy branches"
        maxWidth="max-w-3xl"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                <th className="px-3 py-2.5">Course</th>
                <th className="px-3 py-2.5">Tuition</th>
                <th className="px-3 py-2.5">Lab Fee</th>
                <th className="px-3 py-2.5">Exam Fee</th>
                <th className="px-3 py-2.5">Total Fee</th>
                <th className="px-3 py-2.5">Installment Plan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {COURSE_FEE_STRUCTURES.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-3">
                    <p className="font-semibold text-[#142B4A]">{c.course}</p>
                    <p className="text-xs text-slate-500">{c.duration}</p>
                  </td>
                  <td className="px-3 py-3">{formatCurrency(c.tuitionFee)}</td>
                  <td className="px-3 py-3">{formatCurrency(c.labFee)}</td>
                  <td className="px-3 py-3">{formatCurrency(c.examFee)}</td>
                  <td className="px-3 py-3 font-bold text-[#3478C8]">
                    {formatCurrency(c.totalFee)}
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-600">{c.installmentPlan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>

      {/* Modal 2: Installment & Due Date Tracker */}
      <Modal
        isOpen={Boolean(installmentStudent)}
        onClose={() => setInstallmentStudent(null)}
        title={
          installmentStudent
            ? `Installment Tracker — ${installmentStudent.name}`
            : ''
        }
        subtitle={
          installmentStudent
            ? `${installmentStudent.id} • ${installmentStudent.course} (${installmentStudent.branch})`
            : ''
        }
      >
        {installmentStudent && (
          <div className="space-y-3">
            {installmentStudent.installments.map((inst) => (
              <div
                key={inst.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F3F6FB] p-3.5"
              >
                <div>
                  <p className="text-sm font-bold text-[#142B4A]">{inst.label}</p>
                  <p className="text-xs text-slate-500">
                    Due: {formatDate(inst.dueDate)}
                    {inst.paidDate ? ` • Paid on: ${formatDate(inst.paidDate)} (${inst.mode})` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-[#142B4A]">
                    {formatCurrency(inst.amount)}
                  </span>
                  <StatusBadge status={inst.status} />
                  {inst.status === 'Paid' && (
                    <button
                      type="button"
                      onClick={() => {
                        setInstallmentStudent(null);
                        setReceiptData({ student: installmentStudent, installment: inst });
                      }}
                      className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#3478C8] hover:bg-[#8EC5F5]/20"
                    >
                      Receipt
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Modal 3: Record Payment / Concession / Refund */}
      <Modal
        isOpen={Boolean(paymentStudent)}
        onClose={() => setPaymentStudent(null)}
        title={paymentStudent ? `Record Fee Action — ${paymentStudent.name}` : ''}
        subtitle={
          paymentStudent
            ? `Balance Due: ${formatCurrency(
                Math.max(
                  0,
                  paymentStudent.totalFee -
                    paymentStudent.concession -
                    paymentStudent.paidAmount
                )
              )}`
            : ''
        }
        maxWidth="max-w-xl"
      >
        {paymentStudent && (
          <form onSubmit={handlePaymentSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Transaction Type
              </label>
              <div className="grid grid-cols-3 gap-2">
                {['Online', 'Offline', 'Refund'].map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      setPaymentType(type);
                      if (type === 'Offline') setPaymentMode('Cash');
                      if (type === 'Online') setPaymentMode('UPI');
                      if (type === 'Refund') setPaymentMode('Bank Transfer');
                    }}
                    className={`rounded-xl py-2 text-xs font-semibold border transition-colors ${
                      paymentType === type
                        ? 'bg-[#3478C8] text-white border-[#3478C8]'
                        : 'bg-[#F3F6FB] text-[#142B4A] border-slate-200 hover:bg-[#8EC5F5]/25'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
                >
                  <option value="UPI">UPI / QR Code</option>
                  <option value="Online">Online Gateway / QR</option>
                  <option value="Bank Transfer">Bank Transfer (NEFT/IMPS)</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                  {paymentType === 'Refund' ? 'Refund Amount (₹)' : 'Amount Received (₹)'}
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
                />
              </div>
            </div>

            {paymentType !== 'Refund' && (paymentMode === 'UPI' || paymentMode === 'Online') && (
              <UpiQrCard
                amount={paymentAmount}
                studentId={paymentStudent.id}
                studentName={paymentStudent.name}
              />
            )}

            {paymentType !== 'Refund' && (paymentMode === 'UPI' || paymentMode === 'Online') && (
              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                  UPI Transaction / UTR Reference No. <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={upiRef}
                  onChange={(e) => {
                    setUpiRef(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Enter 12-digit UPI UTR after student scans & pays"
                  className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
                />
              </div>
            )}

            {formError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {formError}
              </div>
            )}

            {paymentType !== 'Refund' && (
              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                  Additional Concession / Scholarship Discount (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={concessionAmount}
                  onChange={(e) => setConcessionAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Remarks / Reference Note
              </label>
              <input
                type="text"
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="e.g., Mid-term installment cleared via GPay"
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>

            {paymentType !== 'Refund' && (
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-medium text-[#142B4A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSendReceipt}
                  onChange={(e) => setAutoSendReceipt(e.target.checked)}
                />
                <span>
                  Automatically send downloadable Digital Fee Receipt to student once all fees are paid
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPaymentStudent(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
              >
                <CheckCircle2 className="h-4 w-4" />
                {paymentType === 'Refund' ? 'Process Refund' : 'Confirm Payment'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal 4: Printable Fee Receipt */}
      <Modal
        isOpen={Boolean(receiptData)}
        onClose={() => setReceiptData(null)}
        title="Official Fee Receipt"
        subtitle="Printable Academy Fee Acknowledgement"
        maxWidth="max-w-xl"
      >
        {receiptData && (
          <div className="printable-document space-y-4">
            <div className="rounded-xl border-2 border-[#142B4A]/20 bg-[#F3F6FB] p-5">
              <div className="flex items-start justify-between border-b border-slate-300 pb-3">
                <div>
                  <h4 className="text-lg font-bold text-[#142B4A]">
                    STREAMLINE TECH ERP
                  </h4>
                  <p className="text-xs text-slate-600">
                    Branch: {receiptData.student.branch} • GSTIN: 27AABCA9012M1Z5
                  </p>
                </div>
                <div className="text-right">
                  <span className="rounded-lg bg-[#142B4A] px-2.5 py-1 text-xs font-bold text-white">
                    {receiptData.installment.receiptNo || 'RCP-1240'}
                  </span>
                  <p className="mt-1 text-xs text-slate-500">
                    Date: {formatDate(receiptData.installment.paidDate)}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-slate-500">Student Name</p>
                  <p className="font-bold text-[#142B4A]">{receiptData.student.name}</p>
                </div>
                <div>
                  <p className="text-slate-500">Student ID</p>
                  <p className="font-bold text-[#142B4A]">{receiptData.student.id}</p>
                </div>
                <div>
                  <p className="text-slate-500">Course Enrolled</p>
                  <p className="font-semibold text-[#142B4A]">{receiptData.student.course}</p>
                </div>
                <div>
                  <p className="text-slate-500">Payment Mode</p>
                  <p className="font-semibold text-[#142B4A]">
                    {receiptData.installment.mode || 'UPI'}
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-lg bg-white p-3 border border-slate-200">
                <div className="flex justify-between text-xs py-1">
                  <span className="text-slate-600">{receiptData.installment.label}</span>
                  <span className="font-bold text-[#142B4A]">
                    {formatCurrency(receiptData.installment.amount)}
                  </span>
                </div>
                {receiptData.student.concession > 0 && (
                  <div className="flex justify-between text-xs py-1 text-emerald-700">
                    <span>Approved Scholarship / Concession</span>
                    <span>-{formatCurrency(receiptData.student.concession)}</span>
                  </div>
                )}
                <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#3478C8]">
                  <span>Total Amount Received</span>
                  <span>{formatCurrency(receiptData.installment.amount)}</span>
                </div>
              </div>

              <p className="mt-3 text-[11px] text-slate-500 text-center">
                This is a system-generated receipt from Streamline Tech Erp.
              </p>
            </div>

            <div className="no-print flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReceiptData(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
