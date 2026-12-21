export const ROLES = [
  'Super Admin',
  'Branch Owner',
  'Accountant',
  'Trainer / Mentor',
  'Student',
  'Industry / Company',
];

export const BRANCHES = [
  { id: 1, name: 'Pune' },
  { id: 2, name: 'Nashik' },
  { id: 3, name: 'Bangalore' },
];

export const USERS_SEED = [
  { id: 1, name: 'Aarav Mehta', username: 'aarav.mehta', email: 'aarav.mehta@streamline.edu', role: 'Super Admin', branch_id: null, status: 'Active' },
  { id: 2, name: 'Neha Kulkarni', username: 'neha.kulkarni', email: 'neha.kulkarni@streamline.edu', role: 'Branch Owner', branch_id: 1, status: 'Active' },
  { id: 3, name: 'Rohit Deshmukh', username: 'rohit.d', email: 'rohit.d@streamline.edu', role: 'Accountant', branch_id: 1, status: 'Active' },
  { id: 4, name: 'Siddharth Gokhale', username: 'siddharth.g', email: 'siddharth.g@streamline.edu', role: 'Trainer / Mentor', branch_id: 2, status: 'Active' },
  { id: 5, name: 'Priya Joshi', username: 'priya.j', email: 'priya.j@streamline.edu', role: 'Trainer / Mentor', branch_id: 1, status: 'Active' },
  { id: 6, name: 'Amit Kale', username: 'amit.k', email: 'amit.k@streamline.edu', role: 'Trainer / Mentor', branch_id: 3, status: 'Active' },
  { id: 7, name: 'Sneha Pawar', username: 'sneha.p', email: 'sneha.p@streamline.edu', role: 'Trainer / Mentor', branch_id: 3, status: 'Inactive' },
  { id: 8, name: 'Ananya Sharma', username: 'ananya.sharma', email: 'ananya.sharma@mail.com', role: 'Student', branch_id: 1, status: 'Active' },
  { id: 9, name: 'Hexaware HR', username: 'hexaware.hr', email: 'hr@hexaware-demo.com', role: 'Industry / Company', branch_id: null, status: 'Active' },
];