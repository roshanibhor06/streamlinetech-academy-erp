import { TRAINER_EXTRA_NAV } from '../../trainer/data/extraModules';
import React from "react";
import {
  LayoutDashboard as StudentDashboardIcon,
  UserRound as StudentProfileIcon,
  BookOpen as StudentCoursesIcon,
  CalendarCheck as StudentAttendanceIcon,
  ClipboardCheck as StudentAssignmentsIcon,
  FolderKanban as StudentProjectsIcon,
  ChartNoAxesCombined as StudentPerformanceIcon,
  BriefcaseBusiness as StudentInternshipIcon,
  Trophy as StudentChallengesIcon,
  MessageSquare as StudentCommunicationIcon,
} from "lucide-react";
import {
  LayoutDashboard,
  GraduationCap,
  MessageSquare,
  Wallet,
  Receipt,
  ArrowLeftRight,
  BarChart3,
  ShieldCheck,
  Building2,
  Briefcase,
  BookOpen,
  FolderKanban,
  Users,
  UserCheck,
  LogOut,
  X,
} from "lucide-react";

export const ADMIN_NAV_ITEMS = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard },
  { id: "student-fees", label: "Student Fees", icon: GraduationCap },
  { id: "ai-reminders", label: "Fee Reminders", icon: MessageSquare },
  { id: "payroll", label: "Salary & Payroll", icon: Wallet },
  { id: "expenses", label: "Branch Expenses", icon: Receipt },
  { id: "transactions", label: "Transactions", icon: ArrowLeftRight },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "approvals-ca", label: "Approvals & CA", icon: ShieldCheck },
];

export const BRANCH_OWNER_NAV_IDS = [
  "dashboard",
  "student-fees",
  "payroll",
  "expenses",
  "transactions",
];

export const STUDENT_NAV_ITEMS = [
  { id: "student-dashboard", label: "Home", icon: StudentDashboardIcon },
  {
    id: "student-profile",
    label: "My Profile",
    icon: StudentProfileIcon,
  },
  {
    id: "student-courses",
    label: "Courses & Batches",
    icon: StudentCoursesIcon,
  },
  {
    id: "student-attendance",
    label: "Attendance",
    icon: StudentAttendanceIcon,
  },
  {
    id: "student-assignments",
    label: "Assignments",
    icon: StudentAssignmentsIcon,
  },
  {
    id: "student-projects",
    label: "Projects",
    icon: StudentProjectsIcon,
  },
  {
    id: "student-performance",
    label: "Skills & Marks",
    icon: StudentPerformanceIcon,
  },
  {
    id: "student-internship",
    label: "Internship Diary",
    icon: StudentInternshipIcon,
  },
  {
    id: "student-challenges",
    label: "Challenge Arena",
    icon: StudentChallengesIcon,
  },
  {
    id: "student-communication",
    label: "Messages & Docs",
    icon: StudentCommunicationIcon,
  },
  {
    id: "student-fees-payments",
    label: "Fees & Receipts",
    icon: Wallet,
  },
  {
    id: "student-industry-internship",
    label: "Jobs & Internships",
    icon: Building2,
  },
];

export const TRAINER_NAV_ITEMS = [
  { id: 'trainer-dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'trainer-students', label: 'Students', icon: GraduationCap },
  { id: 'trainer-attendance', label: 'Attendance', icon: UserCheck },
  { id: 'trainer-lessons', label: 'Courses', icon: BookOpen },
  { id: 'trainer-assignments', label: 'Assignments', icon: BookOpen },
  { id: 'trainer-projects', label: 'Projects', icon: FolderKanban },
  { id: 'trainer-internships', label: 'Internships', icon: Briefcase },
  ...TRAINER_EXTRA_NAV,
  { id: 'trainer-payroll', label: 'My Salary', icon: Wallet },
];

export const INDUSTRY_NAV_ITEMS = [
  { id: "industry-dashboard", label: "Home", icon: LayoutDashboard },
  { id: "industry-opportunities", label: "Opportunities", icon: Briefcase },
  { id: "industry-talent", label: "Students", icon: Users },
  { id: "industry-hiring", label: "Applications", icon: UserCheck },
  { id: "industry-company", label: "Company & Chat", icon: Building2 },
];
export const BRANCH_OWNER_NAV_ITEMS = [
  { id: "bo-dashboard", label: "Home", icon: LayoutDashboard },
  { id: "bo-students", label: "Students", icon: GraduationCap },
  { id: "bo-trainers", label: "Trainers", icon: UserCheck },
  { id: "bo-courses", label: "Courses & Batches", icon: BookOpen },
  { id: "bo-academic", label: "Academics", icon: ShieldCheck },
  { id: "bo-operations", label: "Operations", icon: Building2 },
  { id: "bo-communication", label: "Messages", icon: MessageSquare },
  { id: "bo-reports", label: "Reports", icon: BarChart3 },
  { id: "dashboard", label: "Finance Overview", icon: Wallet },
  ...ADMIN_NAV_ITEMS.filter(
    (item) => item.id !== "dashboard" && BRANCH_OWNER_NAV_IDS.includes(item.id),
  ),
];

export default function Sidebar({
  activeModule,
  onSelectModule,
  currentRole,
  loggedInUser,
  onLogout,
  pendingApprovalsCount,
  mobileOpen,
  onCloseMobile,
  navItemsOverride,
}) {
  const navItems = navItemsOverride || (
    currentRole === "Student"
      ? STUDENT_NAV_ITEMS
      : currentRole === "Trainer / Mentor"
        ? TRAINER_NAV_ITEMS
        : currentRole === "Industry / Company"
          ? INDUSTRY_NAV_ITEMS
          : currentRole === "Branch Owner"
            ? BRANCH_OWNER_NAV_ITEMS
              : ADMIN_NAV_ITEMS
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#142B4A]/50 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex h-dvh w-68 shrink-0 flex-col bg-[#142B4A] text-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8EC5F5] text-[#142B4A]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wide text-white">
                Streamline Tech Erp
              </h1>
              <p className="text-[11px] text-[#8EC5F5]">
                {currentRole === "Student"
                  ? "Student Portal"
                  : currentRole === "Industry / Company"
                    ? "Industry Portal"
                    : currentRole === "Branch Owner"
                      ? "Branch Owner Portal"
                      : currentRole === "Trainer / Mentor"
                        ? "Trainer Portal"
                        : currentRole === "Super Admin"
                          ? "Super Admin Portal"
                          : "Finance Portal"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1 text-slate-300 hover:bg-[#8EC5F5]/20 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav
          className={`no-scrollbar flex-1 min-h-0 overflow-y-auto px-3 py-4 ${
            currentRole === "Branch Owner" || currentRole === "Student"
              ? "space-y-1.5"
              : "space-y-1"
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectModule(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all ${isActive
                    ? "bg-[#8EC5F5] text-[#142B4A] font-semibold shadow-xs"
                    : "text-slate-200 hover:bg-[#8EC5F5]/15 hover:text-white"
                  }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? "text-[#142B4A]" : "text-[#8EC5F5]"
                      }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>

                {item.id === "approvals-ca" && pendingApprovalsCount > 0 && (
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold ${isActive
                        ? "bg-[#142B4A] text-white"
                        : "bg-[#3478C8] text-white"
                      }`}
                  >
                    {pendingApprovalsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-4 space-y-2.5">
          <div className="flex items-center gap-2.5 px-1">
            {loggedInUser?.picture ? (
              <img
                src={loggedInUser.picture}
                alt={loggedInUser.name}
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3478C8] text-xs font-bold text-white">
                {(loggedInUser?.name || currentRole).charAt(0)}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {loggedInUser?.name || currentRole}
              </p>
              <p className="text-[11px] text-[#8EC5F5] truncate">
                {loggedInUser?.email}
              </p>
            </div>
          </div>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-slate-200 hover:bg-rose-500/20 hover:text-white transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
