import React, { useState } from 'react';
import {
  Search,
  Download,
  FileSpreadsheet,
  AlertTriangle,
  ArrowLeftRight,
} from 'lucide-react';
import { formatCurrency, formatDate, exportRowsToCSV } from '../../utils/formatters';
import StatusBadge from '../common/StatusBadge';

export default function TransactionModule({
  transactions,
  selectedBranch,
  isReadOnly,
  onNotify,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [modeFilter, setModeFilter] = useState('All');

  // Detect duplicate Ref IDs dynamically across all transactions
  const refCounts = transactions.reduce((acc, tx) => {
    acc[tx.refId] = (acc[tx.refId] || 0) + 1;
    return acc;
  }, {});

  const filteredTransactions = transactions.filter((tx) => {
    const matchesBranch =
      selectedBranch === 'All Branches' || tx.branch === selectedBranch;
    const matchesType = typeFilter === 'All' || tx.type === typeFilter;
    const matchesMode = modeFilter === 'All' || tx.mode === modeFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      tx.id.toLowerCase().includes(q) ||
      tx.party.toLowerCase().includes(q) ||
      tx.refId.toLowerCase().includes(q);
    return matchesBranch && matchesType && matchesMode && matchesSearch;
  });

  const duplicateTransactions = filteredTransactions.filter(
    (tx) => refCounts[tx.refId] > 1 || tx.status === 'Flagged Duplicate'
  );

  const handleExportCSV = () => {
    exportRowsToCSV(
      'academy-transactions-ledger.csv',
      ['Transaction ID', 'Date', 'Type', 'Party', 'Branch', 'Mode', 'Reference ID', 'Amount', 'Status'],
      filteredTransactions.map((tx) => [
        tx.id,
        tx.date,
        tx.type,
        tx.party,
        tx.branch,
        tx.mode,
        tx.refId,
        tx.amount,
        tx.status,
      ])
    );
    onNotify('Transaction Ledger exported to CSV successfully.');
  };

  const handleExportPDF = () => {
    onNotify('PDF Ledger statement prepared for download (Simulated Export).', 'info');
  };

  return (
    <div className="space-y-5">
      {/* Duplicate-Entry Warning Check Banner */}
      {duplicateTransactions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-rose-900">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
            <div className="text-xs sm:text-sm">
              <p className="font-bold">
                Duplicate-Entry Warning Detected ({duplicateTransactions.length} entries)
              </p>
              <p className="text-rose-700">
                Matching Reference ID detected:{' '}
                <span className="font-mono font-semibold">
                  {duplicateTransactions[0].refId}
                </span>{' '}
                ({duplicateTransactions[0].party} •{' '}
                {formatCurrency(duplicateTransactions[0].amount)}). Verify before CA export.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200/80">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Transaction ID, Party Name, or Reference ID..."
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] py-2 pl-9 pr-4 text-sm text-[#142B4A] focus:border-[#3478C8] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
            >
              <option value="All">All Types</option>
              <option value="Fee">Fee Income</option>
              <option value="Salary">Salary</option>
              <option value="Expense">Expense</option>
            </select>

            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
            >
              <option value="All">All Modes</option>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Online">Online</option>
            </select>

            {!isReadOnly && (
              <>
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#3478C8] bg-white px-3 py-2 text-xs font-semibold text-[#3478C8] hover:bg-[#8EC5F5]/20"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={handleExportPDF}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
                >
                  <Download className="h-4 w-4" />
                  Export PDF
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Centralized Ledger Table */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-[#3478C8]" />
              Centralized Transaction & Payment Ledger ({filteredTransactions.length})
            </h3>
            <p className="text-xs text-slate-500">
              Unified feed of student fee receipts, payroll disbursements, and branch expenses
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                <th className="px-4 py-3 rounded-l-lg">TXN ID & Date</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Party / Particulars</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Payment Mode</th>
                <th className="px-4 py-3">Reference ID</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3 rounded-r-lg">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.map((tx) => {
                const isDup =
                  refCounts[tx.refId] > 1 || tx.status === 'Flagged Duplicate';

                return (
                  <tr
                    key={tx.id}
                    className={isDup ? 'bg-rose-50/50' : 'hover:bg-[#8EC5F5]/10'}
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#142B4A]">{tx.id}</p>
                      <p className="text-xs text-slate-500">{formatDate(tx.date)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          tx.type === 'Fee'
                            ? 'bg-emerald-50 text-emerald-700'
                            : tx.type === 'Salary'
                            ? 'bg-[#8EC5F5]/30 text-[#142B4A]'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {tx.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{tx.party}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{tx.branch}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-[#8EC5F5] bg-[#8EC5F5]/20 px-2.5 py-0.5 text-xs font-semibold text-[#142B4A]">
                        {tx.mode}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {tx.refId}
                      {isDup && (
                        <span className="ml-1.5 inline-flex items-center text-[10px] font-sans font-bold text-rose-600">
                          (DUP)
                        </span>
                      )}
                    </td>
                    <td
                      className={`px-4 py-3 font-bold ${
                        tx.type === 'Fee' ? 'text-emerald-700' : 'text-[#142B4A]'
                      }`}
                    >
                      {tx.type === 'Fee' ? '+' : '-'}
                      {formatCurrency(tx.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={isDup ? 'Flagged Duplicate' : tx.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
