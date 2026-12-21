import { getData } from "./api";
import { currentStudent, educationDetails } from "../data/mockData";

const ADMISSIONS_STORAGE_KEY = "erp_super_admin_admissions_v1";
const SESSION_STORAGE_KEY = "erp_active_session_v1";

function findSignedInAdmission() {
  try {
    const rawSession =
      localStorage.getItem(SESSION_STORAGE_KEY) ||
      sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!rawSession) return null;
    const session = JSON.parse(rawSession);
    const email = String(session?.email || "").trim().toLowerCase();
    if (!email) return null;

    const rawAdmissions = localStorage.getItem(ADMISSIONS_STORAGE_KEY);
    if (!rawAdmissions) return null;
    const list = JSON.parse(rawAdmissions);
    if (!Array.isArray(list)) return null;
    return list.find((a) => String(a.email || "").trim().toLowerCase() === email) || null;
  } catch {
    return null;
  }
}

// Read-only: the admissions office records these details.
// Students have no update endpoints. When the backend is built, it should
// also reject any student attempt to change this data (the real lock lives there).

export const getStudentProfile = () => {
  const admitted = findSignedInAdmission();
  if (admitted) {
    return getData("/students/me", {
      ...currentStudent,
      ...admitted,
      id: admitted.studentId || currentStudent.id,
      recordedBy: admitted.recordedBy || "Admissions Office",
    });
  }
  return getData("/students/me", currentStudent);
};

export const getEducationDetails = () => {
  const admitted = findSignedInAdmission();
  if (admitted && Array.isArray(admitted.education) && admitted.education.length > 0) {
    return getData("/students/me/education", admitted.education);
  }
  return getData("/students/me/education", educationDetails);
};
