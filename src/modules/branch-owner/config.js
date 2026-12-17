// Fallback user. The real name/branch come from the login (see BranchOwnerApp.jsx).
export const PROFILE = { name: 'Branch Owner', role: 'Branch Owner', branch: 'Pune Main' };

// Branch code used in generated IDs (ST-PUN-2026-0001). The backend takes this from the logged-in user's branch.
export const BRANCH_CODE = 'PUN';
// ============================================================================
// FINANCE & ACCOUNTS  -  these are your teammate's screens and they live in the SAME app now.
// Clicking "Finance & Fees" or "Accounts" in the menu switches to their screens
// (see onOpenFinance / onOpenAccounts in BranchOwnerApp.jsx and src/App.jsx).
//
// EXAMINATION  -  still a separate module. When you have its web address, paste it below.
//   ''  -> a "coming soon" page is shown
// ============================================================================
export const EXAM_URL = '';

// (Used by the pages - no need to edit.) A value in a .env file overrides the line above.
export const EXTERNAL = {
  exam: { name: 'Examination', url: import.meta.env.VITE_EXAM_URL || EXAM_URL }
};

// Sidebar menu: one entry per page. To add a page, add a line here
// and a matching entry in data/modules.js (this folder).
export const NAV = [
  { id: 'dashboard',     name: 'Dashboard',           icon: 'grid',     path: '/' },
  { id: 'students',      name: 'Students',            icon: 'users',    path: '/students' },
  { id: 'trainers',      name: 'Trainers',            icon: 'userplus', path: '/trainers' },
  { id: 'courses',       name: 'Courses & Batches',   icon: 'book',     path: '/courses' },
  { id: 'academic',      name: 'Academic Monitoring', icon: 'check',    path: '/academic' },
  { id: 'operations',    name: 'Branch Operations',   icon: 'building', path: '/operations' },
  { id: 'development',   name: 'Student Development', icon: 'trend',    path: '/development' },
  { id: 'finance',       name: 'Finance & Fees',      icon: 'wallet',   path: '/finance' },
  { id: 'communication', name: 'Communication',       icon: 'msg',      path: '/communication' },
  { id: 'reports',       name: 'Reports',             icon: 'chart',    path: '/reports' }
];

const OK = ['active', 'approved', 'paid', 'running', 'resolved', 'selected', 'completed', 'verified', 'present', 'placed', 'joined', 'cleared', 'excellent', 'good', 'available', 'working', 'answered', 'sent', 'on track', 'confirmed', 'normal', 'allocated', 'reviewed', 'shortlisted', 'collected', 'closed'];
const WARN = ['pending', 'upcoming', 'open', 'scheduled', 'in review', 'partial', 'late', 'offered', 'average', 'on leave', 'in progress', 'recommended', 'in repair', 'occupied', 'action required', 'needs support', 'waiting', 'medium'];
const BAD = ['inactive', 'overdue', 'dropped', 'rejected', 'high', 'absent', 'poor', 'unavailable', 'failed', 'at risk', 'overloaded', 'cancelled', 'maintenance', 'retired', 'expired', 'low attendance', 'removed'];

export function pillClass(value) {
  const v = String(value).toLowerCase();
  return OK.includes(v) ? 'ok' : WARN.includes(v) ? 'warn' : BAD.includes(v) ? 'bad' : '';
}
