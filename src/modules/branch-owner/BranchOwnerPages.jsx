import { useEffect, useRef, useState } from 'react';
import { MemoryRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import ModulePage from './pages/ModulePage.jsx';
import Reports from './pages/Reports.jsx';
import ExternalModule from './pages/ExternalModule.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { ProfileProvider } from './components/ProfileContext.jsx';
import { OwnerContext } from './components/OwnerContext.jsx';
import { api } from './services/api.js';
import { COURSES as SEED_COURSES } from './data/seeds.js';
import './styles/index.css';

const MODULE_TO_PATH = {
  'bo-dashboard': '/',
  'bo-students': '/students',
  'bo-trainers': '/trainers',
  'bo-courses': '/courses',
  'bo-academic': '/academic',
  'bo-operations': '/operations',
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
  api.configureBranch(user || {});
  const initialPath = MODULE_TO_PATH[activeModule] || '/';
  const [selectedCourse, setSelectedCourse] = useState('');
  const [courses, setCourses] = useState(() => SEED_COURSES.map((c) => c.name));

  useEffect(() => {
    api.preload().then(() => {
      const list = api.peek('courses', 'Course Management');
      if (Array.isArray(list) && list.length > 0) {
        setCourses([...new Set(list.map((c) => c.name))]);
      }
    });
  }, []);

  const handleOpenFinance = () => {
    if (onSelectModule) onSelectModule('student-fees');
  };

  return (
    <div className="bo-app">
      <MemoryRouter initialEntries={[initialPath]}>
        <ToastProvider>
          <ProfileProvider seed={seed}>
            <OwnerContext.Provider
              value={{
                onOpenFinance: handleOpenFinance,
                selectedCourse,
                setSelectedCourse,
              }}
            >
              <RouterSync activeModule={activeModule} onSelectModule={onSelectModule} />

              {/* Course filter strip */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2">
                <div className="text-xs text-slate-600">
                  Showing:{' '}
                  <span className="font-semibold text-[#142B4A]">
                    {selectedCourse || 'All Students'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="bo-global-course-filter"
                    className="text-xs font-medium text-slate-500"
                  >
                    Course
                  </label>
                  <select
                    id="bo-global-course-filter"
                    value={selectedCourse}
                    onChange={(e) => setSelectedCourse(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-[#F3F6FB] px-3 py-1 text-xs font-semibold text-[#142B4A] outline-none focus:border-[#3478C8]"
                  >
                    <option value="">All Students</option>
                    {courses.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <Routes>
                <Route index element={<Dashboard />} />
                <Route path="reports" element={<Reports />} />
                <Route path="development" element={<Navigate to="/" replace />} />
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
