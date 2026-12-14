import { getData, sendData } from "./api";
import {
  internship,
  diaryEntries,
  evidenceFiles,
  completionChecklist,
} from "../data/mockData";

export const getInternship = () => getData("/internship", internship);
export const getDiaryEntries = () => getData("/internship/diary", diaryEntries);
export const saveDiaryEntry = (payload) =>
  sendData("post", "/internship/diary", payload);
export const deleteDiaryEntry = (id) =>
  sendData("delete", `/internship/diary/${id}`, null, { id });

export const getEvidence = () => getData("/internship/evidence", evidenceFiles);
export const uploadEvidence = (formData) =>
  sendData("post", "/internship/evidence", formData);

export const getCompletionChecklist = () =>
  getData("/internship/completion", completionChecklist);
