import { getData } from "./api";
import { currentStudent, educationDetails } from "../data/mockData";

// Read-only: the admissions office records these details.
// Students have no update endpoints. When the backend is built, it should
// also reject any student attempt to change this data (the real lock lives there).

export const getStudentProfile = () => getData("/students/me", currentStudent);
export const getEducationDetails = () =>
  getData("/students/me/education", educationDetails);
