import { getData } from "./api";
import {
  summarizeAttendance,
  calculateProfileCompletion,
} from "../utils/calculations";
import {
  currentStudent,
  educationDetails,
  attendanceRecords,
  assignments,
  onlineTests,
  enrolledCourses,
  milestones,
  recentActivities,
  academicPerformance,
} from "../data/mockData";

// In demo mode the dashboard is built from the other mock data sets.
// With a real backend, one endpoint (/dashboard) can return the same shape.
function buildDashboard() {
  const attendance = summarizeAttendance(attendanceRecords);
  const profile = calculateProfileCompletion(currentStudent, educationDetails);

  const pendingAssignments = assignments.filter(
    (a) => a.status === "Pending" || a.status === "Overdue",
  );
  const upcomingTests = onlineTests.filter((t) => t.status === "Upcoming");

  const academicProgress = Math.round(
    enrolledCourses.reduce((sum, c) => sum + c.progress, 0) /
      enrolledCourses.length,
  );

  const deadlines = [
    ...pendingAssignments.map((a) => ({
      id: `a-${a.id}`,
      title: a.title,
      type: "Assignment",
      date: a.dueDate,
    })),
    ...upcomingTests.map((t) => ({
      id: `t-${t.id}`,
      title: t.title,
      type: "Test",
      date: t.date,
    })),
    ...milestones
      .filter((m) => m.status !== "Completed")
      .map((m) => ({
        id: `m-${m.id}`,
        title: m.title,
        type: "Milestone",
        date: m.dueDate,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const averageScore = Math.round(
    academicPerformance.reduce((s, p) => s + p.score, 0) /
      academicPerformance.length,
  );

  return {
    student: currentStudent,
    profile,
    attendance,
    totalCourses: enrolledCourses.length,
    courses: enrolledCourses,
    pendingAssignments,
    upcomingTests,
    academicProgress,
    averageScore,
    deadlines,
    recentActivities,
  };
}

export const getDashboard = () => getData("/dashboard", buildDashboard());
