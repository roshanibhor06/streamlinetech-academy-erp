import { useEffect, useState } from 'react';
import { ArrowLeft, MapPin } from 'lucide-react';
import Sidebar from '../../components/layout/Sidebar';
import Topbar from '../../components/layout/Topbar';
import BranchModulePicker from './components/BranchModulePicker';
import CoursesPage from './pages/CoursesPage';
import DashboardPage from './pages/DashboardPage';
import UsersRolesPage from './pages/UsersRolesPage';
import ApprovalsPage from './pages/ApprovalsPage';
import BranchOperationsPage from './pages/BranchOperationsPage';
import AcademicsPage from './pages/AcademicsPage';
import FinancePage from './pages/FinancePage';
import OperationsPage from './pages/OperationsPage';
import { getBranches } from './api/superAdminApi';
import Footer from '../../components/layout/Footer';
import { SUPER_ADMIN_NAV } from './superAdminNav';

export default function SuperAdminApp({ user, onLogout, onUpdateTwoFactor }) {
  const [activeModule, setActiveModule] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [branches, setBranches] = useState([]);
  const [branchesLoading, setBranchesLoading] = useState(true);
  const [branchesError, setBranchesError] = useState('');
  const [selectedBranch, setSelectedBranch] = useState(null);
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

  const selectModule = (moduleId) => {
    setActiveModule(moduleId);
    setSelectedBranch(null);
  };

  const selectedBranchId = selectedBranch ? Number(selectedBranch.id) : null;

  return (
    <div className="flex min-h-screen bg-[#F3F6FB] text-[#142B4A]">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={selectModule}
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
        />
        <main className="flex-1 p-4 sm:p-6">
          {!selectedBranch ? (
            <BranchModulePicker
              moduleTitle={active?.label || 'Dashboard'}
              branches={branches}
              loading={branchesLoading}
              error={branchesError}
              onSelect={setSelectedBranch}
            />
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#142B4A]">
                  <MapPin className="h-4 w-4 text-[#3478C8]" />
                  {selectedBranch.name}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBranch(null)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#142B4A] hover:bg-[#F3F6FB]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Change branch
                </button>
              </div>
              {activeModule === 'dashboard' ? (
                <DashboardPage
                  key={`${activeModule}-${selectedBranchId}`}
                  user={user}
                  onNavigate={selectModule}
                  branchId={selectedBranchId}
                  branchName={selectedBranch.name}
                />
              ) : activeModule === 'users-roles' ? (
                <UsersRolesPage key={`${activeModule}-${selectedBranchId}`} branchId={selectedBranchId} />
              ) : activeModule === 'approvals' ? (
                <ApprovalsPage key={`${activeModule}-${selectedBranchId}`} branchId={selectedBranchId} />
              ) : activeModule === 'branch-operations' ? (
                <BranchOperationsPage key={`${activeModule}-${selectedBranchId}`} branchId={selectedBranchId} />
              ) : activeModule === 'academics' ? (
                <AcademicsPage key={`${activeModule}-${selectedBranchId}`} branchId={selectedBranchId} />
              ) : activeModule === 'courses' ? (
                <CoursesPage
                  key={`${activeModule}-${selectedBranchId}`}
                  branchId={selectedBranchId}
                  branchName={selectedBranch.name}
                />
              ) : activeModule === 'finance' ? (
                <FinancePage
                  key={`${activeModule}-${selectedBranchId}`}
                  branchId={selectedBranchId}
                  branchName={selectedBranch.name}
                />
              ) : (
                <OperationsPage
                  key={`${activeModule}-${selectedBranchId}`}
                  moduleId={activeModule}
                  branchId={selectedBranchId}
                  branchName={selectedBranch.name}
                />
              )}
            </div>
          )}
        </main>
        <Footer />
      </div>
    </div>
  );
}
