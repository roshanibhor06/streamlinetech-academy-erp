import { getData, sendData } from "./api";
import { attendanceRecords, leaveRequests, holidays } from "../data/mockData";

export const getAttendanceRecords = (month) =>
  getData("/attendance", attendanceRecords, { params: { month } });
export const getHolidays = () => getData("/attendance/holidays", holidays);

export const getLeaveRequests = () =>
  getData("/attendance/leaves", leaveRequests);
export const applyForLeave = (payload) =>
  sendData("post", "/attendance/leaves", payload);
export const cancelLeave = (id) =>
  sendData("delete", `/attendance/leaves/${id}`, null, { id });
