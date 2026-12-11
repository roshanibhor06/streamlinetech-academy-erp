import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import { MemoryRouter } from "react-router-dom";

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

const STUDENT_PAGES = {
  "student-dashboard": Dashboard,
  "student-profile": ProfileManagement,
  "student-courses": CourseManagement,
  "student-attendance": AttendanceManagement,
  "student-assignments": AssignmentManagement,
  "student-projects": ProjectManagement,
  "student-performance": PerformanceTracking,
  "student-internship": InternshipManagement,
  "student-challenges": PracticalChallengeArena,
  "student-communication": CommunicationDocuments,
};

export default function StudentModule({ activeModule }) {
  const ActivePage = STUDENT_PAGES[activeModule] || Dashboard;

  return (
    <MemoryRouter>
      <StudentProvider>
        <ActivePage />
      </StudentProvider>
    </MemoryRouter>
  );
}
