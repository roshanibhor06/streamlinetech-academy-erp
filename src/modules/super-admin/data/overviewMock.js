export const OVERVIEW_SEED = {
  kpis: {
    students: 2486,
    activeBatches: 84,
    trainers: 41,
    branches: 4,
    revenue: 4860000,
    pendingApprovals: 12,
  },
  modules: [
    {
      id: 'students',
      title: 'Student Module',
      navTo: 'academics',
      stats: [
        { label: 'Active students', value: '2,486' },
        { label: 'New admissions (30 days)', value: '182' },
        { label: 'Dropped out', value: '37' },
        { label: 'Avg. attendance', value: '86%' },
      ],
    },
    {
      id: 'trainers',
      title: 'Trainer Module',
      navTo: 'batches',
      stats: [
        { label: 'Active trainers', value: '41' },
        { label: 'Batches running', value: '84' },
        { label: 'Pending leave requests', value: '5' },
        { label: 'Pending claims', value: '3' },
      ],
    },
    {
      id: 'branches',
      title: 'Branch Operations',
      navTo: 'branch-operations',
      stats: [
        { label: 'Active branches', value: '4' },
        { label: 'Top branch', value: 'Pune Main' },
        { label: 'Open expense requests', value: '7' },
        { label: 'Budget revisions pending', value: '2' },
      ],
    },
    {
      id: 'finance',
      title: 'Finance',
      navTo: 'finance',
      stats: [
        { label: 'Collected this month', value: '₹8.2L' },
        { label: 'Outstanding fees', value: '₹14.6L' },
        { label: 'Salaries due', value: '₹6.1L' },
        { label: 'Overdue students', value: '128' },
      ],
    },
    {
      id: 'placements',
      title: 'Industry & Placements',
      navTo: 'industry',
      stats: [
        { label: 'Open drives', value: '6' },
        { label: 'Placed this year', value: '312' },
        { label: 'Partner companies', value: '28' },
        { label: 'Avg. package', value: '₹4.8 LPA' },
      ],
    },
  ],
  revenueByMonth: [
    { month: 'Jul', amount: 620000 },
    { month: 'Aug', amount: 710000 },
    { month: 'Sep', amount: 680000 },
    { month: 'Oct', amount: 820000 },
    { month: 'Nov', amount: 790000 },
    { month: 'Dec', amount: 840000 },
  ],
  branches: [
    { id: 1, name: 'Pune Main', students: 1020, batches: 36, revenue: 2100000, status: 'Active' },
    { id: 2, name: 'Mumbai Central', students: 745, batches: 24, revenue: 1550000, status: 'Active' },
    { id: 3, name: 'Nashik', students: 410, batches: 14, revenue: 720000, status: 'Active' },
    { id: 4, name: 'Nagpur', students: 311, batches: 10, revenue: 490000, status: 'Active' },
  ],
  approvals: [
    { id: 1, type: 'Branch Expense', title: 'Lab equipment purchase', requested_by: 'Neha Kulkarni', amount: 45000 },
    { id: 2, type: 'Trainer Claim', title: 'Weekend workshop claim', requested_by: 'Siddharth Gokhale', amount: 8000 },
    { id: 3, type: 'Budget Revision', title: 'Increase marketing cap', requested_by: 'Neha Kulkarni', amount: 20000 },
    { id: 4, type: 'Leave', title: 'Trainer leave: 3 days', requested_by: 'Amit Kale', amount: null },
  ],
  activity: [
    { id: 1, title: 'Fee payment received', meta: 'Ananya Sharma • ₹18,500', time: '1h' },
    { id: 2, title: 'Assignment submitted', meta: 'React Fundamentals • Karan', time: '2h' },
    { id: 3, title: 'New admission confirmed', meta: 'Meera Iyer • UI/UX Design', time: '3h' },
    { id: 4, title: 'Interview scheduled', meta: 'Hexaware • 4 candidates', time: '4h' },
  ],
};