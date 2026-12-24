import { getData } from "./api";
import { currentStudent, educationDetails } from "../data/mockData";

const ADMISSIONS_STORAGE_KEY = "erp_super_admin_admissions_v1";
const SESSION_STORAGE_KEY = "erp_active_session_v1";

function findSignedInAdmission() {
  try {
    const rawAdmissions = localStorage.getItem(ADMISSIONS_STORAGE_KEY);
    if (!rawAdmissions) return null;
    const list = JSON.parse(rawAdmissions);
    if (!Array.isArray(list)) return null;

    const rawSession =
      localStorage.getItem(SESSION_STORAGE_KEY) ||
      sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (rawSession) {
      const session = JSON.parse(rawSession);
      const email = String(session?.email || "").trim().toLowerCase();
      if (email) {
        const byEmail = list.find(
          (a) => String(a.email || "").trim().toLowerCase() === email,
        );
        if (byEmail) return byEmail;
      }
    }

    return (
      list.find(
        (a) =>
          a.studentId === currentStudent.id ||
          String(a.email || "").trim().toLowerCase() ===
            currentStudent.email.toLowerCase(),
      ) || null
    );
  } catch {
    return null;
  }
}

function readActiveSession() {
  try {
    const rawSession =
      localStorage.getItem(SESSION_STORAGE_KEY) ||
      sessionStorage.getItem(SESSION_STORAGE_KEY);
    return rawSession ? JSON.parse(rawSession) : null;
  } catch {
    return null;
  }
}

// Read-only: the admissions / admin office records these details.
export const getStudentProfile = () => {
  const admitted = findSignedInAdmission();
  const session = readActiveSession();
  const sessionOverlay =
    session && session.role === "Student"
      ? {
          fullName: session.name || currentStudent.fullName,
          email: session.email || currentStudent.email,
          branch: session.branch || currentStudent.branch,
        }
      : {};

  if (admitted) {
    return getData("/students/me", {
      ...currentStudent,
      ...admitted,
      ...sessionOverlay,
      id: admitted.studentId || currentStudent.id,
      recordedBy: admitted.recordedBy || "Admin & Admissions Office",
    });
  }
  return getData("/students/me", {
    ...currentStudent,
    ...sessionOverlay,
  });
};

export const getEducationDetails = () => {
  const admitted = findSignedInAdmission();
  if (
    admitted &&
    Array.isArray(admitted.education) &&
    admitted.education.length > 0
  ) {
    return getData("/students/me/education", admitted.education);
  }
  return getData("/students/me/education", educationDetails);
};
