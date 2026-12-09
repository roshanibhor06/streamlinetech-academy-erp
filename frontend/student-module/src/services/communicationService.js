import { getData, sendData } from "./api";
import {
  notifications,
  announcements,
  studentQueries,
  certificates,
  downloadableReports,
} from "../data/mockData";

export const getNotifications = () => getData("/notifications", notifications);
export const markAllNotificationsRead = () =>
  sendData("put", "/notifications/read-all", null, { ok: true });

export const getAnnouncements = () => getData("/announcements", announcements);

export const getStudentQueries = () => getData("/queries", studentQueries);
export const submitQuery = (payload) => sendData("post", "/queries", payload);

export const getCertificates = () => getData("/certificates", certificates);
export const getDownloadableReports = () =>
  getData("/reports", downloadableReports);
