import { useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import Sidebar from "./components/layout/Sidebar";
import Topbar from "./components/layout/Topbar";
import ModulePlaceholder from "./components/common/ModulePlaceholder";
import ErrorBoundary from "./components/common/ErrorBoundary";
import { NAV_ITEMS } from "./config/navigation";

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

const PAGES = {
  "/dashboard": <Dashboard />,
  "/profile": <ProfileManagement />,
  "/courses": <CourseManagement />,
  "/attendance": <AttendanceManagement />,
  "/assignments": <AssignmentManagement />,
  "/projects": <ProjectManagement />,
  "/performance": <PerformanceTracking />,
  "/internship": <InternshipManagement />,
  "/challenge-arena": <PracticalChallengeArena />,
  "/communication": <CommunicationDocuments />,
  "/fees": <FeesPayments />,
  "/industry-internship": <IndustryInternship />,
};

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="student-module">
      <div className="app-shell">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <div className="main-area">
          <Topbar onMenuClick={() => setSidebarOpen(true)} />

          <main className="page-content">
            <ErrorBoundary>
              <Routes>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />

                {NAV_ITEMS.map((item) => (
                  <Route
                    key={item.id}
                    path={item.path}
                    element={
                      PAGES[item.path] || <ModulePlaceholder item={item} />
                    }
                  />
                ))}

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </ErrorBoundary>
          </main>
        </div>
      </div>
    </div>
  );
}
