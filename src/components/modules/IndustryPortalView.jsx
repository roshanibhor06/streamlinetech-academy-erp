import React, { useState } from 'react';
import {
  Briefcase,
  FileText,
  Printer,
  CreditCard,
  Plus,
  Users,
} from 'lucide-react';
import { BRANCH_LIST } from '../../data/mockData';
import { formatCurrency, formatDate } from '../../utils/formatters';
import StatusBadge from '../common/StatusBadge';
import Modal from '../common/Modal';

export default function IndustryPortalView({
  corporateInvoices,
  placementDrives,
  activeIndustryTab,
  loggedInUser,
  onPayCorporateInvoice,
  onAddPlacementDrive,
}) {
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showDriveModal, setShowDriveModal] = useState(false);

  const [roleTitle, setRoleTitle] = useState('');
  const [driveBranch, setDriveBranch] = useState('Pune Main');
  const [driveDate, setDriveDate] = useState('2026-12-20');
  const [ctcPackage, setCtcPackage] = useState('6.0 LPA');

  const totalSponsored = corporateInvoices.reduce((s, inv) => s + inv.amount, 0);
  const paidSponsored = corporateInvoices
    .filter((i) => i.status === 'Paid')
    .reduce((s, inv) => s + inv.amount, 0);
  const totalHired = placementDrives.reduce((s, d) => s + d.selected, 0);

  const handleDriveSubmit = (e) => {
    e.preventDefault();
    if (!roleTitle.trim()) return;
    onAddPlacementDrive({
      roleTitle: roleTitle.trim(),
      branch: driveBranch,
      driveDate,
      ctcPackage,
    });
    setRoleTitle('');
    setShowDriveModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Industry Partner Summary Header */}
      <div className="rounded-2xl bg-[#142B4A] p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#8EC5F5] text-[#142B4A]">
              <Briefcase className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold">
                {loggedInUser?.name || 'TechNova Solutions Pvt. Ltd.'}
              </h3>
              <p className="text-xs text-[#8EC5F5]">
                Industry & Corporate Training Partner • {loggedInUser?.email || 'hr@technova.com'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-5 text-right">
            <div>
              <p className="text-[11px] text-slate-300">Total Sponsorships</p>
              <p className="text-base font-bold">{formatCurrency(totalSponsored)}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-300">Paid Invoices</p>
              <p className="text-base font-bold text-[#8EC5F5]">
                {formatCurrency(paidSponsored)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-300">Trainees Hired</p>
              <p className="text-base font-bold text-emerald-300">{totalHired}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tab 1: Corporate Training Invoices & Sponsorships */}
      {activeIndustryTab === 'industry-invoices' && (
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
          <h4 className="text-base font-bold text-[#142B4A] flex items-center gap-2 mb-1">
            <FileText className="h-5 w-5 text-[#3478C8]" />
            Corporate Training & Sponsorship Invoices
          </h4>
          <p className="text-xs text-slate-500 mb-4">
            Manage corporate upskilling invoices, settlements, and GST receipts
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                  <th className="px-4 py-3">Invoice ID</th>
                  <th className="px-4 py-3">Sponsored Program</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {corporateInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#8EC5F5]/10">
                    <td className="px-4 py-3 font-bold text-[#142B4A]">{inv.id}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {inv.program}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{inv.branch}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(inv.dueDate)}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#3478C8]">
                      {formatCurrency(inv.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedInvoice(inv)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
                      >
                        <Printer className="h-3.5 w-3.5 inline mr-1 text-[#3478C8]" />
                        Invoice
                      </button>
                      {inv.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => onPayCorporateInvoice(inv.id)}
                          className="rounded-lg bg-[#3478C8] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#142B4A]"
                        >
                          <CreditCard className="h-3.5 w-3.5 inline mr-1" />
                          Settle Now
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Placement & Apprentice Drives */}
      {activeIndustryTab === 'industry-placements' && (
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h4 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
                <Users className="h-5 w-5 text-[#3478C8]" />
                Campus Placement & Apprentice Drives
              </h4>
              <p className="text-xs text-slate-500">
                Coordinate hiring drives and trainee onboarding across academy branches
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowDriveModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              <Plus className="h-4 w-4" />
              Schedule Hiring Drive
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                  <th className="px-4 py-3">Drive ID</th>
                  <th className="px-4 py-3">Role Title</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Drive Date</th>
                  <th className="px-4 py-3">Shortlisted / Selected</th>
                  <th className="px-4 py-3">CTC Package</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {placementDrives.map((drv) => (
                  <tr key={drv.id}>
                    <td className="px-4 py-3 font-semibold text-[#142B4A]">{drv.id}</td>
                    <td className="px-4 py-3 font-medium">{drv.roleTitle}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{drv.branch}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(drv.driveDate)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#142B4A]">
                      {drv.shortlisted} Shortlisted • {drv.selected} Selected
                    </td>
                    <td className="px-4 py-3 font-bold text-[#3478C8]">
                      {drv.ctcPackage}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={drv.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Corporate Invoice Modal */}
      <Modal
        isOpen={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title="Corporate Training Tax Invoice"
        subtitle={selectedInvoice ? `${selectedInvoice.id} • ${selectedInvoice.branch}` : ''}
        maxWidth="max-w-lg"
      >
        {selectedInvoice && (
          <div className="printable-document space-y-4">
            <div className="rounded-xl border-2 border-[#142B4A]/20 bg-[#F3F6FB] p-5 text-xs space-y-3">
              <div className="flex justify-between border-b border-slate-300 pb-2">
                <div>
                  <h5 className="text-base font-bold text-[#142B4A]">
                    STREAMLINE TECH ERP
                  </h5>
                  <p className="text-slate-600">Corporate Partnerships Billing</p>
                </div>
                <StatusBadge status={selectedInvoice.status} />
              </div>
              <p>
                <strong>Billed To:</strong> {selectedInvoice.company}
              </p>
              <p>
                <strong>Program:</strong> {selectedInvoice.program}
              </p>
              <p>
                <strong>Invoice Date:</strong> {formatDate(selectedInvoice.invoiceDate)} •{' '}
                <strong>Due:</strong> {formatDate(selectedInvoice.dueDate)}
              </p>
              <div className="rounded-lg bg-white p-3 border border-slate-200 flex justify-between text-sm font-bold text-[#3478C8]">
                <span>Total Invoice Amount ({selectedInvoice.mode})</span>
                <span>{formatCurrency(selectedInvoice.amount)}</span>
              </div>
            </div>
            <div className="no-print flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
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
                Print Invoice
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Schedule Placement Drive Modal */}
      <Modal
        isOpen={showDriveModal}
        onClose={() => setShowDriveModal(false)}
        title="Schedule New Placement / Apprentice Drive"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleDriveSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Job Role / Apprentice Title
            </label>
            <input
              type="text"
              required
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="e.g., Associate Data Analyst"
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Target Branch
              </label>
              <select
                value={driveBranch}
                onChange={(e) => setDriveBranch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
              >
                {BRANCH_LIST.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                CTC / Stipend
              </label>
              <input
                type="text"
                required
                value={ctcPackage}
                onChange={(e) => setCtcPackage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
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
              value={driveDate}
              onChange={(e) => setDriveDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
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
