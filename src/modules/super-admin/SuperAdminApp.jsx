import { useState } from 'react';
import Sidebar from '../../components/layout/Sidebar';
import Topbar from '../../components/layout/Topbar';
import DashboardPage from './pages/DashboardPage';
import UsersRolesPage from './pages/UsersRolesPage';
import ApprovalsPage from './pages/ApprovalsPage';
import BranchOperationsPage from './pages/BranchOperationsPage';
import AcademicsPage from './pages/AcademicsPage';
import OperationsPage from './pages/OperationsPage';
import Footer from '../../components/layout/Footer';
import { SUPER_ADMIN_NAV } from './superAdminNav';

export default function SuperAdminApp({ user, onLogout, onUpdateTwoFactor }) {
  const [activeModule, setActiveModule] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const active = SUPER_ADMIN_NAV.find((item) => item.id === activeModule);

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
        />
        <main className="flex-1 p-4 sm:p-6">
          {activeModule === 'dashboard' ? (
            <DashboardPage user={user} onNavigate={setActiveModule} />
          ) : activeModule === 'users-roles' ? (
            <UsersRolesPage />
          ) : activeModule === 'approvals' ? (
            <ApprovalsPage />
          ) : activeModule === 'branch-operations' ? (
            <BranchOperationsPage />
          ) : activeModule === 'academics' ? (
            <AcademicsPage />
          ) : ['admissions', 'batches', 'finance', 'industry', 'student-intelligence', 'communication', 'reports', 'audit', 'system-control'].includes(activeModule) ? (
            <OperationsPage key={activeModule} moduleId={activeModule} />
          ) : (
            <OperationsPage moduleId="reports" />
          )}
        </main>
        <Footer />
      </div>
    </div>
  );
}
