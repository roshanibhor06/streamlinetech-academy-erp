import { useEffect, useMemo, useState } from 'react';
import { Download, Search, Send, Settings, ShieldCheck, Plus } from 'lucide-react';

const STATUS_STYLES = {
  Active: 'bg-emerald-100 text-emerald-700',
  Open: 'bg-emerald-100 text-emerald-700',
  Completed: 'bg-[#3478C8]/15 text-[#3478C8]',
  Pending: 'bg-amber-100 text-amber-700',
  Approved: 'bg-emerald-100 text-emerald-700',
  Rejected: 'bg-rose-100 text-rose-700',
  High: 'bg-rose-100 text-rose-700',
  Medium: 'bg-amber-100 text-amber-700',
  Low: 'bg-emerald-100 text-emerald-700',
  Scheduled: 'bg-violet-100 text-violet-700',
  Draft: 'bg-slate-200 text-slate-600',
  Inactive: 'bg-slate-200 text-slate-600',
};

const MODULES = {
  admissions: {
    title: 'Admissions',
    subtitle: 'Manage enquiries, applications and enrollment across branches.',
    kpis: [
      ['Applications', '248'], ['Pending', '42'], ['Approved', '181'], ['Conversion', '73%'],
    ],
    tabs: ['Applications', 'Enquiries'],
    tabData: {
      Applications: [
        ['APP-1048', 'Aarav Patil', 'Full Stack Development', 'Pune Main', '2026-12-16', 'Pending'],
        ['APP-1047', 'Saanvi Kulkarni', 'Data Science', 'Mumbai Central', '2026-12-15', 'Approved'],
        ['APP-1046', 'Rohan Deshmukh', 'Digital Marketing', 'Nashik', '2026-12-14', 'Pending'],
        ['APP-1045', 'Isha Shah', 'Cloud Computing', 'Pune Main', '2026-12-13', 'Rejected'],
      ],
      Enquiries: [
        ['ENQ-502', 'Kabir Joshi', 'Phone', 'Pune Main', 'Interested', '2026-12-16'],
        ['ENQ-501', 'Meera Rao', 'Website', 'Mumbai Central', 'Follow-up', '2026-12-15'],
        ['ENQ-500', 'Dev Singh', 'Walk-in', 'Nagpur', 'Counselling', '2026-12-12'],
      ],
    },
    tabColumns: {
      Applications: ['Application', 'Student', 'Course', 'Branch', 'Date', 'Status'],
      Enquiries: ['Enquiry', 'Name', 'Source', 'Branch', 'Stage', 'Date'],
    },
  },
  batches: {
    title: 'Batches & Leave',
    subtitle: 'Track batch capacity, schedules and employee leave requests.',
    kpis: [
      ['Active Batches', '84'], ['Starting Soon', '12'], ['Leave Requests', '18'], ['Avg. Capacity', '71%'],
    ],
    tabs: ['Batches', 'Leave Requests'],
    tabData: {
      Batches: [
        ['FSD-A12', 'Full Stack Development', 'Pune Main', '18/24', '18 Dec', 'Active'],
        ['DS-B08', 'Data Science', 'Mumbai Central', '21/25', '20 Dec', 'Active'],
        ['DM-C04', 'Digital Marketing', 'Nashik', '14/20', '22 Dec', 'Scheduled'],
      ],
      'Leave Requests': [
        ['LV-88', 'Priya Nair', 'Trainer', 'Pune Main', '18-19 Dec', 'Pending'],
        ['LV-87', 'Arjun Mehta', 'Staff', 'Mumbai Central', '20 Dec', 'Approved'],
        ['LV-86', 'Neha Joshi', 'Trainer', 'Nagpur', '21-23 Dec', 'Pending'],
      ],
    },
    tabColumns: {
      Batches: ['Batch', 'Course', 'Branch', 'Capacity', 'Start Date', 'Status'],
      'Leave Requests': ['Request', 'Employee', 'Role', 'Branch', 'Duration', 'Status'],
    },
  },
  finance: {
    title: 'Finance',
    subtitle: 'Monitor collections, expenses, budgets and payouts.',
    kpis: [
      ['Total Revenue', '₹42.8L'], ['Fee Collected', '₹28.4L'], ['Outstanding', '₹9.2L'], ['Expenses', '₹12.6L'],
    ],
    tabs: ['Transactions', 'Budgets'],
    tabData: {
      Transactions: [
        ['TXN-4412', 'Student Fee', 'Pune Main', '₹48,000', 'Credit', 'Completed'],
        ['TXN-4411', 'Trainer Payout', 'Mumbai Central', '₹62,500', 'Debit', 'Completed'],
        ['TXN-4410', 'Lab Equipment', 'Nashik', '₹1,18,000', 'Debit', 'Pending'],
      ],
      Budgets: [
        ['Marketing', 'Pune Main', '₹4.0L', '₹3.2L', '80%', 'Active'],
        ['Infrastructure', 'Mumbai Central', '₹6.5L', '₹4.8L', '74%', 'Active'],
        ['Learning Assets', 'All Branches', '₹3.8L', '₹2.1L', '55%', 'Active'],
      ],
    },
    tabColumns: {
      Transactions: ['Transaction', 'Category', 'Branch', 'Amount', 'Type', 'Status'],
      Budgets: ['Category', 'Branch', 'Allocated', 'Used', 'Utilization', 'Status'],
    },
  },
  industry: {
    title: 'Industry & Placements',
    subtitle: 'Manage partners, placement drives, internships and offers.',
    kpis: [
      ['Hiring Partners', '86'], ['Upcoming Drives', '14'], ['Internships', '32'], ['Offers Issued', '126'],
    ],
    tabs: ['Drives', 'Partners'],
    tabData: {
      Drives: [
        ['DRV-22', 'Tata Consultancy', 'Full Stack', 'Pune Main', '24 Dec', 'Scheduled'],
        ['DRV-21', 'Infosys', 'Cloud Computing', 'Mumbai Central', '28 Dec', 'Open'],
        ['DRV-20', 'KPIT Technologies', 'Data Science', 'Pune Main', '5 Jan', 'Draft'],
      ],
      Partners: [
        ['PTN-18', 'Accenture', 'IT Services', 'Pune Main', '24', 'Active'],
        ['PTN-17', 'Persistent Systems', 'Product', 'Mumbai Central', '18', 'Active'],
        ['PTN-16', 'CloudNine Labs', 'Startup', 'Nashik', '8', 'Active'],
      ],
    },
    tabColumns: {
      Drives: ['Drive', 'Company', 'Role', 'Branch', 'Date', 'Status'],
      Partners: ['Partner', 'Company', 'Sector', 'Branch', 'Placements', 'Status'],
    },
  },
  'student-intelligence': {
    title: 'Student Intelligence',
    subtitle: 'Identify at-risk students and track academic intervention signals.',
    kpis: [
      ['At-Risk Students', '36'], ['Low Attendance', '28'], ['Pending Projects', '64'], ['Interventions', '19'],
    ],
    tabs: ['At-Risk', 'Performance'],
    tabData: {
      'At-Risk': [
        ['ST-1842', 'Aditya Rao', 'Full Stack A12', '62%', 'High', 'Counselling'],
        ['ST-1831', 'Nisha Pawar', 'Data Science B08', '71%', 'Medium', 'Attendance Alert'],
        ['ST-1826', 'Omkar Kale', 'Digital Marketing C04', '68%', 'Medium', 'Project Review'],
      ],
      Performance: [
        ['ST-1804', 'Riya More', 'Full Stack A12', '88%', 'A', 'Excellent'],
        ['ST-1798', 'Soham Jadhav', 'Cloud Computing A09', '82%', 'B+', 'Good'],
        ['ST-1792', 'Tanvi Shah', 'Data Science B08', '76%', 'B', 'Needs Support'],
      ],
    },
    tabColumns: {
      'At-Risk': ['Student ID', 'Student', 'Batch', 'Attendance', 'Risk', 'Action'],
      Performance: ['Student ID', 'Student', 'Batch', 'Attendance', 'Grade', 'Status'],
    },
  },
  communication: {
    title: 'Communication & Alerts',
    subtitle: 'Send broadcasts and manage reusable notification templates.',
    kpis: [
      ['Sent Today', '1,284'], ['Open Rate', '78%'], ['Templates', '24'], ['Failed', '14'],
    ],
    tabs: ['Broadcasts', 'Templates'],
    tabData: {
      Broadcasts: [
        ['BC-202', 'Exam schedule update', 'Students', 'Pune Main', '1,020', 'Delivered'],
        ['BC-201', 'Fee reminder', 'Defaulters', 'All Branches', '284', 'Scheduled'],
        ['BC-200', 'Placement drive', 'Final Year', 'Mumbai Central', '156', 'Delivered'],
      ],
      Templates: [
        ['TMP-12', 'Fee Reminder', 'SMS + Email', 'English', 'Active', '2026-12-10'],
        ['TMP-11', 'Attendance Alert', 'WhatsApp', 'Hindi', 'Active', '2026-12-06'],
        ['TMP-10', 'Exam Schedule', 'Email', 'English', 'Draft', '2026-12-01'],
      ],
    },
    tabColumns: {
      Broadcasts: ['Broadcast', 'Subject', 'Audience', 'Branch', 'Recipients', 'Status'],
      Templates: ['Template', 'Name', 'Channels', 'Language', 'Status', 'Updated'],
    },
  },
  reports: {
    title: 'Reports & BI',
    subtitle: 'Generate operational, academic and financial reports.',
    kpis: [
      ['Reports Available', '28'], ['Generated This Month', '76'], ['Scheduled', '9'], ['Exports', '124'],
    ],
    tabs: ['Reports', 'Scheduled'],
    tabData: {
      Reports: [
        ['Student Enrollment', 'Academics', 'Monthly', '2026-12-15', 'Ready'],
        ['Branch Revenue', 'Finance', 'Monthly', '2026-12-14', 'Ready'],
        ['Trainer Utilization', 'Operations', 'Weekly', '2026-12-12', 'Ready'],
        ['Placement Conversion', 'Industry', 'Quarterly', '2026-12-10', 'Ready'],
      ],
      Scheduled: [
        ['Monthly Finance Summary', 'Finance', 'Every month', '1st 09:00', 'Active'],
        ['Weekly Attendance', 'Academics', 'Every Monday', '09:00', 'Active'],
        ['Placement Pipeline', 'Industry', 'Every Friday', '17:00', 'Inactive'],
      ],
    },
    tabColumns: {
      Reports: ['Report', 'Category', 'Frequency', 'Last Run', 'Status'],
      Scheduled: ['Report', 'Category', 'Schedule', 'Time', 'Status'],
    },
  },
  audit: {
    title: 'Audit & Exports',
    subtitle: 'Review system activity and download compliance exports.',
    kpis: [
      ['Audit Events', '8,942'], ['Exports Today', '16'], ['Data Changes', '284'], ['Security Alerts', '3'],
    ],
    tabs: ['Audit Log', 'Exports'],
    tabData: {
      'Audit Log': [
        ['AUD-8842', 'Rahul Sharma', 'Updated branch status', 'Pune Main', '2026-12-17 22:41', 'Completed'],
        ['AUD-8841', 'Neha Kulkarni', 'Approved expense', 'Pune Main', '2026-12-17 22:18', 'Completed'],
        ['AUD-8840', 'System', 'Failed login detected', 'Mumbai Central', '2026-12-17 21:55', 'High'],
      ],
      Exports: [
        ['EXP-620', 'Student Master', 'CSV', 'Rahul Sharma', '2026-12-17', 'Completed'],
        ['EXP-619', 'Finance Ledger', 'XLSX', 'Neha Kulkarni', '2026-12-16', 'Completed'],
        ['EXP-618', 'Audit Trail', 'PDF', 'Super Admin', '2026-12-15', 'Completed'],
      ],
    },
    tabColumns: {
      'Audit Log': ['Event', 'Actor', 'Action', 'Branch', 'Timestamp', 'Status'],
      Exports: ['Export', 'Dataset', 'Format', 'Requested By', 'Date', 'Status'],
    },
  },
  'system-control': {
    title: 'System Control',
    subtitle: 'Configure ERP settings, integrations and security policies.',
    kpis: [
      ['System Status', 'Healthy'], ['Active Integrations', '8'], ['Storage Used', '64%'], ['Backups', 'Daily'],
    ],
    tabs: ['Settings', 'Integrations'],
    tabData: {
      Settings: [
        ['Two-factor authentication', 'Security', 'All admin users', 'Active'],
        ['Fee due reminders', 'Communication', 'Every 3 days', 'Active'],
        ['Late fee calculation', 'Finance', 'Enabled after 7 days', 'Active'],
        ['Attendance alerts', 'Academics', 'Below 75%', 'Active'],
      ],
      Integrations: [
        ['Email Service', 'SMTP', 'Connected', 'Active'],
        ['SMS Gateway', 'SMS Provider', 'Connected', 'Active'],
        ['Payment Gateway', 'UPI / Cards', 'Sandbox', 'Active'],
        ['WhatsApp', 'Business API', 'Disconnected', 'Inactive'],
      ],
    },
    tabColumns: {
      Settings: ['Setting', 'Category', 'Configuration', 'Status'],
      Integrations: ['Integration', 'Type', 'Connection', 'Status'],
    },
  },
};

export default function OperationsPage({ moduleId }) {
  const config = MODULES[moduleId] || MODULES.reports;
  const [tab, setTab] = useState(config.tabs[0]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [rows, setRows] = useState(config.tabData);

  useEffect(() => {
    setTab(config.tabs[0]);
    setQuery('');
    setStatusFilter('All');
    setRows(config.tabData);
  }, [moduleId]); // Reset page state when switching Super Admin modules.

  const columns = config.tabColumns[tab];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (rows[tab] || []).filter((row) => {
      const matchesQuery = !q || row.some((value) => String(value).toLowerCase().includes(q));
      const status = row[row.length - 1];
      const matchesStatus = statusFilter === 'All' || status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [rows, tab, query, statusFilter]);

  const changeTab = (nextTab) => {
    setTab(nextTab);
    setQuery('');
    setStatusFilter('All');
  };

  const cycleStatus = (rowIndex) => {
    setRows((current) => {
      const next = [...(current[tab] || [])];
      const row = [...next[rowIndex]];
      const currentStatus = row[row.length - 1];
      const nextStatus =
        currentStatus === 'Pending' ? 'Approved'
          : currentStatus === 'Approved' ? 'Completed'
          : currentStatus === 'Scheduled' ? 'Open'
          : currentStatus === 'Inactive' ? 'Active'
          : currentStatus === 'Active' ? 'Inactive'
          : currentStatus;
      row[row.length - 1] = nextStatus;
      next[rowIndex] = row;
      return { ...current, [tab]: next };
    });
  };

  const statusOptions = ['All', ...new Set((rows[tab] || []).map((row) => row[row.length - 1]))];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#142B4A]">{config.title}</h2>
          <p className="text-sm text-slate-500">{config.subtitle}</p>
        </div>
        <div className="flex gap-2">
          {moduleId === 'communication' ? (
            <button type="button" className="flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white">
              <Send className="h-4 w-4" /> New broadcast
            </button>
          ) : moduleId === 'reports' ? (
            <button type="button" className="flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white">
              <Download className="h-4 w-4" /> Generate report
            </button>
          ) : moduleId === 'system-control' ? (
            <button type="button" className="flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white">
              <Settings className="h-4 w-4" /> Save settings
            </button>
          ) : (
            <button type="button" className="flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white">
              <Plus className="h-4 w-4" /> Add new
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {config.kpis.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-3xl font-bold text-[#142B4A]">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {config.tabs.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => changeTab(name)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              tab === name ? 'bg-[#142B4A] text-white' : 'border border-[#E2E8F0] bg-white text-[#142B4A]'
            }`}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${tab.toLowerCase()}`}
            className="w-full rounded-xl border border-[#E2E8F0] py-2.5 pl-9 pr-3 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="w-auto rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm text-[#142B4A] outline-none"
        >
          {statusOptions.map((status) => (
            <option key={status} value={status}>{status === 'All' ? 'All status' : status}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-[#F3F6FB] text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {columns.map((column) => <th key={column} className="px-5 py-3">{column}</th>)}
              {columns[columns.length - 1] === 'Status' || columns[columns.length - 1] === 'Risk' ? (
                <th className="px-5 py-3 text-right">Action</th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="px-5 py-10 text-center text-slate-400">
                  No records match your filters.
                </td>
              </tr>
            ) : filtered.map((row, rowIndex) => (
              <tr key={`${row[0]}-${rowIndex}`} className="hover:bg-[#F3F6FB]/60">
                {row.map((value, index) => (
                  <td key={`${value}-${index}`} className="px-5 py-3">
                    {index === row.length - 1 ? (
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[value] || 'bg-slate-100 text-slate-600'}`}>
                        {value}
                      </span>
                    ) : (
                      <span className={index === 0 ? 'font-semibold text-[#142B4A]' : 'text-slate-600'}>{value}</span>
                    )}
                  </td>
                ))}
                {columns[columns.length - 1] === 'Status' || columns[columns.length - 1] === 'Risk' ? (
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => cycleStatus(rows[tab].indexOf(row))}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-semibold text-[#3478C8] hover:bg-[#F3F6FB]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Update
                    </button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
