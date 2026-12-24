import { getData, sendData } from "./api";
import { attendanceRecords, leaveRequests, holidays } from "../data/mockData";
import {
  cancelSyncedLeaveRequest,
  loadErpSyncState,
  submitSyncedLeaveRequest,
} from "../../../utils/erpSyncStore";

export function mergeAttendanceWithSync(
  baseRecords = attendanceRecords,
  studentId = "STL-2026-0142",
  studentName = "Rohan Deshmukh",
) {
  const overrides = (loadErpSyncState().attendanceOverrides || []).filter(
    (o) =>
      o.studentId === studentId ||
      (o.studentName &&
        studentName &&
        o.studentName.toLowerCase() === studentName.toLowerCase()),
  );
  if (!overrides.length) return baseRecords;

  const next = [...baseRecords];
  for (const ov of overrides) {
    const idx = next.findIndex((r) => r.date === ov.date);
    const entry = {
      id: idx >= 0 ? next[idx].id : ov.id,
      date: ov.date,
      status: ov.status,
      checkIn: ov.status === "Absent" ? null : "09:30",
      subject: ov.batch || "Daily Session",
      remarks: ov.note || ov.status,
    };
    if (idx >= 0) {
      next[idx] = { ...next[idx], ...entry };
    } else {
      next.unshift(entry);
    }
  }
  return next.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}

export function mergeLeavesWithSync(
  baseLeaves = leaveRequests,
  studentId = "STL-2026-0142",
  studentName = "Rohan Deshmukh",
) {
  const synced = (loadErpSyncState().leaveRequests || []).filter(
    (l) =>
      l.studentId === studentId ||
      (l.studentName &&
        studentName &&
        l.studentName.toLowerCase() === studentName.toLowerCase()),
  );
  const existingIds = new Set(synced.map((s) => s.id));
  return [...synced, ...baseLeaves.filter((b) => !existingIds.has(b.id))];
}

export const getAttendanceRecords = async (
  month,
  studentId = "STL-2026-0142",
  studentName = "Rohan Deshmukh",
) => {
  const base = await getData("/attendance", attendanceRecords, {
    params: { month },
  });
  return mergeAttendanceWithSync(base, studentId, studentName);
};

export const getHolidays = () => getData("/attendance/holidays", holidays);

export const getLeaveRequests = async (
  studentId = "STL-2026-0142",
  studentName = "Rohan Deshmukh",
) => {
  const base = await getData("/attendance/leaves", leaveRequests);
  return mergeLeavesWithSync(base, studentId, studentName);
};

export const applyForLeave = async (payload) => {
  const synced = submitSyncedLeaveRequest(payload);
  await sendData("post", "/attendance/leaves", payload, synced);
  return synced;
};

export const cancelLeave = async (id) => {
  cancelSyncedLeaveRequest(id);
  return sendData("delete", `/attendance/leaves/${id}`, null, { id });
};
