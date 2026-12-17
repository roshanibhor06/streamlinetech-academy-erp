// Shared calculations used by tables, the dashboard and reports. `get(module, feature)` returns rows.
import { inRange } from '../utils/dates.js';

export const LOW_ATT = 75; // attendance below this % is flagged
export const POOR_SCORE = 50; // average score below this is "poor"

export const SRC = {
  students: ['students', 'Registration & Records'],
  trainers: ['trainers', 'Trainer Records'],
  courses: ['courses', 'Course Management'],
  batches: ['courses', 'Batch Management'],
  trainerAlloc: ['trainers', 'Batch Allocation'],
  attendance: ['academic', 'Attendance'],
  assignments: ['academic', 'Assignments'],
  exams: ['academic', 'Examinations'],
  assessments: ['academic', 'Assessments'],
  projects: ['academic', 'Projects'],
  performance: ['academic', 'Performance Tracking'],
  progress: ['development', 'Progress Monitoring'],
  jobs: ['development', 'Jobs & Internships'],
  interviews: ['development', 'Interview Tracking'],
  placements: ['development', 'Placement Tracking'],
  fees: ['finance', 'Student Fee Records'],
  payments: ['finance', 'Payment Records'],
  grievances: ['communication', 'Grievances'],
  announcements: ['communication', 'Announcements'],
  support: ['communication', 'Support Requests'],
  audits: ['operations', 'Audit & Inspection'],
  timetable: ['operations', 'Timetable']
};
export const read = (get, key) => get(...SRC[key]);

// Per-student attendance %. "Late" counts as attended.
export function attendanceByStudent(get, from = '', to = '') {
  const m = {};
  read(get, 'attendance').filter((r) => inRange(r.date, from, to)).forEach((r) => {
    const o = m[r.studentCode] || (m[r.studentCode] = { studentCode: r.studentCode, studentName: r.studentName, batch: r.batch, total: 0, attended: 0 });
    o.total += 1;
    if (r.status !== 'Absent') o.attended += 1;
  });
  return Object.values(m).map((o) => ({ ...o, pct: Math.round((o.attended / o.total) * 100) }));
}

export const overallAttendance = (get, from, to) => {
  const rows = read(get, 'attendance').filter((r) => inRange(r.date, from, to));
  return rows.length ? Math.round((rows.filter((r) => r.status !== 'Absent').length / rows.length) * 100) : null;
};

export const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
export const sum = (arr) => arr.reduce((a, b) => a + (Number(b) || 0), 0);
export const countBy = (rows, key) => rows.reduce((m, r) => ({ ...m, [r[key]]: (m[r[key]] || 0) + 1 }), {});
