export const APPROVAL_TYPES = ['Branch Expense', 'Trainer Claim', 'Budget Revision', 'Leave'];

export const APPROVALS_SEED = [
  { id: 1, type: 'Branch Expense', title: 'Lab equipment purchase', requested_by: 'Neha Kulkarni', branch_id: 1, amount: 45000, details: '10 new monitors for the React lab. Vendor quotation attached.', status: 'Pending', created_at: '2026-12-09', remarks: '' },
  { id: 2, type: 'Trainer Claim', title: 'Weekend workshop claim', requested_by: 'Siddharth Gokhale', branch_id: 2, amount: 8000, details: 'Two Saturday workshops for batch JAVA-MUM-01.', status: 'Pending', created_at: '2026-12-08', remarks: '' },
  { id: 3, type: 'Budget Revision', title: 'Increase marketing cap', requested_by: 'Neha Kulkarni', branch_id: 1, amount: 20000, details: 'Extra budget for the January admission campaign.', status: 'Pending', created_at: '2026-12-08', remarks: '' },
  { id: 4, type: 'Leave', title: 'Trainer leave: 3 days', requested_by: 'Amit Kale', branch_id: 3, amount: null, details: '14 to 16 December. Substitute trainer arranged.', status: 'Pending', created_at: '2026-12-07', remarks: '' },
  { id: 5, type: 'Branch Expense', title: 'Internet bill', requested_by: 'Rohit Deshmukh', branch_id: 1, amount: 6500, details: 'Monthly broadband bill for November.', status: 'Approved', created_at: '2026-12-02', remarks: 'Approved as per budget.' },
  { id: 6, type: 'Trainer Claim', title: 'Guest lecture fee', requested_by: 'Priya Joshi', branch_id: 1, amount: 5000, details: 'Guest lecture on UI testing.', status: 'Rejected', created_at: '2026-12-01', remarks: 'Not pre-approved. Please resubmit with invitation.' },
  { id: 7, type: 'Leave', title: 'Trainer leave: 1 day', requested_by: 'Sneha Pawar', branch_id: 4, amount: null, details: 'Personal work on 18 December.', status: 'Pending', created_at: '2026-12-10', remarks: '' },
];