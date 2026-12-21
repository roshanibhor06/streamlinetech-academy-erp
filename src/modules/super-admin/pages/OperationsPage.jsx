import { useMemo, useState } from 'react';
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

const STATUS_TRANSITIONS = {
  Pending: 'Approved',
  Approved: 'Completed',
  Rejected: 'Pending',
  Scheduled: 'Delivered',
  Draft: 'Active',
  Inactive: 'Active',
  Active: 'Inactive',
  High: 'Medium',
  Medium: 'Low',
  Low: 'High',
};

const STUDENT_DEMO_TRENDS = {
  'ST-1842': { attendance: [58, 61, 64, 62, 69, 74], performance: [52, 56, 59, 63, 67, 72] },
  'ST-1831': { attendance: [72, 74, 70, 71, 76, 80], performance: [63, 65, 66, 68, 71, 75] },
  'ST-1826': { attendance: [66, 68, 71, 68, 73, 78], performance: [60, 62, 65, 67, 70, 74] },
  'ST-1804': { attendance: [80, 82, 84, 86, 88, 91], performance: [72, 76, 79, 83, 87, 90] },
  'ST-1798': { attendance: [76, 78, 80, 82, 84, 86], performance: [68, 71, 75, 78, 81, 84] },
  'ST-1792': { attendance: [70, 72, 73, 76, 78, 81], performance: [62, 65, 69, 72, 75, 78] },
};

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const OPERATIONS_STORAGE_PREFIX = 'erp_super_admin_operations_v1_';

function loadOperationRows(moduleId, defaults) {
  try {
    const stored = localStorage.getItem(`${OPERATIONS_STORAGE_PREFIX}${moduleId}`);
    if (!stored) return defaults;
    const parsed = JSON.parse(stored);
    return Object.fromEntries(
      Object.entries(defaults).map(([tab, rows]) => [
        tab,
        Array.isArray(parsed[tab]) ? parsed[tab] : rows,
      ]),
    );
  } catch {
    return defaults;
  }
}

function saveOperationRows(moduleId, rows) {
  try {
    localStorage.setItem(`${OPERATIONS_STORAGE_PREFIX}${moduleId}`, JSON.stringify(rows));
  } catch {
    throw new Error('Could not save this module in the browser. Check available storage.');
  }
}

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
        ['APP-1048', 'Aarav Patil', 'Full Stack Development', 'Pune', '2026-12-16', 'Pending'],
        ['APP-1047', 'Saanvi Kulkarni', 'Data Science', 'Nashik', '2026-12-15', 'Approved'],
        ['APP-1046', 'Rohan Deshmukh', 'Digital Marketing', 'Nashik', '2026-12-14', 'Pending'],
        ['APP-1045', 'Isha Shah', 'Cloud Computing', 'Pune', '2026-12-13', 'Rejected'],
      ],
      Enquiries: [
        ['ENQ-502', 'Kabir Joshi', 'Phone', 'Pune', 'Interested', '2026-12-16'],
        ['ENQ-501', 'Meera Rao', 'Website', 'Nashik', 'Follow-up', '2026-12-15'],
        ['ENQ-500', 'Dev Singh', 'Walk-in', 'Bangalore', 'Counselling', '2026-12-12'],
      ],
    },
    tabColumns: {
      Applications: ['Application', 'Student', 'Course', 'Branch', 'Date', 'Status'],
      Enquiries: ['Enquiry', 'Name', 'Source', 'Branch', 'Stage', 'Date'],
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
        ['DRV-22', 'Tata Consultancy', 'Full Stack', 'Pune', '24 Dec', 'Scheduled'],
        ['DRV-21', 'Infosys', 'Cloud Computing', 'Nashik', '28 Dec', 'Open'],
        ['DRV-20', 'KPIT Technologies', 'Data Science', 'Pune', '5 Jan', 'Draft'],
      ],
      Partners: [
        ['PTN-18', 'Accenture', 'IT Services', 'Pune', '24', 'Active'],
        ['PTN-17', 'Persistent Systems', 'Product', 'Nashik', '18', 'Active'],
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
        ['ST-1842', 'Aditya Rao', 'Full Stack A12', '62%', 'Pune', 'High', 'Counselling'],
        ['ST-1831', 'Nisha Pawar', 'Data Science B08', '71%', 'Nashik', 'Medium', 'Attendance Alert'],
        ['ST-1826', 'Omkar Kale', 'Digital Marketing C04', '68%', 'Bangalore', 'Medium', 'Project Review'],
      ],
      Performance: [
        ['ST-1804', 'Riya More', 'Full Stack A12', '88%', 'Pune', 'A', 'Excellent'],
        ['ST-1798', 'Soham Jadhav', 'Cloud Computing A09', '82%', 'Nashik', 'B+', 'Good'],
        ['ST-1792', 'Tanvi Shah', 'Data Science B08', '76%', 'Bangalore', 'B', 'Needs Support'],
      ],
    },
    tabColumns: {
      'At-Risk': ['Student ID', 'Student', 'Batch', 'Attendance', 'Branch', 'Risk', 'Action'],
      Performance: ['Student ID', 'Student', 'Batch', 'Attendance', 'Branch', 'Grade', 'Status'],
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
        ['BC-202', 'Exam schedule update', 'Students', 'Pune', '1,020', 'Delivered'],
        ['BC-201', 'Fee reminder', 'Defaulters', 'All Branches', '284', 'Scheduled'],
        ['BC-200', 'Placement drive', 'Final Year', 'Nashik', '156', 'Delivered'],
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
        ['AUD-8842', 'Rahul Sharma', 'Updated branch status', 'Pune', '2026-12-17 22:41', 'Completed'],
        ['AUD-8841', 'Neha Kulkarni', 'Approved expense', 'Pune', '2026-12-17 22:18', 'Completed'],
        ['AUD-8840', 'System', 'Failed login detected', 'Nashik', '2026-12-17 21:55', 'High'],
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

export default function OperationsPage({ moduleId, branchId, branchName }) {
  const config = MODULES[moduleId] || MODULES.reports;
  const [tab, setTab] = useState(config.tabs[0]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [rows, setRows] = useState(() => loadOperationRows(moduleId, config.tabData));
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newRow, setNewRow] = useState([]);
  const [actionMessage, setActionMessage] = useState('');

  const columns = config.tabColumns[tab];
  const branchColumnIndex = columns.findIndex((column) => column.toLowerCase() === 'branch');
  const branchRows = (rows[tab] || []).filter((row) => {
    if (branchId == null || branchColumnIndex < 0) return true;
    const rowBranch = String(row[branchColumnIndex] || '').trim().toLowerCase();
    const selectedName = String(branchName || '').trim().toLowerCase();
    return rowBranch === 'all branches' || rowBranch === selectedName || rowBranch.startsWith(`${selectedName} `);
  });
  const statusColumnIndex = columns.findIndex((column) => ['status', 'risk', 'stage'].includes(column.toLowerCase()));
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return branchRows.filter((row) => {
      const matchesQuery = !q || row.some((value) => String(value).toLowerCase().includes(q));
      const status = statusColumnIndex < 0 ? null : row[statusColumnIndex];
      const matchesStatus = statusFilter === 'All' || status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [branchRows, query, statusFilter, statusColumnIndex]);

  const changeTab = (nextTab) => {
    setTab(nextTab);
    setQuery('');
    setStatusFilter('All');
  };

  const cycleStatus = (rowIndex) => {
    const next = [...(rows[tab] || [])];
    if (!next[rowIndex]) return;
    const row = [...next[rowIndex]];
    row[row.length - 1] = STATUS_TRANSITIONS[row[row.length - 1]];
    next[rowIndex] = row;
    const nextRows = { ...rows, [tab]: next };
    try {
      saveOperationRows(moduleId, nextRows);
      setRows(nextRows);
      setActionMessage('Record updated and saved.');
    } catch (error) {
      setActionMessage(error.message);
    }
  };

  const statusOptions = statusColumnIndex < 0
    ? ['All']
    : ['All', ...new Set(branchRows.map((row) => row[statusColumnIndex]))];

  const startAddRow = () => {
    setNewRow(columns.map((column, index) => {
      if (column === 'Branch') return branchName || '';
      if (column === 'Status') return 'Active';
      if (column === 'Risk') return 'Medium';
      return index === 0 ? '' : '';
    }));
    setActionMessage('');
    setShowAddForm(true);
  };

  const saveNewRow = (event) => {
    event.preventDefault();
    const firstColumnIsId = columns[0].toLowerCase().includes('id');
    if (newRow.some((value, index) => !String(value).trim() && !(index === 0 && firstColumnIsId))) {
      setActionMessage('Please fill in every field before saving.');
      return;
    }
    const prefix = moduleId.slice(0, 3).toUpperCase();
    const nextRow = [...newRow];
    if (firstColumnIsId && !nextRow[0]) {
      nextRow[0] = `${prefix}-${Date.now().toString().slice(-4)}`;
    }
    const nextRows = { ...rows, [tab]: [nextRow, ...(rows[tab] || [])] };
    try {
      saveOperationRows(moduleId, nextRows);
      setRows(nextRows);
    } catch (error) {
      setActionMessage(error.message);
      return;
    }
    setShowAddForm(false);
    setActionMessage('Record added and saved.');
  };

  const saveSettings = () => {
    try {
      saveOperationRows(moduleId, rows);
      setActionMessage('Settings saved.');
    } catch (error) {
      setActionMessage(error.message);
    }
  };

  const updateSetting = (rowIndex, columnIndex, value) => {
    const next = [...(rows[tab] || [])];
    next[rowIndex] = [...next[rowIndex]];
    next[rowIndex][columnIndex] = value;
    setRows({ ...rows, [tab]: next });
  };

  const downloadReport = () => {
    const csvRows = [columns, ...filtered];
    const csv = csvRows
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${moduleId}-${tab.toLowerCase().replace(/\s+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setActionMessage('Report downloaded.');
  };

  const scopedKpis = branchId == null
    ? config.kpis
    : [
        [`${tab} records`, branchRows.length],
        ['Matching filters', filtered.length],
      ['Actionable', branchRows.filter((row) => STATUS_TRANSITIONS[row[row.length - 1]]).length],
      ['Completed', branchRows.filter((row) => row[row.length - 1] === 'Completed').length],
      ];
  const hasRowActions = moduleId !== 'student-intelligence'
    && ['Status', 'Risk'].includes(columns[columns.length - 1])
    && filtered.some((row) => STATUS_TRANSITIONS[row[row.length - 1]]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{config.subtitle}</p>
        </div>
        <div className="flex gap-2">
          {moduleId === 'communication' ? (
            <button type="button" onClick={startAddRow} className="flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white">
              <Send className="h-4 w-4" /> New broadcast
            </button>
          ) : moduleId === 'reports' ? (
            <button type="button" onClick={downloadReport} className="flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white">
              <Download className="h-4 w-4" /> Generate report
            </button>
          ) : moduleId === 'audit' ? (
            <button type="button" onClick={downloadReport} className="flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white">
              <Download className="h-4 w-4" /> Export CSV
            </button>
          ) : moduleId === 'system-control' ? (
            <button type="button" onClick={saveSettings} className="flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white">
              <Settings className="h-4 w-4" /> Save settings
            </button>
          ) : moduleId !== 'student-intelligence' ? (
            <button type="button" onClick={startAddRow} className="flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white">
              <Plus className="h-4 w-4" /> Add new
            </button>
          ) : null}
        </div>
      </div>

      {branchId != null && branchColumnIndex < 0 && (
        <p className="rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          This module contains organization-wide records; no branch-specific field is available for this tab.
        </p>
      )}

      {actionMessage && (
        <p className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm text-slate-600">
          {actionMessage}
        </p>
      )}

      {showAddForm && (
        <form onSubmit={saveNewRow} className="grid gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-2 xl:grid-cols-3">
          {columns.map((column, index) => (
            <label key={column} className="space-y-1">
              <span className="text-xs font-semibold text-slate-500">{column}</span>
              <input
                className="w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]"
                value={newRow[index] || ''}
                disabled={column === 'Branch' && branchId != null}
                onChange={(event) => setNewRow((current) => current.map((value, i) => i === index ? event.target.value : value))}
              />
            </label>
          ))}
          <div className="flex items-end gap-2">
            <button type="submit" className="rounded-xl bg-[#142B4A] px-4 py-2.5 text-sm font-semibold text-white">
              Save record
            </button>
            <button type="button" onClick={() => setShowAddForm(false)} className="rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-sm font-semibold text-[#142B4A]">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {scopedKpis.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-3xl font-bold text-[#142B4A]">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-2">
          {config.tabs.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => changeTab(name)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold ${
                tab === name ? 'bg-[#142B4A] text-white' : 'border border-[#E2E8F0] bg-white text-[#142B4A]'
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56 max-w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search ${tab.toLowerCase()}...`}
              className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-8 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8]"
            />
          </div>
          {statusColumnIndex >= 0 && (
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#142B4A] outline-none focus:border-[#3478C8]"
            >
              {statusOptions.map((status) => (
                <option key={status} value={status}>{status === 'All' ? 'All status' : status}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-[#F3F6FB] text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {columns.map((column) => <th key={column} className="px-5 py-3">{column}</th>)}
              {hasRowActions ? (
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
                    {moduleId === 'system-control' && index > 0 ? (
                      <input
                        aria-label={`${columns[index]} for ${row[0]}`}
                        className="w-full min-w-24 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1.5 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]"
                        value={value}
                        onChange={(event) => updateSetting(rows[tab].indexOf(row), index, event.target.value)}
                      />
                    ) : index === row.length - 1 ? (
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[value] || 'bg-slate-100 text-slate-600'}`}>
                        {value}
                      </span>
                    ) : moduleId === 'student-intelligence' && index === 1 ? (
                      <button
                        type="button"
                        onClick={() => setSelectedStudent(row)}
                        className="font-semibold text-[#3478C8] hover:underline"
                      >
                        {value}
                      </button>
                    ) : (
                      <span className={index === 0 ? 'font-semibold text-[#142B4A]' : 'text-slate-600'}>{value}</span>
                    )}
                  </td>
                ))}
                {hasRowActions && STATUS_TRANSITIONS[row[row.length - 1]] ? (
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

      {moduleId === 'student-intelligence' && selectedStudent && (
        <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#142B4A]">{selectedStudent[1]}</h2>
              <p className="text-sm text-slate-500">
                {selectedStudent[0]} · {selectedStudent[2]} · {selectedStudent[4]}
              </p>
            </div>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
              Illustrative demo trends
            </span>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {[
              ['Attendance', STUDENT_DEMO_TRENDS[selectedStudent[0]]?.attendance || []],
              ['Performance', STUDENT_DEMO_TRENDS[selectedStudent[0]]?.performance || []],
            ].map(([label, values]) => (
              <div key={label} className="rounded-xl bg-[#F3F6FB] p-4">
                <h3 className="text-sm font-semibold text-[#142B4A]">{label} trend (%)</h3>
                <div className="mt-4 flex h-36 items-end gap-3 border-b border-slate-300 pb-1">
                  {values.map((value, index) => (
                    <div key={MONTHS[index]} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                      <span className="text-[10px] font-semibold text-slate-600">{value}%</span>
                      <div
                        className={`w-full rounded-t-md ${label === 'Attendance' ? 'bg-[#3478C8]' : 'bg-emerald-500'}`}
                        style={{ height: `${value}%` }}
                        title={`${MONTHS[index]}: ${value}%`}
                      />
                      <span className="text-[10px] text-slate-500">{MONTHS[index]}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
