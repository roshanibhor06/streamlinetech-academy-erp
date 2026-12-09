import { getData, sendData } from "./api";
import {
  assignments,
  onlineTests,
  quizzes,
  marksAndFeedback,
} from "../data/mockData";

export const getAssignments = () => getData("/assignments", assignments);
export const submitAssignment = (id, formData) =>
  sendData("post", `/assignments/${id}/submission`, formData);

export const getOnlineTests = () => getData("/tests", onlineTests);
export const getQuizzes = () => getData("/quizzes", quizzes);
export const submitQuiz = (id, answers) =>
  sendData("post", `/quizzes/${id}/attempt`, answers);

export const getMarksAndFeedback = () => getData("/marks", marksAndFeedback);
