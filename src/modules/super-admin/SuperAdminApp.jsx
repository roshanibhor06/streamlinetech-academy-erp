import { useState } from 'react';
import SuperAdminSidebar from './layout/SuperAdminSidebar';
import SuperAdminTopbar from './layout/SuperAdminTopbar';
import DashboardPage from './pages/DashboardPage';
import ComingSoonPage from './pages/ComingSoonPage';
import UsersRolesPage from './pages/UsersRolesPage';
import ApprovalsPage from './pages/ApprovalsPage';
import BranchOperationsPage from './pages/BranchOperationsPage';
import { SUPER_ADMIN_NAV } from './superAdminNav';

export default function SuperAdminApp({ user, onLogout }) {
  const [activeModule, setActiveModule] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);

  const active = SUPER_ADMIN_NAV.find((n) => n.id === activeModule);

  return (
    <div className="flex min-h-screen bg-[#F3F6FB] text-[#142B4A]">
      <SuperAdminSidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        user={user}
        onLogout={onLogout}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <SuperAdminTopbar
          pageTitle={active?.label || 'Dashboard'}
          user={user}
          onOpenMobileSidebar={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6">
                             {activeModule === 'dashboard' ? (
            <DashboardPage user={user} onNavigate={setActiveModule} />
          ) : activeModule === 'users-roles' ? (
            <UsersRolesPage />
          ) : activeModule === 'approvals' ? (
            <ApprovalsPage />
          ) : (
            <ComingSoonPage title={active?.label} />
          )}
                    {activeModule === 'dashboard' ? (
            <DashboardPage user={user} onNavigate={setActiveModule} />
          ) : activeModule === 'users-roles' ? (
            <UsersRolesPage />
          ) : activeModule === 'approvals' ? (
            <ApprovalsPage />
          ) : activeModule === 'branch-operations' ? (
            <BranchOperationsPage />
          ) : (
            <ComingSoonPage title={active?.label} />
          )}
        </main>
      </div>
    </div>
  );
}