import React, { useState } from 'react';
import { PieChart, AlertTriangle, PlusCircle } from 'lucide-react';
import { BRANCH_LIST } from '../../data/mockData';
import { formatCurrency } from '../../utils/formatters';
import Modal from '../common/Modal';

export default function BudgetModule({
  budgets,
  selectedBranch,
  isReadOnly,
  onSubmitRevisionRequest,
}) {
  const [periodMode, setPeriodMode] = useState('Monthly'); // Monthly | Yearly
  const [showRevisionModal, setShowRevisionModal] = useState(false);

  const [revBranch, setRevBranch] = useState('Pune Main');
  const [revCategory, setRevCategory] = useState('Infrastructure');
  const [revAmount, setRevAmount] = useState('15000');
  const [revReason, setRevReason] = useState('');

  const multiplier = periodMode === 'Yearly' ? 12 : 1;

  const visibleBudgets = budgets.filter(
    (b) => selectedBranch === 'All Branches' || b.branch === selectedBranch
  );

  // Collect all category overrun alerts (>= 85%)
  const overrunAlerts = visibleBudgets.flatMap((branchBudget) =>
    branchBudget.monthlyCategories
      .map((cat) => {
        const pct = Math.round((cat.actual / cat.budget) * 100);
        return { branch: branchBudget.branch, ...cat, pct };
      })
      .filter((item) => item.pct >= 85)
  );

  const handleRevisionSubmit = (e) => {
    e.preventDefault();
    const extra = Number(revAmount) || 0;
    if (extra <= 0) return;

    onSubmitRevisionRequest({
      branch: revBranch,
      category: revCategory,
      requestedIncrease: extra,
      reason: revReason || 'Operational expansion adjustment',
    });
    setShowRevisionModal(false);
    setRevReason('');
  };

  return (
    <div className="space-y-6">
      {/* Top Controls & Monthly/Yearly Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm border border-slate-200/80">
        <div>
          <h3 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
            <PieChart className="h-5 w-5 text-[#3478C8]" />
            Branch Budget & Financial Planning ({periodMode} View)
          </h3>
          <p className="text-xs text-slate-500">
            Monitor branch budget utilization, category caps, and overrun warnings
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-[#F3F6FB] p-1 border border-slate-200">
            {['Monthly', 'Yearly'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPeriodMode(mode)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  periodMode === mode
                    ? 'bg-[#3478C8] text-white shadow-sm'
                    : 'text-[#142B4A] hover:bg-[#8EC5F5]/25'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {!isReadOnly && (
            <button
              type="button"
              onClick={() => setShowRevisionModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3478C8] transition-colors"
            >
              <PlusCircle className="h-4 w-4 text-[#8EC5F5]" />
              Request Budget Revision
            </button>
          )}
        </div>
      </div>

      {/* Category-wise Limit Alerts */}
      {overrunAlerts.length > 0 && (
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-amber-200">
          <h4 className="text-sm font-bold text-[#142B4A] flex items-center gap-2 mb-3">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            Category-wise Budget Limit Alerts ({overrunAlerts.length})
          </h4>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {overrunAlerts.map((alert) => {
              const isOver = alert.pct > 100;
              return (
                <div
                  key={`${alert.branch}-${alert.category}`}
                  className={`rounded-xl border p-3 text-xs ${
                    isOver
                      ? 'border-rose-200 bg-rose-50 text-rose-900'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      {alert.branch} — {alert.category}
                    </span>
                    <span>{alert.pct}% Used</span>
                  </div>
                  <p className="mt-1">
                    Spend: {formatCurrency(alert.actual * multiplier)} / Cap:{' '}
                    {formatCurrency(alert.budget * multiplier)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Branch Budget Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {visibleBudgets.map((b) => {
          const totalBudget =
            periodMode === 'Yearly' ? b.yearlyBudget : b.monthlyBudget;
          const totalActual =
            b.monthlyCategories.reduce((sum, c) => sum + c.actual, 0) * multiplier;
          const remaining = totalBudget - totalActual;
          const pct = Math.min(100, Math.round((totalActual / totalBudget) * 100));

          return (
            <div
              key={b.id}
              className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="text-base font-bold text-[#142B4A]">{b.branch}</h4>
                  <span className="rounded-full bg-[#8EC5F5]/30 px-2.5 py-0.5 text-xs font-bold text-[#142B4A]">
                    {pct}% Utilized
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F3F6FB] p-3 text-xs">
                  <div>
                    <p className="text-slate-500">Allocated</p>
                    <p className="font-bold text-[#142B4A]">
                      {formatCurrency(totalBudget)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Actual Spend</p>
                    <p className="font-bold text-[#3478C8]">
                      {formatCurrency(totalActual)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Remaining</p>
                    <p
                      className={`font-bold ${
                        remaining >= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {formatCurrency(remaining)}
                    </p>
                  </div>
                </div>

                {/* Overall Progress Bar (Ice Blue track + Blue fill) */}
                <div className="mt-3 h-3 w-full rounded-full bg-[#8EC5F5]/35 overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className="h-full rounded-full bg-[#3478C8] transition-all"
                  />
                </div>

                {/* Category Breakdown */}
                <div className="mt-5 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Category-wise Breakdown
                  </p>
                  {b.monthlyCategories.map((cat) => {
                    const catBudget = cat.budget * multiplier;
                    const catActual = cat.actual * multiplier;
                    const catPct = Math.round((catActual / catBudget) * 100);
                    const isOver = catPct > 100;

                    return (
                      <div key={cat.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#142B4A]">
                            {cat.category}
                          </span>
                          <span
                            className={`font-semibold ${
                              isOver ? 'text-rose-600' : 'text-slate-600'
                            }`}
                          >
                            {formatCurrency(catActual)} / {formatCurrency(catBudget)} (
                            {catPct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#8EC5F5]/30 overflow-hidden">
                          <div
                            style={{ width: `${Math.min(100, catPct)}%` }}
                            className={`h-full rounded-full ${
                              isOver ? 'bg-rose-500' : 'bg-[#3478C8]'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Budget Revision Request Modal */}
      <Modal
        isOpen={showRevisionModal}
        onClose={() => setShowRevisionModal(false)}
        title="Submit Budget Revision Request"
        subtitle="Creates a pending approval item for Super Admin & Accountant review"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleRevisionSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                Target Branch
              </label>
              <select
                value={revBranch}
                onChange={(e) => setRevBranch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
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
                Budget Category
              </label>
              <select
                value={revCategory}
                onChange={(e) => setRevCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
              >
                <option value="Infrastructure">Infrastructure</option>
                <option value="Payroll & Trainers">Payroll & Trainers</option>
                <option value="Marketing">Marketing</option>
                <option value="Utilities & Internet">Utilities & Internet</option>
                <option value="Stationery">Stationery</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Additional Budget Requested (₹)
            </label>
            <input
              type="number"
              min="1000"
              required
              value={revAmount}
              onChange={(e) => setRevAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B4A] mb-1">
              Business Justification
            </label>
            <textarea
              rows={3}
              required
              value={revReason}
              onChange={(e) => setRevReason(e.target.value)}
              placeholder="Explain why additional allocation is needed..."
              className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowRevisionModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
            >
              Submit Revision Request
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
