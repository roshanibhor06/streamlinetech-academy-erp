import React, { useState } from 'react';
import {
  BarChart3,
  GraduationCap,
  Users,
  Building2,
  PieChart,
  Download,
  FileSpreadsheet,
} from 'lucide-react';
import { BRANCH_LIST, MONTHLY_FINANCIAL_TREND } from '../../data/mockData';
import { formatCurrency, exportRowsToCSV } from '../../utils/formatters';
import StatusBadge from '../common/StatusBadge';

const REPORT_TYPES = [
  {
    id: 'financial',
    title: 'Daily / Monthly / Yearly Financial Report',
    desc: 'Period-wise fee revenue vs. operational & payroll expenditure.',
    icon: BarChart3,
  },
  {
    id: 'fee-overdue',
    title: 'Fee Collection & Overdue Report',
    desc: 'Student-level fee realization, concessions, and overdue aging.',
    icon: GraduationCap,
  },
  {
    id: 'payroll',
    title: 'Payroll Report',
    desc: 'Branch-wise staff earnings, deductions, advances, and net payout.',
    icon: Users,
  },
  {
    id: 'branch-pnl',
    title: 'Branch P&L Summary',
    desc: 'Profit & loss statement comparing Pune Main, Mumbai, and Bangalore.',
    icon: Building2,
  },
  {
    id: 'budget-util',
    title: 'Budget Utilization',
    desc: 'Allocated vs. actual spend and variance across all branches.',
    icon: PieChart,
  },
];

export default function ReportsModule({
  students,
  employees,
  expenses,
  budgets,
  selectedBranch,
  isReadOnly,
  onNotify,
}) {
  const [activeReport, setActiveReport] = useState('financial');
  const [periodGranularity, setPeriodGranularity] = useState('Monthly');

  const matchesBranch = (branch) =>
    selectedBranch === 'All Branches' || branch === selectedBranch;

  const filteredStudents = students.filter((s) => matchesBranch(s.branch));
  const filteredEmployees = employees.filter((e) => matchesBranch(e.branch));
  const filteredBudgets = budgets.filter((b) => matchesBranch(b.branch));

  const visibleBranches =
    selectedBranch === 'All Branches' ? BRANCH_LIST : [selectedBranch];

  const getReportTableData = () => {
    if (activeReport === 'financial') {
      const factor =
        periodGranularity === 'Yearly' ? 12 : periodGranularity === 'Daily' ? 0.04 : 1;
      return {
        headers: ['Period', 'Fee Income', 'Total Expenditure', 'Net Surplus', 'Margin %'],
        rows: MONTHLY_FINANCIAL_TREND.map((m) => {
          const inc = Math.round(m.income * factor);
          const exp = Math.round(m.expenditure * factor);
          const net = inc - exp;
          const margin = inc > 0 ? Math.round((net / inc) * 100) : 0;
          return [
            `${m.month} (${periodGranularity})`,
            formatCurrency(inc),
            formatCurrency(exp),
            formatCurrency(net),
            `${margin}%`,
          ];
        }),
      };
    }

    if (activeReport === 'fee-overdue') {
      return {
        headers: ['Student ID', 'Student Name', 'Branch', 'Net Fee', 'Paid', 'Overdue / Balance', 'Status'],
        rows: filteredStudents.map((s) => {
          const net = s.totalFee - s.concession;
          const bal = Math.max(0, net - s.paidAmount);
          return [
            s.id,
            s.name,
            s.branch,
            formatCurrency(net),
            formatCurrency(s.paidAmount),
            formatCurrency(bal),
            s.status,
          ];
        }),
      };
    }

    if (activeReport === 'payroll') {
      return {
        headers: ['Emp ID', 'Employee', 'Branch', 'Gross Pay', 'Total Deductions', 'Net Salary', 'Status'],
        rows: filteredEmployees.map((emp) => {
          const gross = emp.basic + emp.allowances + emp.bonuses;
          const ded = emp.deductions + emp.leaveDeduction + emp.salaryAdvance;
          return [
            emp.id,
            emp.name,
            emp.branch,
            formatCurrency(gross),
            formatCurrency(ded),
            formatCurrency(gross - ded),
            emp.status,
          ];
        }),
      };
    }

    if (activeReport === 'branch-pnl') {
      return {
        headers: ['Branch', 'Fee Revenue', 'Payroll Cost', 'Branch Expenses', 'Net P&L'],
        rows: visibleBranches.map((branchName) => {
          const rev = students
            .filter((s) => s.branch === branchName)
            .reduce((sum, s) => sum + s.paidAmount, 0);
          const pay = employees
            .filter((e) => e.branch === branchName)
            .reduce(
              (sum, e) =>
                sum +
                (e.basic +
                  e.allowances +
                  e.bonuses -
                  e.deductions -
                  e.leaveDeduction -
                  e.salaryAdvance),
              0
            );
          const exp = expenses
            .filter((x) => x.branch === branchName && x.status !== 'Rejected')
            .reduce((sum, x) => sum + x.amount, 0);
          return [
            branchName,
            formatCurrency(rev),
            formatCurrency(pay),
            formatCurrency(exp),
            formatCurrency(rev - (pay + exp)),
          ];
        }),
      };
    }

    // budget-util
    return {
      headers: ['Branch', 'Monthly Budget', 'Actual Spend', 'Remaining', 'Utilization %'],
      rows: filteredBudgets.map((b) => {
        const actual = b.monthlyCategories.reduce((sum, c) => sum + c.actual, 0);
        const rem = b.monthlyBudget - actual;
        const pct = Math.round((actual / b.monthlyBudget) * 100);
        return [
          b.branch,
          formatCurrency(b.monthlyBudget),
          formatCurrency(actual),
          formatCurrency(rem),
          `${pct}%`,
        ];
      }),
    };
  };

  const tableData = getReportTableData();
  const currentMeta = REPORT_TYPES.find((r) => r.id === activeReport);

  return (
    <div className="space-y-6">
      {/* 5 Report Generator Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {REPORT_TYPES.map((rep) => {
          const Icon = rep.icon;
          const isSelected = activeReport === rep.id;

          return (
            <button
              key={rep.id}
              type="button"
              onClick={() => setActiveReport(rep.id)}
              className={`text-left rounded-2xl p-4 border transition-all ${
                isSelected
                  ? 'bg-[#142B4A] text-white border-[#142B4A] shadow-md'
                  : 'bg-white text-[#142B4A] border-slate-200/80 hover:border-[#8EC5F5]'
              }`}
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                  isSelected
                    ? 'bg-[#8EC5F5] text-[#142B4A]'
                    : 'bg-[#8EC5F5]/30 text-[#3478C8]'
                }`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <h4 className="mt-3 text-sm font-bold leading-snug">{rep.title}</h4>
              <p
                className={`mt-1 text-xs leading-relaxed ${
                  isSelected ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {rep.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Interactive Report Preview Table */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[#142B4A]">
              Report Preview: {currentMeta?.title}
            </h3>
            <p className="text-xs text-slate-500">
              Filtered by: {selectedBranch} • Live calculation from current ERP state
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeReport === 'financial' && (
              <div className="inline-flex rounded-xl bg-[#F3F6FB] p-1 border border-slate-200">
                {['Daily', 'Monthly', 'Yearly'].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setPeriodGranularity(g)}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                      periodGranularity === g
                        ? 'bg-[#3478C8] text-white'
                        : 'text-[#142B4A]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}

            {!isReadOnly && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    exportRowsToCSV(
                      `${activeReport}-report.csv`,
                      tableData.headers,
                      tableData.rows
                    );
                    onNotify(`${currentMeta?.title} exported to Excel/CSV!`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#3478C8] bg-white px-3.5 py-2 text-xs font-semibold text-[#3478C8] hover:bg-[#8EC5F5]/20"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Export Excel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onNotify(
                      `${currentMeta?.title} PDF generated & ready for download!`,
                      'info'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
                >
                  <Download className="h-4 w-4" />
                  Export PDF
                </button>
              </>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                {tableData.headers.map((h) => (
                  <th key={h} className="px-4 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tableData.rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-[#8EC5F5]/10">
                  {row.map((cell, cIdx) => {
                    const isStatusCol =
                      tableData.headers[cIdx] === 'Status' && typeof cell === 'string';
                    return (
                      <td
                        key={cIdx}
                        className={`px-4 py-3 ${
                          cIdx === 0 ? 'font-semibold text-[#142B4A]' : 'text-slate-700'
                        }`}
                      >
                        {isStatusCol ? <StatusBadge status={cell} /> : cell}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
