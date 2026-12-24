import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  getStudentProfile,
  getEducationDetails,
} from "../services/studentService";
import { ERP_SYNC_EVENT } from "../../../utils/erpSyncStore";

const StudentContext = createContext(null);

// Holds the admission record for the signed-in student (read-only for students; editable by Admin).
export function StudentProvider({ children }) {
  const [student, setStudent] = useState(null);
  const [education, setEducation] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProfile = useCallback((isCancelled = () => false) => {
    Promise.all([getStudentProfile(), getEducationDetails()])
      .then(([s, e]) => {
        if (isCancelled()) return;
        setStudent(s);
        setEducation(e);
        setLoading(false);
      })
      .catch((err) => {
        if (isCancelled()) return;
        setError(err.message);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    loadProfile(() => !active);

    const refresh = () => loadProfile(() => !active);
    window.addEventListener(ERP_SYNC_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      active = false;
      window.removeEventListener(ERP_SYNC_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [loadProfile]);

  const value = { student, education, loading, error };

  return (
    <StudentContext.Provider value={value}>{children}</StudentContext.Provider>
  );
}

export function useStudent() {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error("useStudent must be used inside StudentProvider");
  return ctx;
}
