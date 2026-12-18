import { useEffect, useRef } from "react";
import {
  MemoryRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import "./styles/bootstrap.scoped.css";
import "bootstrap-icons/font/bootstrap-icons.css";

import "./styles/global.css";
import "./styles/layout.css";
import "./styles/components.css";
import "./styles/dashboard.css";
import "./styles/profile.css";
import "./styles/courses.css";
import "./styles/attendance.css";
import "./styles/assignments.css";
import "./styles/projects.css";
import "./styles/performance.css";
import "./styles/internship.css";
import "./styles/arena.css";
import "./styles/communication.css";

import { StudentProvider } from "./context/StudentContext";
import Dashboard from "./pages/Dashboard";
import ProfileManagement from "./pages/ProfileManagement";
import CourseManagement from "./pages/CourseManagement";
import AttendanceManagement from "./pages/AttendanceManagement";
import AssignmentManagement from "./pages/AssignmentManagement";
import ProjectManagement from "./pages/ProjectManagement";
import PerformanceTracking from "./pages/PerformanceTracking";
import InternshipManagement from "./pages/InternshipManagement";
import PracticalChallengeArena from "./pages/PracticalChallengeArena";
import CommunicationDocuments from "./pages/CommunicationDocuments";
import FeesPayments from "./pages/FeesPayments";
import IndustryInternship from "./pages/IndustryInternship";

const MODULE_TO_PATH = {
  "student-dashboard": "/dashboard",
  "student-profile": "/profile",
  "student-courses": "/courses",
  "student-attendance": "/attendance",
  "student-assignments": "/assignments",
  "student-projects": "/projects",
  "student-performance": "/performance",
  "student-internship": "/internship",
  "student-challenges": "/challenge-arena",
  "student-communication": "/communication",
  "student-fees-payments": "/fees",
  "student-industry-internship": "/industry-internship",
};

const PATH_TO_MODULE = Object.fromEntries(
  Object.entries(MODULE_TO_PATH).map(([mod, path]) => [path, mod]),
);

function StudentRoutes({ activeModule, onSelectModule }) {
  const navigate = useNavigate();
  const location = useLocation();
  const prevActiveModuleRef = useRef(activeModule);
  const prevPathnameRef = useRef(location.pathname);

  useEffect(() => {
    if (prevActiveModuleRef.current === activeModule) return;
    prevActiveModuleRef.current = activeModule;
    const targetPath = MODULE_TO_PATH[activeModule] || "/dashboard";
    if (location.pathname !== targetPath) {
      navigate(targetPath, { replace: true });
    }
  }, [activeModule, location.pathname, navigate]);

  useEffect(() => {
    if (prevPathnameRef.current === location.pathname) return;
    prevPathnameRef.current = location.pathname;
    const targetModule = PATH_TO_MODULE[location.pathname];
    if (targetModule && targetModule !== activeModule && onSelectModule) {
      prevActiveModuleRef.current = targetModule;
      onSelectModule(targetModule);
    }
  }, [activeModule, location.pathname, onSelectModule]);

  return (
    <Routes>
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/profile" element={<ProfileManagement />} />
      <Route path="/courses" element={<CourseManagement />} />
      <Route path="/attendance" element={<AttendanceManagement />} />
      <Route path="/assignments" element={<AssignmentManagement />} />
      <Route path="/projects" element={<ProjectManagement />} />
      <Route path="/performance" element={<PerformanceTracking />} />
      <Route path="/internship" element={<InternshipManagement />} />
      <Route path="/challenge-arena" element={<PracticalChallengeArena />} />
      <Route path="/communication" element={<CommunicationDocuments />} />
      <Route path="/fees" element={<FeesPayments />} />
      <Route path="/industry-internship" element={<IndustryInternship />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function StudentModule({ activeModule, onSelectModule }) {
  const initialPath = MODULE_TO_PATH[activeModule] || "/dashboard";

  return (
    <div className="student-module">
      <MemoryRouter initialEntries={[initialPath]}>
        <StudentProvider>
          <StudentRoutes
            activeModule={activeModule}
            onSelectModule={onSelectModule}
          />
        </StudentProvider>
      </MemoryRouter>
    </div>
  );
}
