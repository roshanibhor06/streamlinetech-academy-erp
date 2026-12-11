import { getData } from "./api";
import {
  academicPerformance,
  performanceTrend,
  technicalSkills,
  softSkills,
  skillPassport,
  performanceReports,
  progressTimeline,
} from "../data/mockData";

export const getAcademicPerformance = () =>
  getData("/performance/academic", academicPerformance);
export const getPerformanceTrend = () =>
  getData("/performance/trend", performanceTrend);
export const getTechnicalSkills = () =>
  getData("/performance/skills/technical", technicalSkills);
export const getSoftSkills = () =>
  getData("/performance/skills/soft", softSkills);
export const getSkillPassport = () =>
  getData("/performance/skill-passport", skillPassport);
export const getPerformanceReports = () =>
  getData("/performance/reports", performanceReports);
export const getProgressTimeline = () =>
  getData("/performance/timeline", progressTimeline);
