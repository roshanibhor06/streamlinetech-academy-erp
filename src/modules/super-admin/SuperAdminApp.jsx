import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import Sidebar from '../../components/layout/Sidebar';
import Topbar from '../../components/layout/Topbar';
import CoursesPage from './pages/CoursesPage';
import AdmissionsPage from './pages/AdmissionsPage';
import DashboardPage from './pages/DashboardPage';
import UsersRolesPage from './pages/UsersRolesPage';
import ApprovalsPage from './pages/ApprovalsPage';
import BranchOperationsPage from './pages/BranchOperationsPage';
import AcademicsPage from './pages/AcademicsPage';
import FinancePage from './pages/FinancePage';
import IndustryPlacementsPage from './pages/IndustryPlacementsPage';
import StudentIntelligencePage from './pages/StudentIntelligencePage';
import ProfilesManagementPage from './pages/ProfilesManagementPage';
import CommunicationPage from './pages/CommunicationPage';
import ReportsBIPage from './pages/ReportsBIPage';
import AuditPage from './pages/AuditPage';
import OperationsPage from './pages/OperationsPage';
import { getBranches } from './api/superAdminApi';
import Footer from '../../components/layout/Footer';
import { SUPER_ADMIN_NAV } from './superAdminNav';

export default function SuperAdminApp({ user, financeData, onLogout, onUpdateTwoFactor }) {
  const [activeModule, setActiveModule] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [branches, setBranches] = useState([]);
  const [branchesLoading, setBranchesLoading] = useState(true);
  const [branchesError, setBranchesError] = useState('');
  const [selectedBranchKey, setSelectedBranchKey] = useState('all');
  const [profileTarget, setProfileTarget] = useState(null);

  const active = SUPER_ADMIN_NAV.find((item) => item.id === activeModule);

  useEffect(() => {
    let cancelled = false;
    getBranches()
      .then((data) => !cancelled && setBranches(data))
      .catch((error) => !cancelled && setBranchesError(error.message))
      .finally(() => !cancelled && setBranchesLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedBranch =
    selectedBranchKey === 'all'
      ? null
      : branches.find((b) => String(b.id) === String(selectedBranchKey)) || null;

  const selectedBranchId = selectedBranch ? Number(selectedBranch.id) : null;
  const selectedBranchName = selectedBranch ? selectedBranch.name : 'All Branches';

  const branchDropdown = (
    <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F3F6FB] px-2.5 py-1.5">
      <MapPin className="h-3.5 w-3.5 text-[#3478C8]" />
      <select
        id="admin-branch-filter"
        aria-label="Select branch"
        value={selectedBranchKey}
        onChange={(e) => setSelectedBranchKey(e.target.value)}
        disabled={branchesLoading}
        className="bg-transparent text-xs font-semibold text-[#142B4A] outline-none cursor-pointer"
      >
        <option value="all">All Branches</option>
        {branches.map((b) => (
          <option key={b.id} value={String(b.id)}>
            {b.name}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F3F6FB] text-[#142B4A]">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        currentRole="Super Admin"
        loggedInUser={user}
        onLogout={onLogout}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        navItemsOverride={SUPER_ADMIN_NAV}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          pageTitle={active?.label || 'Dashboard'}
          currentRole="Super Admin"
          loggedInUser={user}
          onUpdateTwoFactor={onUpdateTwoFactor}
          onOpenMobileSidebar={() => setMobileOpen(true)}
          rightSlot={branchDropdown}
          onNavigateTarget={(target) => setActiveModule(target)}
          onNotificationClick={(n) => {
            const type = String(n?.type || '').toLowerCase();
            if (type === 'approval' || type === 'ca' || type === 'transfer') {
              setActiveModule('approvals');
            } else if (type === 'audit') {
              setActiveModule('audit');
            } else if (type === 'query' || type === 'announcement') {
              setActiveModule('communication');
            } else if (type === 'profile') {
              setActiveModule('profiles');
            } else if (type === 'syllabus' || type === 'course') {
              setActiveModule('courses');
            } else if (type === 'industry' || type === 'offer') {
              setActiveModule('industry');
            }
          }}
        />

        <main className="flex-1 p-4 sm:p-6">
          {branchesError && (
            <p className="mb-4 text-sm font-medium text-rose-600">{branchesError}</p>
          )}

          {activeModule === 'dashboard' ? (
            <DashboardPage
              key={`${activeModule}-${selectedBranchKey}`}
              user={user}
              onNavigate={setActiveModule}
              branchId={selectedBranchId}
              branchName={selectedBranch ? selectedBranchName : null}
            />
          ) : activeModule === 'users-roles' ? (
            <UsersRolesPage key={`${activeModule}-${selectedBranchKey}`} branchId={selectedBranchId} />
          ) : activeModule === 'approvals' ? (
            <ApprovalsPage key={`${activeModule}-${selectedBranchKey}`} branchId={selectedBranchId} />
          ) : activeModule === 'branch-operations' ? (
            <BranchOperationsPage key={`${activeModule}-${selectedBranchKey}`} branchId={selectedBranchId} />
          ) : activeModule === 'academics' ? (
            <AcademicsPage key={`${activeModule}-${selectedBranchKey}`} branchId={selectedBranchId} />
          ) : activeModule === 'admissions' ? (
            <AdmissionsPage
              key={`${activeModule}-${selectedBranchKey}`}
              branchId={selectedBranchId}
              branchName={selectedBranchName}
            />
          ) : activeModule === 'courses' ? (
            <CoursesPage
              key={`${activeModule}-${selectedBranchKey}`}
              branchId={selectedBranchId}
              branchName={selectedBranchName}
            />
          ) : activeModule === 'finance' ? (
            <FinancePage
              key={`${activeModule}-${selectedBranchKey}`}
              branchId={selectedBranchId}
              branchName={selectedBranchName}
              financeData={financeData}
              onNavigate={setActiveModule}
            />
          ) : activeModule === 'industry' ? (
            <IndustryPlacementsPage
              key={`${activeModule}-${selectedBranchKey}`}
              branchName={selectedBranchName}
            />
          ) : activeModule === 'student-intelligence' ? (
            <StudentIntelligencePage
              key={`${activeModule}-${selectedBranchKey}`}
              branchId={selectedBranchId}
              branchName={selectedBranchName}
            />
          ) : activeModule === 'profiles' ? (
            <ProfilesManagementPage
              key={`${activeModule}-${selectedBranchKey}`}
              branchId={selectedBranchId}
              branchName={selectedBranchName}
              initialTarget={profileTarget}
              onClearInitialTarget={() => setProfileTarget(null)}
            />
          ) : activeModule === 'communication' ? (
            <CommunicationPage
              key={`${activeModule}-${selectedBranchKey}`}
              branchName={selectedBranchName}
              onEditProfile={(q) => {
                setProfileTarget({
                  role: q.requesterRole || 'Student',
                  identifier:
                    q.requesterRole === 'Branch Owner' || q.requesterRole === 'Trainer / Mentor'
                      ? q.requesterEmail || q.studentName
                      : q.studentId || q.studentName,
                });
                setActiveModule('profiles');
              }}
            />
          ) : activeModule === 'reports' ? (
            <ReportsBIPage
              key={`${activeModule}-${selectedBranchKey}`}
              branchId={selectedBranchId}
              branchName={selectedBranchName}
            />
          ) : activeModule === 'audit' ? (
            <AuditPage
              key={`${activeModule}-${selectedBranchKey}`}
              branchName={selectedBranchName}
            />
          ) : (
            <OperationsPage
              key={`${activeModule}-${selectedBranchKey}`}
              moduleId={activeModule}
              branchId={selectedBranchId}
              branchName={selectedBranchName}
            />
          )}
        </main>
        <Footer />
      </div>
    </div>
  );
}
