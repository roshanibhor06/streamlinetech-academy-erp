import { createContext, useContext, useEffect, useState } from "react";
import {
  getStudentProfile,
  getEducationDetails,
} from "../services/studentService";

const StudentContext = createContext(null);

// Holds the admission record for the signed-in student (read-only).
export function StudentProvider({ children }) {
  const [student, setStudent] = useState(null);
  const [education, setEducation] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getStudentProfile(), getEducationDetails()])
      .then(([s, e]) => {
        if (!active) return;
        setStudent(s);
        setEducation(e);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
