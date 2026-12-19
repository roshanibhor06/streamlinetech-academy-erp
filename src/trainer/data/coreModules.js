import { B } from './batches';

const STATUS_COL = { key: 'status', label: 'Status', type: 'status' };
const STATUS_FIELD = { name: 'status', label: 'Status', type: 'status' };
const BATCH_FIELD = { name: 'batch', label: 'Batch', type: 'batch' };

export const STUDENTS_CONFIG = {
  title: 'Students',
  subtitle: 'View and manage students batch-wise within your authorized scope.',
  addLabel: 'Add Student',
  idPrefix: 'ST-',
  startNumber: 24000,
  searchKey: 'name',
  batchWise: true,
  summary: [
    { label: 'Total students' },
    { label: 'Active', field: 'status', value: 'Active' },
    { label: 'Pending review', field: 'status', value: 'Pending' },
  ],
  columns: [
    { key: 'id', label: 'Reference' },
    { key: 'name', label: 'Student', sub: true },
    { key: 'course', label: 'Course' },
    { key: 'branch', label: 'Branch' },
    STATUS_COL,
  ],
  fields: [
    { name: 'name', label: 'Student name', placeholder: 'e.g. Rahul Verma' },
    BATCH_FIELD,
    { name: 'course', label: 'Course', placeholder: 'e.g. Full Stack Development' },
    { name: 'branch', label: 'Branch', placeholder: 'e.g. Pune Hinjawadi' },
    STATUS_FIELD,
  ],
  data: [
    { id: 'ST-24091', name: 'Ananya Sharma', batch: B.FS24, course: 'Full Stack Development', branch: 'Bengaluru Central', status: 'Active', updated: 'Updated 2 hours ago' },
    { id: 'ST-24092', name: 'Rahul Verma', batch: B.FS24, course: 'Full Stack Development', branch: 'Bengaluru Central', status: 'Pending', updated: 'Updated 3 hours ago' },
    { id: 'ST-24088', name: 'Karan Patel', batch: B.DA12, course: 'Data Analytics', branch: 'Pune Hinjawadi', status: 'Active', updated: 'Updated 2 hours ago' },
    { id: 'ST-24085', name: 'Neha Joshi', batch: B.DA12, course: 'Data Analytics', branch: 'Pune Hinjawadi', status: 'Active', updated: 'Updated 1 day ago' },
    { id: 'ST-24076', name: 'Meera Iyer', batch: B.UX07, course: 'UI/UX Design', branch: 'Bengaluru Central', status: 'Pending', updated: 'Updated 2 hours ago' },
    { id: 'ST-24063', name: 'Aditya Singh', batch: B.CD05, course: 'Cloud & DevOps', branch: 'Hyderabad', status: 'Active', updated: 'Updated 2 hours ago' },
    { id: 'ST-24051', name: 'Sara Khan', batch: B.DA09, course: 'Data Analytics', branch: 'Pune Hinjawadi', status: 'Inactive', updated: 'Updated 2 hours ago' },
  ],
};

export const ATTENDANCE_CONFIG = {
  title: 'Attendance & Leave',
  subtitle: 'Mark daily attendance batch-wise and verify leave requests.',
  addLabel: 'Mark Attendance',
  idPrefix: 'AT-',
  startNumber: 24000,
  searchKey: 'name',
  batchWise: true,
  summary: [
    { label: 'Present today', field: 'status', value: 'Present' },
    { label: 'Late entries', field: 'status', value: 'Late' },
    { label: 'Absent', field: 'status', value: 'Absent' },
  ],
  columns: [
    { key: 'id', label: 'Reference' },
    { key: 'name', label: 'Student' },
    { key: 'date', label: 'Date' },
    { key: 'status', label: 'Attendance', type: 'status' },
    { key: 'note', label: 'Note' },
  ],
  fields: [
    { name: 'name', label: 'Student name', placeholder: 'e.g. Ananya Sharma' },
    BATCH_FIELD,
    { name: 'date', label: 'Date', placeholder: 'e.g. 17 Dec 2026' },
    { name: 'status', label: 'Attendance', type: 'select', options: ['Present', 'Late', 'Absent'], pill: true },
    { name: 'note', label: 'Note (optional)', placeholder: 'e.g. Medical leave' },
  ],
  data: [
    { id: 'AT-24091', name: 'Ananya Sharma', batch: B.FS24, date: '17 Dec 2026', status: 'Present', note: 'On time', updated: 'Marked today' },
    { id: 'AT-24092', name: 'Rahul Verma', batch: B.FS24, date: '17 Dec 2026', status: 'Late', note: 'Late entry', updated: 'Marked today' },
    { id: 'AT-24088', name: 'Karan Patel', batch: B.DA12, date: '17 Dec 2026', status: 'Present', note: 'On time', updated: 'Marked today' },
    { id: 'AT-24085', name: 'Neha Joshi', batch: B.DA12, date: '17 Dec 2026', status: 'Present', note: 'On time', updated: 'Marked today' },
    { id: 'AT-24076', name: 'Meera Iyer', batch: B.UX07, date: '17 Dec 2026', status: 'Late', note: 'Late entry', updated: 'Marked today' },
    { id: 'AT-24063', name: 'Aditya Singh', batch: B.CD05, date: '17 Dec 2026', status: 'Present', note: 'On time', updated: 'Marked today' },
    { id: 'AT-24051', name: 'Sara Khan', batch: B.DA09, date: '17 Dec 2026', status: 'Absent', note: 'Leave requested', updated: 'Marked today' },
  ],
};

export const LESSONS_CONFIG = {
  title: 'Lessons & Syllabus',
  subtitle: 'Plan lessons and track syllabus completion batch-wise.',
  addLabel: 'Add Lesson',
  idPrefix: 'LS-',
  startNumber: 1000,
  searchKey: 'title',
  batchWise: true,
  summary: [
    { label: 'Total lessons' },
    { label: 'In progress', field: 'status', value: 'Active' },
    { label: 'Behind schedule', field: 'status', value: 'Pending' },
  ],
  columns: [
    { key: 'id', label: 'Reference' },
    { key: 'title', label: 'Lesson', sub: true },
    { key: 'topic', label: 'Topic' },
    { key: 'progress', label: 'Progress' },
    STATUS_COL,
  ],
  fields: [
    { name: 'title', label: 'Lesson title', placeholder: 'e.g. React Basics' },
    BATCH_FIELD,
    { name: 'topic', label: 'Topic', placeholder: 'e.g. Module 4' },
    { name: 'progress', label: 'Progress', placeholder: 'e.g. 50%' },
    STATUS_FIELD,
  ],
  data: [
    { id: 'LS-1001', title: 'HTML & CSS Fundamentals', batch: B.FS24, topic: 'Module 1', progress: '100%', status: 'Active', updated: 'Completed last week' },
    { id: 'LS-1002', title: 'JavaScript Essentials', batch: B.FS24, topic: 'Module 2', progress: '80%', status: 'Active', updated: 'Updated 2 hours ago' },
    { id: 'LS-1003', title: 'SQL & Data Cleaning', batch: B.DA12, topic: 'Module 1', progress: '45%', status: 'Pending', updated: 'Updated 1 day ago' },
    { id: 'LS-1004', title: 'Docker & CI/CD Basics', batch: B.CD05, topic: 'Module 3', progress: '60%', status: 'Active', updated: 'Updated 3 hours ago' },
    { id: 'LS-1005', title: 'Wireframing & Prototyping', batch: B.UX07, topic: 'Module 2', progress: '0%', status: 'Inactive', updated: 'Not started' },
    { id: 'LS-1006', title: 'Python for Data', batch: B.DA09, topic: 'Module 1', progress: '30%', status: 'Pending', updated: 'Updated 2 days ago' },
  ],
};

export const ASSIGNMENTS_CONFIG = {
  title: 'Assignments & Assessments',
  subtitle: 'Create assignments, track submissions and evaluate batch-wise.',
  addLabel: 'Add Assignment',
  idPrefix: 'AS-',
  startNumber: 2000,
  searchKey: 'title',
  batchWise: true,
  summary: [
    { label: 'Total assignments' },
    { label: 'Open', field: 'status', value: 'Active' },
    { label: 'Under review', field: 'status', value: 'Pending' },
  ],
  columns: [
    { key: 'id', label: 'Reference' },
    { key: 'title', label: 'Assignment', sub: true },
    { key: 'dueDate', label: 'Due date' },
    { key: 'submissions', label: 'Submissions' },
    STATUS_COL,
  ],
  fields: [
    { name: 'title', label: 'Assignment title', placeholder: 'e.g. Build a Login Page' },
    BATCH_FIELD,
    { name: 'dueDate', label: 'Due date', placeholder: 'e.g. 30 Dec 2026' },
    { name: 'submissions', label: 'Submissions', placeholder: 'e.g. 10 / 30', default: '0 / 0' },
    STATUS_FIELD,
  ],
  data: [
    { id: 'AS-2001', title: 'Build a Responsive Portfolio', batch: B.FS24, dueDate: '20 Dec 2026', submissions: '30 / 34', status: 'Active', updated: 'Updated 2 hours ago' },
    { id: 'AS-2002', title: 'REST API with Node.js', batch: B.FS24, dueDate: '18 Dec 2026', submissions: '34 / 34', status: 'Pending', updated: 'Updated 1 day ago' },
    { id: 'AS-2003', title: 'SQL Joins Practice Sheet', batch: B.DA12, dueDate: '22 Dec 2026', submissions: '12 / 28', status: 'Active', updated: 'Updated 3 hours ago' },
    { id: 'AS-2004', title: 'Dockerize a Web App', batch: B.CD05, dueDate: '10 Dec 2026', submissions: '20 / 22', status: 'Inactive', updated: 'Closed last week' },
    { id: 'AS-2005', title: 'Mobile App Wireframes', batch: B.UX07, dueDate: '25 Dec 2026', submissions: '5 / 18', status: 'Active', updated: 'Updated just now' },
  ],
};