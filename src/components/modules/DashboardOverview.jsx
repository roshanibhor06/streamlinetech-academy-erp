import React from 'react';
import {
  IndianRupee,
  Clock,
  Users,
  Receipt,
  AlertTriangle,
  CalendarClock,
} from 'lucide-react';
import { BRANCH_LIST, MONTHLY_FINANCIAL_TREND } from '../../data/mockData';
import { formatCurrency, formatDate } from '../../utils/formatters';
import StatusBadge from '../common/StatusBadge';

export default function DashboardOverview({
  students,
  employees,
  expenses,
  transactions,
  approvals,
  caData,
  selectedBranch,
  availableBranches,
  isReadOnly,
  onNavigate,
}) {
  const matchesBranch = (branch) =>
    selectedBranch === 'All Branches' || branch === selectedBranch;

  const filteredStudents = students.filter((s) => matchesBranch(s.branch));
  const filteredEmployees = employees.filter((e) => matchesBranch(e.branch));
  const filteredExpenses = expenses.filter((ex) => matchesBranch(ex.branch));
  const filteredTransactions = transactions.filter((t) => matchesBranch(t.branch));
  const pendingApprovals = approvals.filter(
    (a) =>
      a.status === 'Pending' &&
      (selectedBranch === 'All Branches' ||
        a.branch === 'All Branches' ||
        a.branch === selectedBranch)
  );

  // KPI calculations
  const totalFeesCollected = filteredStudents.reduce((sum, s) => sum + s.paidAmount, 0);
  const pendingAndOverdueFees = filteredStudents.reduce(
    (sum, s) => sum + Math.max(0, s.totalFee - s.concession - s.paidAmount),
    0
  );
  const totalSalaryExpenses = filteredEmployees.reduce(
    (sum, emp) =>
      sum +
      (emp.basic +
        emp.allowances +
        emp.bonuses -
        emp.deductions -
        emp.leaveDeduction -
        emp.salaryAdvance),
    0
  );
  const totalBranchExpenses = filteredExpenses
    .filter((e) => e.status !== 'Rejected')
    .reduce((sum, e) => sum + e.amount, 0);

  const allowedBranches =
    Array.isArray(availableBranches) && availableBranches.length > 0
      ? availableBranches
      : BRANCH_LIST;

  const visibleBranches =
    selectedBranch === 'All Branches' ? allowedBranches : [selectedBranch];

  const branchSummaryRows = visibleBranches.map((branchName) => {
    const bStudents = students.filter((s) => s.branch === branchName);
    const bEmployees = employees.filter((e) => e.branch === branchName);
    const bExpenses = expenses.filter(
      (e) => e.branch === branchName && e.status !== 'Rejected'
    );

    const feesCollected = bStudents.reduce((sum, s) => sum + s.paidAmount, 0);
    const feesPending = bStudents.reduce(
      (sum, s) => sum + Math.max(0, s.totalFee - s.concession - s.paidAmount),
      0
    );
    const salaryOutflow = bEmployees.reduce(
      (sum, emp) =>
        sum +
        (emp.basic +
          emp.allowances +
          emp.bonuses -
          emp.deductions -
          emp.leaveDeduction -
          emp.salaryAdvance),
      0
    );
    const branchExpense = bExpenses.reduce((sum, e) => sum + e.amount, 0);

    return {
      branchName,
      feesCollected,
      feesPending,
      salaryOutflow,
      branchExpense,
      netBalance: feesCollected - (salaryOutflow + branchExpense),
    };
  });

  const upcomingInstallments = filteredStudents
    .flatMap((student) =>
      student.installments
        .filter((inst) => inst.status === 'Pending' || inst.status === 'Overdue')
        .map((inst) => ({
          studentId: student.id,
          studentName: student.name,
          branch: student.branch,
          label: inst.label,
          amount: inst.amount,
          dueDate: inst.dueDate,
          status: inst.status,
        }))
    )
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 4);

  const overdueStudentsCount = filteredStudents.filter(
    (s) => s.status === 'Overdue'
  ).length;
  const duplicateTxCount = filteredTransactions.filter(
    (t) => t.status === 'Flagged Duplicate'
  ).length;

  const maxChartVal = Math.max(
    ...MONTHLY_FINANCIAL_TREND.map((item) => Math.max(item.income, item.expenditure))
  );

  const kpiCards = [
    {
      label: 'Total Fees Collected',
      value: formatCurrency(totalFeesCollected),
      icon: IndianRupee,
    },
    {
      label: 'Pending & Overdue Fees',
      value: formatCurrency(pendingAndOverdueFees),
      icon: Clock,
    },
    {
      label: 'Total Salary Expenses',
      value: formatCurrency(totalSalaryExpenses),
      icon: Users,
    },
    {
      label: 'Total Branch Expenses',
      value: formatCurrency(totalBranchExpenses),
      icon: Receipt,
    },
  ];

  return (
    <div className="space-y-5">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200/80 flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <p className="mt-1.5 text-2xl font-bold text-[#142B4A]">{card.value}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8EC5F5]/30 text-[#3478C8]">
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Chart + Compact Action & Approvals Panel */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Monthly Income vs Expenditure */}
        <div className="xl:col-span-2 rounded-2xl bg-white p-5 shadow-xs border border-slate-200/80">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-bold text-[#142B4A]">
              Monthly Income vs. Expenditure
            </h3>
            <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#3478C8]" />
                Income
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#8EC5F5]" />
                Expenditure
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-3 items-end h-52 border-b border-slate-100 pb-3">
            {MONTHLY_FINANCIAL_TREND.map((item) => {
              const incomePct = Math.round((item.income / maxChartVal) * 100);
              const expPct = Math.round((item.expenditure / maxChartVal) * 100);

              return (
                <div
                  key={item.month}
                  className="flex flex-col items-center h-full justify-end"
                >
                  <div className="flex items-end gap-1.5 w-full justify-center h-40">
                    <div
                      title={`Income: ${formatCurrency(item.income)}`}
                      style={{ height: `${incomePct}%` }}
                      className="w-4 sm:w-6 rounded-t-md bg-[#3478C8]"
                    />
                    <div
                      title={`Expenditure: ${formatCurrency(item.expenditure)}`}
                      style={{ height: `${expPct}%` }}
                      className="w-4 sm:w-6 rounded-t-md bg-[#8EC5F5]"
                    />
                  </div>
                  <span className="mt-2 text-xs font-semibold text-[#142B4A]">
                    {item.month}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Compact Pending Approvals, CA Status & Alerts */}
        <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200/80 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs text-slate-500">
                  CA Report ({caData.currentPeriod})
                </p>
                <p className="text-xs font-semibold text-[#142B4A] mt-0.5">
                  {caData.profile.name}
                </p>
              </div>
              <StatusBadge status={caData.deliveryStatus} />
            </div>

            {/* Compact Alerts Row */}
            {(overdueStudentsCount > 0 || duplicateTxCount > 0) && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  {overdueStudentsCount} overdue accounts
                  {duplicateTxCount > 0 ? ` • ${duplicateTxCount} duplicate flag` : ''}
                </span>
              </div>
            )}

            {/* Pending Approvals List */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-[#142B4A]">
                  Pending Approvals
                </h3>
                <span className="rounded-full bg-[#8EC5F5]/40 px-2 py-0.5 text-xs font-bold text-[#142B4A]">
                  {pendingApprovals.length}
                </span>
              </div>
              <div className="space-y-2">
                {pendingApprovals.slice(0, 3).map((apr) => (
                  <div
                    key={apr.id}
                    className="flex items-center justify-between rounded-xl bg-[#F3F6FB] px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[#142B4A] truncate pr-2">
                      {apr.title}
                    </span>
                    <span className="font-bold text-[#3478C8] whitespace-nowrap">
                      {formatCurrency(apr.amount)}
                    </span>
                  </div>
                ))}
                {pendingApprovals.length === 0 && (
                  <p className="text-xs text-slate-500">No pending approvals.</p>
                )}
              </div>
            </div>
          </div>

          {!isReadOnly && (
            <button
              type="button"
              onClick={() => onNavigate('approvals-ca')}
              className="w-full rounded-xl bg-[#3478C8] py-2 text-xs font-semibold text-white hover:bg-[#142B4A] transition-colors"
            >
              Review Approvals & CA Filing
            </button>
          )}
        </div>
      </div>

      {/* Branch-wise Financial Summary Table */}
      <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200/80">
        <h3 className="text-sm font-bold text-[#142B4A] mb-3">
          Branch-wise Financial Summary
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                <th className="px-4 py-2.5 rounded-l-lg">Branch</th>
                <th className="px-4 py-2.5">Fees Collected</th>
                <th className="px-4 py-2.5">Pending Fees</th>
                <th className="px-4 py-2.5">Salary Expense</th>
                <th className="px-4 py-2.5">Branch Expense</th>
                <th className="px-4 py-2.5 rounded-r-lg">Net Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {branchSummaryRows.map((row) => (
                <tr key={row.branchName} className="hover:bg-[#8EC5F5]/10">
                  <td className="px-4 py-3 font-semibold text-[#142B4A]">
                    {row.branchName}
                  </td>
                  <td className="px-4 py-3 font-medium text-emerald-700">
                    {formatCurrency(row.feesCollected)}
                  </td>
                  <td className="px-4 py-3 font-medium text-amber-700">
                    {formatCurrency(row.feesPending)}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {formatCurrency(row.salaryOutflow)}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {formatCurrency(row.branchExpense)}
                  </td>
                  <td
                    className={`px-4 py-3 font-bold ${
                      row.netBalance >= 0 ? 'text-[#3478C8]' : 'text-rose-600'
                    }`}
                  >
                    {formatCurrency(row.netBalance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Transactions & Upcoming Fee Due Dates */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200/80">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#142B4A]">Recent Transactions</h3>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-[#3478C8] hover:underline"
            >
              View All →
            </button>
          </div>
          <div className="space-y-2">
            {filteredTransactions.slice(0, 4).map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5"
              >
                <div>
                  <p className="text-xs font-semibold text-[#142B4A]">{tx.party}</p>
                  <p className="text-[11px] text-slate-500">
                    {tx.mode} • {formatDate(tx.date)}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`text-xs font-bold ${
                      tx.type === 'Fee' ? 'text-emerald-700' : 'text-[#142B4A]'
                    }`}
                  >
                    {tx.type === 'Fee' ? '+' : '-'}
                    {formatCurrency(tx.amount)}
                  </p>
                  <StatusBadge status={tx.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-xs border border-slate-200/80">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#142B4A] flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#3478C8]" />
              Upcoming Fee Due Dates
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('student-fees')}
              className="text-xs font-semibold text-[#3478C8] hover:underline"
            >
              Manage Fees →
            </button>
          </div>
          <div className="space-y-2">
            {upcomingInstallments.map((inst) => (
              <div
                key={`${inst.studentId}-${inst.label}`}
                className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5"
              >
                <div>
                  <p className="text-xs font-semibold text-[#142B4A]">
                    {inst.studentName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {inst.branch} • Due {formatDate(inst.dueDate)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-[#142B4A]">
                    {formatCurrency(inst.amount)}
                  </p>
                  <StatusBadge status={inst.status} />
                </div>
              </div>
            ))}
            {upcomingInstallments.length === 0 && (
              <p className="text-xs text-slate-500 py-4 text-center">
                No pending installments.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
