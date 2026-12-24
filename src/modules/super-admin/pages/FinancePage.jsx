import { useEffect, useState } from 'react';
import DashboardOverview from '../../../components/modules/DashboardOverview';
import {
  BRANCH_LIST,
  INITIAL_APPROVALS,
  INITIAL_CA_DATA,
  INITIAL_EMPLOYEES,
  INITIAL_EXPENSES,
  INITIAL_STUDENTS,
  INITIAL_TRANSACTIONS,
} from '../../../data/mockData';
import { apiRequest, getAuthToken } from '../../../utils/apiClient';

export default function FinancePage({
  branchId,
  branchName,
  financeData,
  onNavigate,
}) {
  const [apiDashboard, setApiDashboard] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (!getAuthToken()) {
      setApiDashboard(null);
      return undefined;
    }

    const endpoint =
      branchId != null
        ? `/api/finance/dashboard?branch_id=${encodeURIComponent(branchId)}`
        : '/api/finance/dashboard';

    apiRequest(endpoint)
      .then((res) => {
        if (!cancelled && res?.ok) setApiDashboard(res);
      })
      .catch(() => {
        if (!cancelled) setApiDashboard(null);
      });

    return () => {
      cancelled = true;
    };
  }, [branchId]);

  const students = financeData?.students || INITIAL_STUDENTS;
  const employees = financeData?.employees || INITIAL_EMPLOYEES;
  const expenses = financeData?.expenses || INITIAL_EXPENSES;
  const baseTransactions = financeData?.transactions || INITIAL_TRANSACTIONS;
  const approvals = financeData?.approvals || INITIAL_APPROVALS;
  const caData = financeData?.caData || INITIAL_CA_DATA;

  const mergedTransactions =
    apiDashboard?.recent_transactions?.length > 0 && !financeData?.transactions
      ? apiDashboard.recent_transactions.map((t) => ({
          id: t.txn_code || t.id,
          date: t.txn_date,
          type: t.txn_type,
          party: t.party_name,
          branch: branchName && branchName !== 'All Branches' ? branchName : 'Pune',
          amount: Number(t.amount || 0),
          mode: t.payment_mode,
          status: t.status || 'Completed',
        }))
      : baseTransactions;

  const effectiveSelectedBranch = branchName || 'All Branches';

  const handleOverviewNavigate = (target) => {
    if (!onNavigate) return;
    if (target === 'approvals-ca') {
      onNavigate('approvals');
    } else if (target === 'transactions' || target === 'student-fees') {
      onNavigate('reports');
    } else {
      onNavigate(target);
    }
  };

  return (
    <DashboardOverview
      students={students}
      employees={employees}
      expenses={expenses}
      transactions={mergedTransactions}
      approvals={approvals}
      caData={caData}
      selectedBranch={effectiveSelectedBranch}
      availableBranches={BRANCH_LIST}
      isReadOnly={false}
      onNavigate={handleOverviewNavigate}
    />
  );
}
