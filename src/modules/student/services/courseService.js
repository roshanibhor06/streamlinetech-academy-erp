import { getData } from "./api";
import {
  enrolledBatches,
  enrolledCourses,
  syllabus,
  timetable,
  trainers,
} from "../data/mockData";
import { getSyncedCourseSyllabus } from "../../../utils/erpSyncStore";

export function mergeSyllabusWithErpSync(
  baseCourses = enrolledCourses,
  baseSyllabus = syllabus,
) {
  return baseCourses.map((course) => {
    const synced = getSyncedCourseSyllabus(course.name);
    if (synced.length > 0) {
      return {
        courseId: course.id,
        units: synced.map((topic) => {
          const subs = Array.isArray(topic.subTopics) ? topic.subTopics : [];
          const hasDoneSub = subs.some((st) => st.completed);
          return {
            id: topic.id,
            title: topic.module,
            duration: topic.hours ? `${topic.hours} hrs` : "",
            trainerId: course.trainerId,
            completedBy: topic.completedBy || "",
            subTopics: subs,
            topics: subs.map((st) => st.title),
            status: topic.completed
              ? "Completed"
              : hasDoneSub
                ? "In Progress"
                : "Pending",
          };
        }),
      };
    }

    const fallback = baseSyllabus.find((s) => s.courseId === course.id);
    return fallback || { courseId: course.id, units: [] };
  });
}

// Only the batches the signed-in student is enrolled in.
export const getEnrolledBatches = () =>
  getData("/students/me/batches", enrolledBatches);

// Each course, syllabus unit and timetable session carries a batchCode,
// so the screen can show one batch at a time.
export const getEnrolledCourses = () =>
  getData("/courses/enrolled", enrolledCourses);

export const getSyllabus = async () => {
  const base = await getData("/courses/syllabus", syllabus);
  return mergeSyllabusWithErpSync(enrolledCourses, base);
};

export const getTimetable = () => getData("/timetable", timetable);
export const getTrainers = () => getData("/trainers", trainers);
