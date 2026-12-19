import React, { useState } from 'react';
import {
  Plus,
  Edit3,
  FileText,
  UploadCloud,
  BarChart2,
  Eye,
} from 'lucide-react';
import { BRANCH_LIST, EXPENSE_CATEGORIES } from '../../data/mockData';
import { formatCurrency, formatDate } from '../../utils/formatters';
import StatusBadge from '../common/StatusBadge';
import Modal from '../common/Modal';

const STATUS_TABS = ['All', 'Pending', 'Approved', 'Rejected', 'Paid'];

export default function ExpenseModule({
  expenses,
  selectedBranch,
  availableBranches,
  isReadOnly,
  onSaveExpense,
}) {
  const allowedBranches =
    Array.isArray(availableBranches) && availableBranches.length > 0
      ? availableBranches
      : BRANCH_LIST;
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [editingExpense, setEditingExpense] = useState(null);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [previewReceiptExpense, setPreviewReceiptExpense] = useState(null);

  const [formData, setFormData] = useState({
    branch: allowedBranches[0] || 'Pune',
    category: 'Infrastructure',
    vendor: '',
    description: '',
    amount: '',
    date: '2026-12-03',
    paymentMode: 'UPI',
    receiptName: 'receipt-upload.pdf',
    receiptPreviewUrl: null,
  });

  const filteredExpenses = expenses.filter((exp) => {
    const matchesBranch =
      selectedBranch === 'All Branches' || exp.branch === selectedBranch;
    const matchesStatus =
      statusFilter === 'All' || exp.status === statusFilter;
    const matchesCategory =
      categoryFilter === 'All' || exp.category === categoryFilter;
    return matchesBranch && matchesStatus && matchesCategory;
  });

  // Branch-wise comparison calculations (excluding rejected)
  const branchTotals = allowedBranches.map((branchName) => {
    const total = expenses
      .filter((e) => e.branch === branchName && e.status !== 'Rejected')
      .reduce((sum, e) => sum + e.amount, 0);
    const count = expenses.filter(
      (e) => e.branch === branchName && e.status !== 'Rejected'
    ).length;
    return { branchName, total, count };
  });
  const maxBranchTotal = Math.max(...branchTotals.map((b) => b.total), 1);

  const openAddModal = () => {
    setEditingExpense(null);
    setFormData({
      branch:
        selectedBranch === 'All Branches'
          ? allowedBranches[0] || 'Pune'
          : selectedBranch,
      category: 'Infrastructure',
      vendor: '',
      description: '',
      amount: '',
      date: '2026-12-03',
      paymentMode: 'UPI',
      receiptName: 'voucher-scan.pdf',
      receiptPreviewUrl: null,
    });
    setShowExpenseModal(true);
  };

  const openEditModal = (exp) => {
    setEditingExpense(exp);
    setFormData({
      branch: exp.branch,
      category: exp.category,
      vendor: exp.vendor,
      description: exp.description,
      amount: String(exp.amount),
      date: exp.date,
      paymentMode: exp.paymentMode || 'UPI',
      receiptName: exp.receiptName || 'receipt.pdf',
      receiptPreviewUrl: exp.receiptPreviewUrl || null,
    });
    setShowExpenseModal(true);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const isImage = file.type.startsWith('image/');
    setFormData((prev) => ({
      ...prev,
      receiptName: file.name,
      receiptPreviewUrl: isImage ? URL.createObjectURL(file) : null,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = Number(formData.amount) || 0;
    if (numericAmount <= 0) return;

    onSaveExpense({
      id: editingExpense ? editingExpense.id : null,
      ...formData,
      amount: numericAmount,
    });
    setShowExpenseModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Branch-wise Expense Comparison View */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
              <BarChart2 className="h-4 w-4 text-[#3478C8]" />
              Branch-wise Expense Comparison
            </h3>
            <p className="text-xs text-slate-500">
              Approved, pending & paid operational spend across {allowedBranches.join(', ')}
            </p>
          </div>
          {!isReadOnly && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A] transition-colors"
            >
              <Plus className="h-4 w-4" />
              Add Branch Expense
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {branchTotals.map((b) => {
            const pct = Math.round((b.total / maxBranchTotal) * 100);
            const isHighlighted =
              selectedBranch === 'All Branches' || selectedBranch === b.branchName;

            return (
              <div
                key={b.branchName}
                className={`rounded-xl border p-4 transition-opacity ${
                  isHighlighted
                    ? 'border-[#8EC5F5] bg-[#F3F6FB]'
                    : 'border-slate-200 bg-slate-50 opacity-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#142B4A]">
                    {b.branchName}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {b.count} vouchers
                  </span>
                </div>
                <p className="mt-1.5 text-xl font-bold text-[#3478C8]">
                  {formatCurrency(b.total)}
                </p>
                <div className="mt-3 h-2.5 w-full rounded-full bg-[#8EC5F5]/30 overflow-hidden">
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

      {/* Expense Filter & Table */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          {/* Approval Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_TABS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === status
                    ? 'bg-[#3478C8] text-white'
                    : 'bg-[#F3F6FB] text-[#142B4A] hover:bg-[#8EC5F5]/25'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {/* Category Dropdown Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-1.5 text-xs font-semibold text-[#142B4A]"
          >
            <option value="All">All Categories</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                <th className="px-4 py-3 rounded-l-lg">Expense & Vendor</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Receipt</th>
                <th className="px-4 py-3">Status</th>
                {!isReadOnly && <th className="px-4 py-3 rounded-r-lg text-right">Edit</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredExpenses.map((exp) => (
                <tr key={exp.id} className="hover:bg-[#8EC5F5]/10">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#142B4A]">{exp.description}</p>
                    <p className="text-xs text-slate-500">
                      {exp.id} • {exp.vendor}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-700">
                    {exp.branch}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-lg bg-[#8EC5F5]/25 px-2.5 py-1 text-xs font-semibold text-[#142B4A]">
                      {exp.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {formatDate(exp.date)}
                  </td>
                  <td className="px-4 py-3 font-bold text-[#142B4A]">
                    {formatCurrency(exp.amount)}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setPreviewReceiptExpense(exp)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#3478C8] hover:underline"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {exp.receiptName}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={exp.status} />
                  </td>
                  {!isReadOnly && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEditModal(exp)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-[#8EC5F5]/20"
                      >
                        <Edit3 className="h-3.5 w-3.5 inline mr-1 text-[#3478C8]" />
                        Edit
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {filteredExpenses.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                    No expenses match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Expense Modal */}
      <Modal
        isOpen={showExpenseModal}
        onClose={() => setShowExpenseModal(false)}
        title={editingExpense ? `Edit Expense — ${editingExpense.id}` : 'Add Branch Expense'}
        subtitle="New expenses enter the Approvals Queue for verification"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Branch
              </label>
              <select
                value={formData.branch}
                onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              >
                {allowedBranches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Expense Category
              </label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Vendor / Payee Name
              </label>
              <input
                type="text"
                required
                value={formData.vendor}
                onChange={(e) => setFormData({ ...formData, vendor: e.target.value })}
                placeholder="e.g., MSEDCL / PrintCraft"
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Payment Mode
              </label>
              <select
                value={formData.paymentMode}
                onChange={(e) =>
                  setFormData({ ...formData, paymentMode: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              >
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Online">Online</option>
                <option value="Cash">Cash</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Expense Description
            </label>
            <input
              type="text"
              required
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              placeholder="e.g., Classroom AC servicing and filter replacement"
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Amount (₹)
              </label>
              <input
                type="number"
                min="1"
                required
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Expense Date
              </label>
              <input
                type="date"
                required
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
          </div>

          {/* Receipt Upload Preview */}
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Receipt Upload & Preview
            </label>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#8EC5F5] bg-[#F3F6FB] p-4 hover:bg-[#8EC5F5]/15 transition-colors">
              <UploadCloud className="h-6 w-6 text-[#3478C8]" />
              <span className="mt-1 text-xs font-semibold text-[#142B4A]">
                Click to attach bill/invoice (PDF, JPG, PNG)
              </span>
              <span className="mt-0.5 text-[11px] text-slate-500">
                Attached: {formData.receiptName}
              </span>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            {formData.receiptPreviewUrl && (
              <img
                src={formData.receiptPreviewUrl}
                alt="Uploaded receipt preview"
                className="mt-2 h-28 w-full rounded-xl object-contain border border-slate-200 bg-white p-1"
              />
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowExpenseModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              {editingExpense ? 'Update Expense' : 'Submit Expense'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Receipt Preview Modal */}
      <Modal
        isOpen={Boolean(previewReceiptExpense)}
        onClose={() => setPreviewReceiptExpense(null)}
        title="Attached Expense Receipt Preview"
        subtitle={
          previewReceiptExpense
            ? `${previewReceiptExpense.id} • ${previewReceiptExpense.receiptName}`
            : ''
        }
        maxWidth="max-w-md"
      >
        {previewReceiptExpense && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-4 text-xs space-y-2">
              <div className="flex items-center gap-2 text-[#3478C8] font-bold text-sm">
                <FileText className="h-5 w-5" />
                <span>{previewReceiptExpense.receiptName}</span>
              </div>
              <p className="text-slate-600">
                <strong>Vendor:</strong> {previewReceiptExpense.vendor}
              </p>
              <p className="text-slate-600">
                <strong>Category:</strong> {previewReceiptExpense.category} ({previewReceiptExpense.branch})
              </p>
              <p className="text-slate-600">
                <strong>Amount:</strong> {formatCurrency(previewReceiptExpense.amount)} via{' '}
                {previewReceiptExpense.paymentMode}
              </p>
              <p className="text-slate-600">
                <strong>Date:</strong> {formatDate(previewReceiptExpense.date)}
              </p>
            </div>
            {previewReceiptExpense.receiptPreviewUrl && (
              <img
                src={previewReceiptExpense.receiptPreviewUrl}
                alt="Expense Voucher"
                className="max-h-60 w-full rounded-xl object-contain border border-slate-200"
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
