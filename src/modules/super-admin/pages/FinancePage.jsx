import { useEffect, useState } from 'react';
import { apiRequest } from '../../../utils/apiClient';

const inr = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

export default function FinancePage({ branchId, branchName }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    apiRequest(`/api/finance/dashboard?branch_id=${encodeURIComponent(branchId)}`)
      .then((response) => !cancelled && setData(response))
      .catch((requestError) => !cancelled && setError(requestError.message))
    return () => {
      cancelled = true;
    };
  }, [branchId]);

  if (error) return <p className="text-sm font-medium text-rose-600">{error}</p>;
  if (!data) return <p className="text-sm text-slate-500">Loading finance data...</p>;

  const kpis = [
    ['Fees collected', inr(data.kpis.total_fees_collected)],
    ['Pending fees', inr(data.kpis.pending_and_overdue_fees)],
    ['Overdue accounts', Number(data.kpis.overdue_accounts_count || 0).toLocaleString('en-IN')],
    ['Salary expenses', inr(data.kpis.total_salary_expenses)],
    ['Branch expenses', inr(data.kpis.total_branch_expenses)],
  ];

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-500">
        Accountant finance records for {branchName}, shown in the Super Admin view.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-[#142B4A]">{value}</p>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="p-5 pb-3">
          <h2 className="text-lg font-semibold text-[#142B4A]">Recent transactions</h2>
        </div>
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="bg-[#F3F6FB] text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {['Date', 'Transaction', 'Type', 'Payment mode', 'Amount', 'Status'].map((column) => (
                <th key={column} className="px-5 py-3">{column}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {(data.recent_transactions || []).map((transaction) => (
              <tr key={transaction.id} className="hover:bg-[#F3F6FB]/60">
                <td className="px-5 py-3 text-slate-600">{transaction.txn_date}</td>
                <td className="px-5 py-3">
                  <p className="font-semibold text-[#142B4A]">{transaction.txn_code}</p>
                  <p className="text-xs text-slate-500">{transaction.party_name}</p>
                </td>
                <td className="px-5 py-3 text-slate-600">{transaction.txn_type}</td>
                <td className="px-5 py-3 text-slate-600">{transaction.payment_mode}</td>
                <td className="px-5 py-3 font-semibold text-[#142B4A]">{inr(transaction.amount)}</td>
                <td className="px-5 py-3 text-slate-600">{transaction.status}</td>
              </tr>
            ))}
            {(data.recent_transactions || []).length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                  No transactions recorded for this branch.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="p-5 pb-3">
          <h2 className="text-lg font-semibold text-[#142B4A]">Upcoming installments</h2>
        </div>
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="bg-[#F3F6FB] text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {['Student', 'Installment', 'Due date', 'Amount', 'Status'].map((column) => (
                <th key={column} className="px-5 py-3">{column}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {(data.upcoming_installments || []).map((installment) => (
              <tr key={installment.id}>
                <td className="px-5 py-3 font-semibold text-[#142B4A]">{installment.student_name}</td>
                <td className="px-5 py-3 text-slate-600">{installment.label}</td>
                <td className="px-5 py-3 text-slate-600">{installment.due_date}</td>
                <td className="px-5 py-3 font-semibold text-[#142B4A]">{inr(installment.amount)}</td>
                <td className="px-5 py-3 text-slate-600">{installment.status}</td>
              </tr>
            ))}
            {(data.upcoming_installments || []).length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                  No upcoming installments for this branch.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
