import React, { useState } from 'react';
import { Calculator, Printer, CheckCircle2, Wallet } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import StatusBadge from '../common/StatusBadge';
import Modal from '../common/Modal';

function calculateNetSalary(emp) {
  return (
    Number(emp.basic) +
    Number(emp.allowances) +
    Number(emp.bonuses) -
    Number(emp.deductions) -
    Number(emp.leaveDeduction) -
    Number(emp.salaryAdvance)
  );
}

export default function PayrollModule({
  employees,
  selectedBranch,
  isReadOnly,
  onUpdateSalary,
  onMarkPaid,
}) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [calcEmployee, setCalcEmployee] = useState(null);
  const [slipEmployee, setSlipEmployee] = useState(null);

  const [formValues, setFormValues] = useState({
    basic: 0,
    allowances: 0,
    bonuses: 0,
    deductions: 0,
    leaveDeduction: 0,
    salaryAdvance: 0,
  });

  const filteredEmployees = employees.filter((emp) => {
    const matchesBranch =
      selectedBranch === 'All Branches' || emp.branch === selectedBranch;
    const matchesStatus =
      statusFilter === 'All' || emp.status === statusFilter;
    return matchesBranch && matchesStatus;
  });

  const totalPayroll = filteredEmployees.reduce(
    (sum, emp) => sum + calculateNetSalary(emp),
    0
  );
  const paidCount = filteredEmployees.filter((e) => e.status === 'Paid').length;
  const pendingCount = filteredEmployees.filter((e) => e.status === 'Pending').length;

  const openCalculator = (emp) => {
    setCalcEmployee(emp);
    setFormValues({
      basic: emp.basic,
      allowances: emp.allowances,
      bonuses: emp.bonuses,
      deductions: emp.deductions,
      leaveDeduction: emp.leaveDeduction,
      salaryAdvance: emp.salaryAdvance,
    });
  };

  const handleSaveBreakdown = (e) => {
    e.preventDefault();
    if (!calcEmployee) return;
    onUpdateSalary(calcEmployee.id, formValues);
    setCalcEmployee(null);
  };

  const liveNetSalary = calculateNetSalary(formValues);

  return (
    <div className="space-y-5">
      {/* Payroll Status Tracker Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200/80 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase">
              Total Net Payroll (Nov 2026)
            </p>
            <p className="mt-1 text-2xl font-bold text-[#142B4A]">
              {formatCurrency(totalPayroll)}
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#8EC5F5]/30 text-[#3478C8]">
            <Wallet className="h-5 w-5" />
          </div>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200/80">
          <p className="text-xs font-semibold text-slate-500 uppercase">Salaries Paid</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{paidCount} Staff</p>
          <p className="text-xs text-slate-500">Disbursed via NEFT/Bank Transfer</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200/80">
          <p className="text-xs font-semibold text-slate-500 uppercase">
            Pending Disbursement
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{pendingCount} Staff</p>
          <p className="text-xs text-slate-500">Awaiting payroll release</p>
        </div>
      </div>

      {/* Payroll Table */}
      <div className="rounded-2xl bg-white p-5 shadow-sm border border-slate-200/80">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[#142B4A]">
              Employee Salary & Payroll Register
            </h3>
            <p className="text-xs text-slate-500">
              Basic + Allowances + Bonuses - Deductions - Leave Adjustments - Advances = Net Salary
            </p>
          </div>

          <div className="flex items-center gap-2">
            {['All', 'Paid', 'Pending'].map((status) => (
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
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                <th className="px-4 py-3 rounded-l-lg">Employee</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Gross Earnings</th>
                <th className="px-4 py-3">Total Deductions</th>
                <th className="px-4 py-3">Net Salary</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 rounded-r-lg text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEmployees.map((emp) => {
                const gross = emp.basic + emp.allowances + emp.bonuses;
                const totalDed = emp.deductions + emp.leaveDeduction + emp.salaryAdvance;
                const net = calculateNetSalary(emp);

                return (
                  <tr key={emp.id} className="hover:bg-[#8EC5F5]/10">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#142B4A]">{emp.name}</p>
                      <p className="text-xs text-slate-500">
                        {emp.id} • {emp.designation}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">
                      {emp.branch}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {formatCurrency(gross)}
                    </td>
                    <td className="px-4 py-3 text-rose-700">
                      -{formatCurrency(totalDed)}
                    </td>
                    <td className="px-4 py-3 font-bold text-[#3478C8]">
                      {formatCurrency(net)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={emp.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openCalculator(emp)}
                          className="rounded-lg bg-[#8EC5F5]/25 px-2.5 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-[#8EC5F5]/45"
                        >
                          <Calculator className="h-3.5 w-3.5 inline mr-1 text-[#3478C8]" />
                          Breakdown
                        </button>
                        <button
                          type="button"
                          onClick={() => setSlipEmployee(emp)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-slate-50"
                        >
                          <Printer className="h-3.5 w-3.5 inline mr-1 text-[#3478C8]" />
                          Slip
                        </button>
                        {!isReadOnly && emp.status === 'Pending' && (
                          <button
                            type="button"
                            onClick={() => onMarkPaid(emp.id)}
                            className="rounded-lg bg-[#3478C8] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#142B4A]"
                          >
                            Pay Now
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Salary Breakdown Calculator Modal */}
      <Modal
        isOpen={Boolean(calcEmployee)}
        onClose={() => setCalcEmployee(null)}
        title={calcEmployee ? `Salary Breakdown Calculator — ${calcEmployee.name}` : ''}
        subtitle={
          calcEmployee
            ? `${calcEmployee.designation} • ${calcEmployee.branch} • ${calcEmployee.month}`
            : ''
        }
        maxWidth="max-w-xl"
      >
        {calcEmployee && (
          <form onSubmit={handleSaveBreakdown} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                  Basic Salary (+)
                </label>
                <input
                  type="number"
                  disabled={isReadOnly}
                  value={formValues.basic}
                  onChange={(e) =>
                    setFormValues({ ...formValues, basic: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                  Allowances / HRA (+)
                </label>
                <input
                  type="number"
                  disabled={isReadOnly}
                  value={formValues.allowances}
                  onChange={(e) =>
                    setFormValues({
                      ...formValues,
                      allowances: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                  Performance Bonuses (+)
                </label>
                <input
                  type="number"
                  disabled={isReadOnly}
                  value={formValues.bonuses}
                  onChange={(e) =>
                    setFormValues({
                      ...formValues,
                      bonuses: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-rose-700 mb-1">
                  PF / TDS Deductions (-)
                </label>
                <input
                  type="number"
                  disabled={isReadOnly}
                  value={formValues.deductions}
                  onChange={(e) =>
                    setFormValues({
                      ...formValues,
                      deductions: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-rose-700 mb-1">
                  Leave / Attendance Adjustment (-)
                </label>
                <input
                  type="number"
                  disabled={isReadOnly}
                  value={formValues.leaveDeduction}
                  onChange={(e) =>
                    setFormValues({
                      ...formValues,
                      leaveDeduction: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-rose-700 mb-1">
                  Salary Advance Recovery (-)
                </label>
                <input
                  type="number"
                  disabled={isReadOnly}
                  value={formValues.salaryAdvance}
                  onChange={(e) =>
                    setFormValues({
                      ...formValues,
                      salaryAdvance: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#142B4A] p-4 text-white flex items-center justify-between">
              <div>
                <p className="text-xs text-[#8EC5F5]">Calculated Net Payable Salary</p>
                <p className="text-[11px] text-slate-300">
                  Basic + Allowances + Bonuses − Deductions − Leave − Advances
                </p>
              </div>
              <p className="text-2xl font-bold text-[#8EC5F5]">
                {formatCurrency(liveNetSalary)}
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCalcEmployee(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Close
              </button>
              {!isReadOnly && (
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Save Salary Breakdown
                </button>
              )}
            </div>
          </form>
        )}
      </Modal>

      {/* Printable Salary Slip Modal */}
      <Modal
        isOpen={Boolean(slipEmployee)}
        onClose={() => setSlipEmployee(null)}
        title="Printable Employee Salary Slip"
        subtitle="Streamline Tech Erp Payroll Department"
        maxWidth="max-w-xl"
      >
        {slipEmployee && (
          <div className="printable-document space-y-4">
            <div className="rounded-xl border-2 border-[#142B4A]/20 bg-[#F3F6FB] p-5">
              <div className="flex items-start justify-between border-b border-slate-300 pb-3">
                <div>
                  <h4 className="text-lg font-bold text-[#142B4A]">
                    STREAMLINE TECH ERP
                  </h4>
                  <p className="text-xs text-slate-600">
                    Salary Slip • {slipEmployee.month} • Branch: {slipEmployee.branch}
                  </p>
                </div>
                <StatusBadge status={slipEmployee.status} />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500">Employee Name: </span>
                  <span className="font-bold text-[#142B4A]">{slipEmployee.name}</span>
                </div>
                <div>
                  <span className="text-slate-500">Employee ID: </span>
                  <span className="font-bold text-[#142B4A]">{slipEmployee.id}</span>
                </div>
                <div>
                  <span className="text-slate-500">Designation: </span>
                  <span className="font-semibold text-[#142B4A]">
                    {slipEmployee.designation}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Bank A/C: </span>
                  <span className="font-semibold text-[#142B4A]">
                    {slipEmployee.bankAccount}
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-white p-3 border border-slate-200 space-y-1.5">
                  <p className="font-bold text-[#142B4A] border-b border-slate-100 pb-1">
                    Earnings
                  </p>
                  <div className="flex justify-between">
                    <span>Basic Pay</span>
                    <span className="font-semibold">{formatCurrency(slipEmployee.basic)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Allowances</span>
                    <span className="font-semibold">
                      {formatCurrency(slipEmployee.allowances)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Bonuses</span>
                    <span className="font-semibold">{formatCurrency(slipEmployee.bonuses)}</span>
                  </div>
                </div>

                <div className="rounded-lg bg-white p-3 border border-slate-200 space-y-1.5">
                  <p className="font-bold text-rose-700 border-b border-slate-100 pb-1">
                    Deductions
                  </p>
                  <div className="flex justify-between">
                    <span>PF / TDS</span>
                    <span className="font-semibold">
                      {formatCurrency(slipEmployee.deductions)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Leave Adjustment</span>
                    <span className="font-semibold">
                      {formatCurrency(slipEmployee.leaveDeduction)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Salary Advance</span>
                    <span className="font-semibold">
                      {formatCurrency(slipEmployee.salaryAdvance)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-lg bg-[#142B4A] p-3 text-white flex items-center justify-between">
                <span className="text-xs font-semibold">
                  Net Salary Paid {slipEmployee.paidDate ? `(${formatDate(slipEmployee.paidDate)})` : ''}
                </span>
                <span className="text-lg font-bold text-[#8EC5F5]">
                  {formatCurrency(calculateNetSalary(slipEmployee))}
                </span>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSlipEmployee(null)}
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
                Print Salary Slip
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
