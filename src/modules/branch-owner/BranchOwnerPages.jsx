import { useEffect, useRef } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import ModulePage from './pages/ModulePage.jsx';
import Reports from './pages/Reports.jsx';
import ExternalModule from './pages/ExternalModule.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { ProfileProvider } from './components/ProfileContext.jsx';
import { OwnerContext } from './components/OwnerContext.jsx';
import './styles/index.css';

const MODULE_TO_PATH = {
  'bo-dashboard': '/',
  'bo-students': '/students',
  'bo-trainers': '/trainers',
  'bo-courses': '/courses',
  'bo-academic': '/academic',
  'bo-operations': '/operations',
  'bo-development': '/development',
  'bo-communication': '/communication',
  'bo-reports': '/reports',
  'bo-exam': '/exam',
};

const PATH_TO_MODULE = Object.fromEntries(
  Object.entries(MODULE_TO_PATH).map(([mod, path]) => [path, mod]),
);

function RouterSync({ activeModule, onSelectModule }) {
  const location = useLocation();
  const navigate = useNavigate();
  const prevModuleRef = useRef(activeModule);
  const lastPathRef = useRef(location.pathname);

  // Sync shell sidebar selection -> internal MemoryRouter path
  useEffect(() => {
    if (activeModule !== prevModuleRef.current) {
      prevModuleRef.current = activeModule;
      const targetPath = MODULE_TO_PATH[activeModule] || '/';
      if (location.pathname !== targetPath) {
        lastPathRef.current = targetPath;
        navigate(targetPath);
      }
    }
  }, [activeModule, location.pathname, navigate]);

  // Sync internal <Link> / navigate() -> shell activeModule
  useEffect(() => {
    if (location.pathname !== lastPathRef.current) {
      lastPathRef.current = location.pathname;
      const nextModule = PATH_TO_MODULE[location.pathname];
      if (nextModule && nextModule !== activeModule && onSelectModule) {
        prevModuleRef.current = nextModule;
        onSelectModule(nextModule);
      }
    }
  }, [location.pathname, activeModule, onSelectModule]);

  return null;
}

export default function BranchOwnerPages({ activeModule, onSelectModule, user }) {
  const seed = user ? { name: user.name, branch: user.branch } : undefined;
  const initialPath = MODULE_TO_PATH[activeModule] || '/';

  const handleOpenFinance = () => {
    if (onSelectModule) onSelectModule('student-fees');
  };

  return (
    <div className="bo-app">
      <MemoryRouter initialEntries={[initialPath]}>
        <ToastProvider>
          <ProfileProvider seed={seed}>
            <OwnerContext.Provider value={{ onOpenFinance: handleOpenFinance }}>
              <RouterSync activeModule={activeModule} onSelectModule={onSelectModule} />
              <Routes>
                <Route index element={<Dashboard />} />
                <Route path="reports" element={<Reports />} />
                <Route path="finance" element={<ExternalModule id="finance" />} />
                <Route path="exam" element={<ExternalModule id="exam" />} />
                <Route path=":moduleId" element={<ModulePage />} />
              </Routes>
            </OwnerContext.Provider>
          </ProfileProvider>
        </ToastProvider>
      </MemoryRouter>
    </div>
  );
}
