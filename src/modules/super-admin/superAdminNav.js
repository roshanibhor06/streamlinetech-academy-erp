import {
  LayoutDashboard, Settings, Users, GraduationCap, UserPlus, BookOpen,
  CalendarDays, ClipboardList, Brain, GitBranch, Briefcase, Wallet,
  MessageSquare, ListChecks, BarChart3, ShieldCheck, FileDown, Lock,
} from 'lucide-react';

export const SUPER_ADMIN_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'system-control', label: 'System Control', icon: Settings },
  { id: 'users-roles', label: 'Users & Roles', icon: Users },
  { id: 'academics', label: 'Academics', icon: GraduationCap },
  { id: 'admissions', label: 'Admissions', icon: UserPlus },
  { id: 'courses', label: 'Courses & Syllabus', icon: BookOpen },
  { id: 'batches', label: 'Batches & Leave', icon: CalendarDays },
  { id: 'exams', label: 'Exams & Marks', icon: ClipboardList },
  { id: 'student-intelligence', label: 'Student Intelligence', icon: Brain },
  { id: 'branch-operations', label: 'Branch Operations', icon: GitBranch },
  { id: 'industry', label: 'Industry & Placements', icon: Briefcase },
  { id: 'finance', label: 'Finance', icon: Wallet },
  { id: 'communication', label: 'Communication', icon: MessageSquare },
  { id: 'tasks', label: 'Tasks & Alerts', icon: ListChecks },
  { id: 'reports', label: 'Reports & BI', icon: BarChart3 },
  { id: 'approvals', label: 'Approvals', icon: ShieldCheck },
  { id: 'audit', label: 'Audit & Exports', icon: FileDown },
  { id: 'security', label: 'Security & Data', icon: Lock },
];