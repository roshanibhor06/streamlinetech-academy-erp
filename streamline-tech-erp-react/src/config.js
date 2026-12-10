// Default user (no login). Edits made in the app are saved in the browser and override this.
export const PROFILE = { name: 'Branch Owner', role: 'Branch Owner', branch: 'Pune Main' };

// Branch code used in generated IDs (ST-PUN-2026-0001). The backend takes this from the logged-in user's branch.
export const BRANCH_CODE = 'PUN';
// ============================================================================
// PARTNER LINKS  -  the ONLY place to change when your teammate's app has a new address.
//
// Finance, Account and Examination are built by teammates in separate apps.
// We do NOT copy their code here. Clicking the menu item just sends the browser to their web address.
//
//   Running on your own computer:  start their app with "npm run dev" and use the address it prints
//                                  (a Vite app normally prints http://localhost:5173).
//   After they deploy online:      paste the real address, e.g. 'https://finance.mycompany.com'
//   Not ready yet:                 leave '' and a "coming soon" page is shown instead.
// ============================================================================
export const FINANCE_URL = 'http://localhost:5173';   // "Finance & Fees" menu + Finance links on the dashboard
export const ACCOUNT_URL = 'http://localhost:5173';   // "Account settings" at the bottom of the menu
export const EXAM_URL = '';                           // "Examination" report + links (no address yet)

// (Used by the pages - no need to edit.) A value in a .env file overrides the lines above.
export const EXTERNAL = {
  finance: { name: 'Finance & Fees', url: import.meta.env.VITE_FINANCE_URL || FINANCE_URL },
  account: { name: 'Account', url: import.meta.env.VITE_ACCOUNT_URL || ACCOUNT_URL },
  exam: { name: 'Examination', url: import.meta.env.VITE_EXAM_URL || EXAM_URL }
};

// Sidebar menu: one entry per page. To add a page, add a line here
// and a matching entry in src/data/modules.js.
// (Finance opens your teammate's app - see the links above.)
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
