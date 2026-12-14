import { getData } from "./api";
import {
  enrolledBatches,
  enrolledCourses,
  syllabus,
  timetable,
  trainers,
} from "../data/mockData";

// Only the batches the signed-in student is enrolled in.
export const getEnrolledBatches = () =>
  getData("/students/me/batches", enrolledBatches);

// Each course, syllabus unit and timetable session carries a batchCode,
// so the screen can show one batch at a time.
export const getEnrolledCourses = () =>
  getData("/courses/enrolled", enrolledCourses);
export const getSyllabus = () => getData("/courses/syllabus", syllabus);
export const getTimetable = () => getData("/timetable", timetable);
export const getTrainers = () => getData("/trainers", trainers);
