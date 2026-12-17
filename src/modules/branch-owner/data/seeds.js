// Demo records so every screen has something to show. Stored in the browser only.
// Reset with the "Reset demo data" button in the profile menu, or clear Local Storage.
const mk = (keys, rows) => rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i]])));
const sc = (n) => `ST-PUN-2026-${String(n).padStart(4, '0')}`;

export const COURSES = mk(
  ['code', 'name', 'category', 'duration', 'fee', 'startDate', 'endDate', 'description', 'status'],
  [
    ['CRS-PUN-0001', 'Full Stack Development', 'Technology', '24 weeks', 65000, '2026-01-05', '2027-12-31', 'HTML, CSS, JavaScript, React, Node.js and SQL with two capstone projects.', 'Active'],
    ['CRS-PUN-0002', 'Data Science & AI', 'Technology', '28 weeks', 80000, '2026-01-05', '2027-12-31', 'Python, statistics, machine learning, deep learning and model deployment.', 'Active'],
    ['CRS-PUN-0003', 'Digital Marketing', 'Marketing', '12 weeks', 30000, '2026-01-05', '2027-12-31', 'SEO, SEM, social media, email marketing and analytics.', 'Active'],
    ['CRS-PUN-0004', 'UI/UX Design', 'Design', '16 weeks', 45000, '2026-01-05', '2027-12-31', 'Design thinking, Figma, prototyping and usability testing.', 'Active'],
    ['CRS-PUN-0005', 'Cloud & DevOps', 'Technology', '20 weeks', 55000, '2027-01-04', '2027-12-31', 'Linux, AWS, Docker, Kubernetes and CI/CD pipelines.', 'Upcoming']
  ]
);

export const BATCHES = mk(
  ['batchCode', 'name', 'course', 'trainer', 'startDate', 'endDate', 'startTime', 'endTime', 'capacity', 'status'],
  [
    ['BAT-PUN-0001', 'FSD-A', 'Full Stack Development', 'Rohan Deshmukh', '2026-08-03', '2027-01-29', '09:00', '11:00', 30, 'Running'],
    ['BAT-PUN-0002', 'DS-A', 'Data Science & AI', 'Meera Kulkarni', '2026-07-06', '2027-01-22', '11:30', '13:30', 25, 'Running'],
    ['BAT-PUN-0003', 'DM-A', 'Digital Marketing', 'Sanjay Joshi', '2026-09-14', '2026-12-04', '14:00', '16:00', 20, 'Completed'],
    ['BAT-PUN-0004', 'UX-A', 'UI/UX Design', 'Neha Patil', '2026-10-05', '2027-01-22', '16:00', '18:00', 20, 'Running'],
    ['BAT-PUN-0005', 'FSD-B', 'Full Stack Development', 'Rohan Deshmukh', '2027-01-11', '2027-06-25', '09:00', '11:00', 30, 'Upcoming'],
    ['BAT-PUN-0006', 'DO-A', 'Cloud & DevOps', 'Vikram Shinde', '2027-01-18', '2027-06-04', '11:30', '13:30', 25, 'Upcoming']
  ]
);

export const SYLLABUS = mk(
  ['course', 'module', 'topics', 'hours', 'status'],
  [
    ['Full Stack Development', 'Web Foundations', 'HTML5, CSS3, responsive layouts, Git', 30, 'Completed'],
    ['Full Stack Development', 'JavaScript & React', 'ES6, hooks, routing, state management', 60, 'In Progress'],
    ['Full Stack Development', 'Backend & Databases', 'REST APIs, authentication, SQL design', 60, 'Pending'],
    ['Data Science & AI', 'Python & Statistics', 'NumPy, pandas, probability, EDA', 50, 'Completed'],
    ['Data Science & AI', 'Machine Learning', 'Regression, classification, model evaluation', 70, 'In Progress'],
    ['Digital Marketing', 'SEO & Content', 'Keyword research, on-page SEO, content calendar', 20, 'Completed'],
    ['UI/UX Design', 'Design Thinking', 'Research, personas, journey maps, wireframes', 24, 'Completed']
  ]
);

const STU_KEYS = ['studentCode', 'name', 'dob', 'gender', 'phone', 'email', 'guardian', 'address', 'qualification', 'college', 'yearOfPassing', 'percentage', 'course', 'batch', 'registrationDate', 'admissionDate', 'status', 'statusReason', 'statusSince'];
export const STUDENTS = mk(STU_KEYS, [
  [sc(1), 'Aarav Patil', '2003-04-12', 'Male', '9822001101', 'aarav.patil@example.com', 'Suresh Patil', 'Kothrud, Pune', 'B.Sc Computer Science', 'Fergusson College', 2024, 78.5, 'Full Stack Development', 'FSD-A', '2026-07-20', '2026-08-01', 'Active', '', ''],
  [sc(2), 'Diya Sharma', '2002-09-25', 'Female', '9822001102', 'diya.sharma@example.com', 'Ramesh Sharma', 'Baner, Pune', 'B.E. Information Technology', 'COEP', 2024, 82.1, 'Data Science & AI', 'DS-A', '2026-06-22', '2026-07-06', 'Active', '', ''],
  [sc(3), 'Kabir Mehta', '2001-01-30', 'Male', '9822001103', 'kabir.mehta@example.com', 'Anil Mehta', 'Hadapsar, Pune', 'BCA', 'MIT-WPU', 2023, 71, 'Full Stack Development', 'FSD-A', '2026-07-25', '2026-08-03', 'Active', '', ''],
  [sc(4), 'Isha Kulkarni', '2004-06-18', 'Female', '9822001104', 'isha.kulkarni@example.com', 'Meena Kulkarni', 'Aundh, Pune', 'B.Com', 'SP College', 2025, 69.4, 'UI/UX Design', 'UX-A', '2026-09-18', '2026-10-05', 'Active', '', ''],
  [sc(5), 'Rahul Jadhav', '2000-11-02', 'Male', '9822001105', 'rahul.jadhav@example.com', 'Dinesh Jadhav', 'Pimpri, Pune', 'B.E. Mechanical', 'PICT', 2022, 65, 'Digital Marketing', 'DM-A', '2026-08-28', '2026-09-14', 'Completed', 'Course completed', '2026-12-04'],
  [sc(6), 'Sneha Pawar', '2003-02-14', 'Female', '9822001106', 'sneha.pawar@example.com', 'Vijay Pawar', 'Wakad, Pune', 'BBA', 'Symbiosis', 2024, 74, 'Digital Marketing', 'DM-A', '2026-08-30', '2026-09-14', 'Completed', 'Course completed', '2026-12-04'],
  [sc(7), 'Arjun Nair', '2002-07-08', 'Male', '9822001107', 'arjun.nair@example.com', 'Gopal Nair', 'Viman Nagar, Pune', 'B.Tech Computer Science', 'VIT Pune', 2024, 80.3, 'Data Science & AI', 'DS-A', '2026-06-25', '2026-07-06', 'Active', '', ''],
  [sc(8), 'Pooja Deshmukh', '2003-12-21', 'Female', '9822001108', 'pooja.deshmukh@example.com', 'Prakash Deshmukh', 'Katraj, Pune', 'BCA', 'Modern College', 2024, 77, 'Full Stack Development', 'FSD-A', '2026-07-22', '2026-08-03', 'Inactive', 'Medical leave', '2026-11-10'],
  [sc(9), 'Aditya Bhosale', '2001-05-05', 'Male', '9822001109', 'aditya.bhosale@example.com', 'Sandeep Bhosale', 'Karve Nagar, Pune', 'B.Sc IT', 'Garware College', 2023, 68, 'UI/UX Design', 'UX-A', '2026-09-20', '2026-10-05', 'Active', '', ''],
  [sc(10), 'Riya Singh', '2004-03-27', 'Female', '9822001110', 'riya.singh@example.com', 'Rajesh Singh', 'Kharadi, Pune', 'B.Sc Statistics', 'Fergusson College', 2025, 85, 'Data Science & AI', 'DS-A', '2026-06-28', '2026-07-06', 'Active', '', ''],
  [sc(11), 'Omkar Gaikwad', '2002-10-10', 'Male', '9822001111', 'omkar.gaikwad@example.com', 'Shivaji Gaikwad', 'Nigdi, Pune', 'Diploma Computer Engg.', 'Govt. Polytechnic', 2022, 72, 'Full Stack Development', 'FSD-A', '2026-07-28', '2026-08-03', 'Dropped', 'Joined a full-time job', '2026-10-15'],
  [sc(12), 'Tanvi Kale', '2005-01-19', 'Female', '9822001112', 'tanvi.kale@example.com', 'Mangesh Kale', 'Sinhagad Road, Pune', 'HSC (Science)', 'Abhinav College', 2023, 76, 'Full Stack Development', 'FSD-A', '2026-12-07', '2026-12-07', 'Active', '', '']
]);

const nameOf = (code) => STUDENTS.find((s) => s.studentCode === code)?.name || '';
const sn = (n) => [sc(n), nameOf(sc(n))];

export const DOCUMENTS = mk(
  ['studentCode', 'studentName', 'docType', 'fileName', 'uploadedOn', 'status'],
  [
    [...sn(1), 'Aadhaar Card', 'aadhaar_aarav.pdf (220 KB)', '2026-07-20', 'Verified'],
    [...sn(1), 'Degree Marksheet', 'marksheet_aarav.pdf (480 KB)', '2026-07-20', 'Verified'],
    [...sn(2), 'Aadhaar Card', 'aadhaar_diya.pdf (205 KB)', '2026-06-22', 'Verified'],
    [...sn(4), 'Passport Photo', 'photo_isha.jpg (90 KB)', '2026-09-18', 'Pending'],
    [...sn(9), 'Aadhaar Card', 'aadhaar_aditya.pdf (310 KB)', '2026-09-20', 'Rejected'],
    [...sn(12), 'HSC Marksheet', 'hsc_tanvi.pdf (350 KB)', '2026-12-07', 'Pending']
  ]
);

export const TRANSFERS = mk(
  ['reference', 'studentCode', 'studentName', 'toBranch', 'requestedOn', 'reason', 'status'],
  [
    ['TRF-PUN-0001', ...sn(8), 'Nashik', '2026-11-28', 'Family relocating to Nashik', 'Pending'],
    ['TRF-PUN-0002', ...sn(4), 'Mumbai Central', '2026-10-20', 'Closer to new workplace', 'Approved'],
    ['TRF-PUN-0003', ...sn(9), 'Nagpur', '2026-12-02', 'Moving cities', 'Pending']
  ]
);

export const TRAINERS = mk(
  ['trainerCode', 'name', 'phone', 'email', 'expertise', 'qualification', 'experience', 'joiningDate', 'employmentType', 'monthlyPay', 'status'],
  [
    ['TR-PUN-0001', 'Rohan Deshmukh', '9890011001', 'rohan.d@streamline.example', 'React, Node.js', 'M.Tech CSE', 8, '2021-06-14', 'Full-time', 62000, 'Active'],
    ['TR-PUN-0002', 'Meera Kulkarni', '9890011002', 'meera.k@streamline.example', 'Machine Learning, Python', 'Ph.D. Statistics', 10, '2020-02-03', 'Full-time', 78000, 'Active'],
    ['TR-PUN-0003', 'Sanjay Joshi', '9890011003', 'sanjay.j@streamline.example', 'SEO, Social Media', 'MBA Marketing', 6, '2022-09-01', 'Part-time', 32000, 'Active'],
    ['TR-PUN-0004', 'Neha Patil', '9890011004', 'neha.p@streamline.example', 'UI/UX, Figma', 'M.Des', 5, '2023-01-16', 'Contract', 48000, 'Active'],
    ['TR-PUN-0005', 'Vikram Shinde', '9890011005', 'vikram.s@streamline.example', 'AWS, Docker, Kubernetes', 'B.E. Computer', 9, '2024-04-22', 'Full-time', 70000, 'On Leave']
  ]
);

export const AVAILABILITY = mk(
  ['trainer', 'days', 'fromTime', 'toTime', 'status'],
  [
    ['Rohan Deshmukh', 'Monday - Friday', '09:00', '17:00', 'Available'],
    ['Meera Kulkarni', 'Monday - Saturday', '10:00', '16:00', 'Available'],
    ['Sanjay Joshi', 'Monday, Wednesday, Friday', '13:00', '18:00', 'Available'],
    ['Neha Patil', 'Tuesday - Saturday', '14:00', '19:00', 'Available'],
    ['Vikram Shinde', 'Monday - Friday', '09:00', '17:00', 'Unavailable']
  ]
);

export const ALLOCATIONS = mk(
  ['trainer', 'batch', 'hoursPerWeek', 'fromDate', 'toDate', 'status'],
  [
    ['Rohan Deshmukh', 'FSD-A', 10, '2026-08-03', '2027-01-29', 'Active'],
    ['Rohan Deshmukh', 'FSD-B', 10, '2027-01-11', '2027-06-25', 'Pending'],
    ['Meera Kulkarni', 'DS-A', 12, '2026-07-06', '2027-01-22', 'Active'],
    ['Sanjay Joshi', 'DM-A', 8, '2026-09-14', '2026-12-04', 'Completed'],
    ['Neha Patil', 'UX-A', 10, '2026-10-05', '2027-01-22', 'Active'],
    ['Vikram Shinde', 'DO-A', 10, '2027-01-18', '2027-06-04', 'Pending']
  ]
);

export const TRAINER_PERF = mk(
  ['trainer', 'period', 'rating', 'passRate', 'feedbackScore', 'status'],
  [
    ['Rohan Deshmukh', 'Jul - Dec 2026', 4.5, 88, 92, 'Excellent'],
    ['Meera Kulkarni', 'Jul - Dec 2026', 4.8, 94, 96, 'Excellent'],
    ['Sanjay Joshi', 'Jul - Dec 2026', 4.1, 85, 84, 'Good'],
    ['Neha Patil', 'Jul - Dec 2026', 3.9, 80, 79, 'Good'],
    ['Vikram Shinde', 'Jul - Dec 2026', 3.4, 70, 68, 'Average']
  ]
);

// ---- Attendance: 11 class days for the students of running batches -----------------------
const DAYS = ['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08'];
const ATT_STUDENTS = [1, 2, 3, 4, 7, 8, 9, 10, 12];
const statusFor = (n, d) => {
  if (n === 8) return d < 4 ? 'Present' : 'Absent';
  if (n === 9) return d % 2 === 1 ? 'Absent' : 'Present';
  if (n === 3) return d === 6 ? 'Late' : d === 8 ? 'Absent' : 'Present';
  if (n === 1) return d === 7 ? 'Absent' : 'Present';
  if (n === 4) return d === 5 ? 'Absent' : 'Present';
  return 'Present';
};
export const ATTENDANCE = ATT_STUDENTS.flatMap((n) => DAYS.map((date, d) => {
  const st = STUDENTS.find((s) => s.studentCode === sc(n));
  return { date, batch: st.batch, studentCode: st.studentCode, studentName: st.name, status: statusFor(n, d), remarks: '' };
})).filter((r) => !(r.studentCode === sc(12) && r.date < '2026-12-07'))
  .sort((a, b) => (a.date === b.date ? a.studentCode.localeCompare(b.studentCode) : b.date.localeCompare(a.date)));

export const ASSIGNMENTS = mk(
  ['reference', 'title', 'batch', 'assignedOn', 'dueDate', 'submitted', 'total', 'status'],
  [
    ['ASG-PUN-0001', 'React Todo App', 'FSD-A', '2026-11-20', '2026-11-30', 3, 4, 'Closed'],
    ['ASG-PUN-0002', 'REST API with Express', 'FSD-A', '2026-12-02', '2026-12-12', 1, 4, 'Open'],
    ['ASG-PUN-0003', 'Linear Regression Notebook', 'DS-A', '2026-11-25', '2026-12-05', 2, 4, 'Overdue'],
    ['ASG-PUN-0004', 'Mobile App Wireframes', 'UX-A', '2026-12-01', '2026-12-14', 1, 2, 'Open'],
    ['ASG-PUN-0005', 'SEO Audit Report', 'DM-A', '2026-11-10', '2026-11-20', 2, 2, 'Closed']
  ]
);

// Synced from the separate Examination module (read-only here).
export const EXAMS = mk(
  ['reference', 'title', 'batch', 'examDate', 'startTime', 'maxMarks', 'avgMarks', 'passPct', 'status'],
  [
    ['EXM-0101', 'Web Foundations Test', 'FSD-A', '2026-09-25', '10:00', 50, 36, 92, 'Completed'],
    ['EXM-0102', 'JavaScript Mid-term', 'FSD-A', '2026-11-05', '10:00', 100, 68, 85, 'Completed'],
    ['EXM-0103', 'Python & Statistics', 'DS-A', '2026-09-30', '11:30', 100, 74, 100, 'Completed'],
    ['EXM-0104', 'Digital Marketing Final', 'DM-A', '2026-12-01', '14:00', 100, 71, 100, 'Completed'],
    ['EXM-0105', 'React Practical', 'FSD-A', '2026-12-18', '10:00', 100, '', '', 'Scheduled'],
    ['EXM-0106', 'Design Thinking Test', 'UX-A', '2026-12-16', '16:00', 50, '', '', 'Scheduled']
  ]
);

export const ASSESSMENTS = mk(
  ['title', 'type', 'batch', 'date', 'avgScore', 'status'],
  [
    ['HTML/CSS Quiz', 'Quiz', 'FSD-A', '2026-08-28', 78, 'Completed'],
    ['Pandas Practical', 'Practical', 'DS-A', '2026-08-14', 72, 'Completed'],
    ['Portfolio Viva', 'Viva', 'DM-A', '2026-11-27', 81, 'Completed'],
    ['Figma Prototype Review', 'Practical', 'UX-A', '2026-12-10', '', 'Scheduled']
  ]
);

export const PROJECTS = mk(
  ['reference', 'title', 'studentCode', 'studentName', 'batch', 'submissionDate', 'score', 'status'],
  [
    ['PRJ-PUN-0001', 'E-commerce Storefront', ...sn(1), 'FSD-A', '2026-12-20', '', 'In Progress'],
    ['PRJ-PUN-0002', 'Churn Prediction Model', ...sn(2), 'DS-A', '2026-12-15', '', 'In Progress'],
    ['PRJ-PUN-0003', 'Brand Campaign Plan', ...sn(5), 'DM-A', '2026-11-28', 82, 'Completed'],
    ['PRJ-PUN-0004', 'Mobile Banking UX', ...sn(4), 'UX-A', '2026-12-30', '', 'Pending'],
    ['PRJ-PUN-0005', 'Sales Dashboard', ...sn(10), 'DS-A', '2026-11-30', 90, 'Completed']
  ]
);

export const PERFORMANCE = mk(
  ['studentCode', 'studentName', 'batch', 'avgScore', 'assignmentsDone', 'grade', 'status'],
  [
    [...sn(1), 'FSD-A', 74, '8/10', 'B', 'Good'],
    [...sn(2), 'DS-A', 88, '10/10', 'A', 'Excellent'],
    [...sn(3), 'FSD-A', 58, '6/10', 'C', 'Average'],
    [...sn(4), 'UX-A', 66, '5/6', 'B', 'Average'],
    [...sn(5), 'DM-A', 71, '5/5', 'B', 'Good'],
    [...sn(6), 'DM-A', 79, '5/5', 'B', 'Good'],
    [...sn(7), 'DS-A', 84, '9/10', 'A', 'Excellent'],
    [...sn(8), 'FSD-A', 41, '3/10', 'D', 'Poor'],
    [...sn(9), 'UX-A', 47, '2/6', 'D', 'Poor'],
    [...sn(10), 'DS-A', 91, '10/10', 'A', 'Excellent']
  ]
);

export const SKILLS = mk(
  ['studentCode', 'studentName', 'skill', 'level', 'certifiedOn', 'status'],
  [
    [...sn(2), 'Python', 'Advanced', '2026-10-12', 'Verified'],
    [...sn(1), 'React', 'Intermediate', '2026-11-15', 'Verified'],
    [...sn(10), 'SQL', 'Advanced', '2026-09-20', 'Verified'],
    [...sn(5), 'Google Ads', 'Intermediate', '2026-11-30', 'Verified'],
    [...sn(4), 'Figma', 'Beginner', '2026-12-05', 'Pending']
  ]
);

export const INTERN_DIARY = mk(
  ['studentCode', 'studentName', 'company', 'startDate', 'endDate', 'entries', 'lastEntry', 'status'],
  [
    [...sn(5), 'BrightWave Digital', '2026-10-01', '2026-12-15', 38, '2026-12-08', 'In Progress'],
    [...sn(6), 'GrowthLoop Media', '2026-10-05', '2026-12-20', 33, '2026-12-07', 'In Progress'],
    [...sn(10), 'DataNest Analytics', '2026-09-01', '2026-11-30', 60, '2026-11-30', 'Completed']
  ]
);

// ---- Operations ------------------------------------------------------------------------
export const CLASSROOMS = mk(
  ['code', 'name', 'floor', 'capacity', 'projector', 'status'],
  [
    ['CLS-PUN-0001', 'Room 101', 'Ground', 30, 'Yes', 'Occupied'],
    ['CLS-PUN-0002', 'Room 102', 'Ground', 25, 'Yes', 'Available'],
    ['CLS-PUN-0003', 'Room 201', 'First', 20, 'No', 'Available'],
    ['CLS-PUN-0004', 'Seminar Hall', 'First', 60, 'Yes', 'Available'],
    ['CLS-PUN-0005', 'Room 301', 'Second', 20, 'Yes', 'Maintenance']
  ]
);
export const LABS = mk(
  ['code', 'name', 'systems', 'faulty', 'software', 'status'],
  [
    ['LAB-PUN-0001', 'Computer Lab 1', 30, 1, 'VS Code, Node.js, Docker', 'Occupied'],
    ['LAB-PUN-0002', 'Computer Lab 2', 25, 0, 'Python, Jupyter, R', 'Available'],
    ['LAB-PUN-0003', 'Design Studio', 20, 2, 'Figma, Adobe CC', 'Available']
  ]
);
export const EQUIPMENT = mk(
  ['code', 'name', 'type', 'quantity', 'location', 'purchasedOn', 'status'],
  [
    ['EQP-PUN-0001', 'Projector', 'AV', 6, 'Classrooms', '2024-05-10', 'Working'],
    ['EQP-PUN-0002', 'Desktop PC', 'IT', 75, 'Labs', '2024-06-20', 'Working'],
    ['EQP-PUN-0003', 'Wi-Fi Router', 'Network', 8, 'All floors', '2025-01-15', 'Working'],
    ['EQP-PUN-0004', 'Whiteboard', 'Furniture', 10, 'Classrooms', '2023-11-02', 'Working'],
    ['EQP-PUN-0005', 'UPS 2 KVA', 'Power', 4, 'Server room', '2022-08-30', 'In Repair']
  ]
);
export const RESOURCE_ALLOC = mk(
  ['resource', 'batch', 'date', 'fromTime', 'toTime', 'status'],
  [
    ['Computer Lab 1', 'FSD-A', '2026-12-09', '09:00', '11:00', 'Allocated'],
    ['Computer Lab 2', 'DS-A', '2026-12-09', '11:30', '13:30', 'Allocated'],
    ['Design Studio', 'UX-A', '2026-12-09', '16:00', '18:00', 'Allocated'],
    ['Seminar Hall', 'FSD-A', '2026-12-18', '10:00', '13:00', 'Pending']
  ]
);
export const TIMETABLE = mk(
  ['date', 'fromTime', 'toTime', 'batch', 'subject', 'trainer', 'room', 'status'],
  [
    ['2026-12-09', '09:00', '11:00', 'FSD-A', 'Express & REST APIs', 'Rohan Deshmukh', 'Computer Lab 1', 'Scheduled'],
    ['2026-12-09', '11:30', '13:30', 'DS-A', 'Model Evaluation', 'Meera Kulkarni', 'Computer Lab 2', 'Scheduled'],
    ['2026-12-09', '16:00', '18:00', 'UX-A', 'Usability Testing', 'Neha Patil', 'Design Studio', 'Scheduled'],
    ['2026-12-10', '09:00', '11:00', 'FSD-A', 'Authentication (JWT)', 'Rohan Deshmukh', 'Computer Lab 1', 'Scheduled'],
    ['2026-12-10', '11:30', '13:30', 'DS-A', 'Feature Engineering', 'Meera Kulkarni', 'Computer Lab 2', 'Scheduled'],
    ['2026-12-08', '09:00', '11:00', 'FSD-A', 'Express Basics', 'Rohan Deshmukh', 'Computer Lab 1', 'Completed']
  ]
);
export const TRAINER_SCHEDULE = mk(
  ['trainer', 'batch', 'date', 'fromTime', 'toTime', 'status'],
  [
    ['Rohan Deshmukh', 'FSD-A', '2026-12-09', '09:00', '11:00', 'Confirmed'],
    ['Meera Kulkarni', 'DS-A', '2026-12-09', '11:30', '13:30', 'Confirmed'],
    ['Neha Patil', 'UX-A', '2026-12-09', '16:00', '18:00', 'Confirmed'],
    ['Rohan Deshmukh', 'FSD-A', '2026-12-10', '09:00', '11:00', 'Pending']
  ]
);
export const EVENTS = mk(
  ['title', 'eventDate', 'startTime', 'venue', 'status'],
  [
    ['Tech Talk: Careers in Cloud', '2026-12-12', '15:00', 'Seminar Hall', 'Upcoming'],
    ['Hackathon 2026', '2026-12-19', '09:00', 'Computer Lab 1', 'Upcoming'],
    ['Alumni Meet', '2026-11-22', '11:00', 'Seminar Hall', 'Completed']
  ]
);
export const AUDITS = mk(
  ['reference', 'type', 'inspector', 'date', 'nextDue', 'findings', 'status'],
  [
    ['AUD-PUN-0001', 'Audit', 'HQ Academic Council', '2026-10-15', '2027-04-15', 'Records complete. Attendance register to be digitised.', 'Completed'],
    ['AUD-PUN-0002', 'Inspection', 'Fire Safety Officer', '2026-11-18', '2027-05-18', 'Two extinguishers expire in January.', 'Action Required'],
    ['AUD-PUN-0003', 'Inspection', 'IT Infrastructure Team', '2026-12-22', '2027-06-22', '', 'Scheduled']
  ]
);

// ---- Development & placement -----------------------------------------------------------
export const PROGRESS = mk(
  ['studentCode', 'studentName', 'milestone', 'progress', 'updatedOn', 'status'],
  [
    [...sn(1), 'Frontend module complete', 62, '2026-12-05', 'On Track'],
    [...sn(2), 'ML capstone started', 80, '2026-12-06', 'On Track'],
    [...sn(8), 'Missed 6 weeks of classes', 30, '2026-12-01', 'At Risk'],
    [...sn(9), 'Portfolio pending', 35, '2026-12-03', 'At Risk'],
    [...sn(5), 'Course completed', 100, '2026-12-04', 'Completed']
  ]
);
export const SKILL_DEV = mk(
  ['studentCode', 'studentName', 'skill', 'currentLevel', 'targetLevel', 'status'],
  [
    [...sn(1), 'React', 'Intermediate', 'Advanced', 'In Progress'],
    [...sn(3), 'JavaScript', 'Beginner', 'Intermediate', 'In Progress'],
    [...sn(7), 'Deep Learning', 'Beginner', 'Intermediate', 'In Progress'],
    [...sn(5), 'Google Analytics', 'Advanced', 'Advanced', 'Completed']
  ]
);
export const FEEDBACK = mk(
  ['studentCode', 'studentName', 'givenBy', 'rating', 'comments', 'date', 'status'],
  [
    [...sn(2), 'Trainer', 5, 'Consistently excellent; ready for advanced projects.', '2026-12-03', 'Reviewed'],
    [...sn(8), 'Trainer', 2, 'Irregular attendance is affecting progress.', '2026-12-02', 'Open'],
    [...sn(4), 'Student', 4, 'Requests more live design critiques.', '2026-12-05', 'Open']
  ]
);
export const JOBS = mk(
  ['reference', 'company', 'role', 'type', 'openings', 'package', 'lastDate', 'status'],
  [
    ['JOB-PUN-0001', 'BrightWave Digital', 'Digital Marketing Executive', 'Job', 2, '3.6 LPA', '2026-12-20', 'Open'],
    ['JOB-PUN-0002', 'CodeCraft Labs', 'Junior React Developer', 'Job', 3, '4.5 LPA', '2027-01-15', 'Open'],
    ['JOB-PUN-0003', 'DataNest Analytics', 'Data Analyst Intern', 'Internship', 2, '15,000 / month', '2026-12-31', 'Open'],
    ['JOB-PUN-0004', 'PixelForge Studio', 'UI Designer Intern', 'Internship', 1, '12,000 / month', '2026-11-30', 'Closed']
  ]
);
export const RECOMMENDATIONS = mk(
  ['job', 'studentCode', 'studentName', 'matchScore', 'recommendedOn', 'status'],
  [
    ['CodeCraft Labs - Junior React Developer', ...sn(1), 84, '2026-12-06', 'Shortlisted'],
    ['DataNest Analytics - Data Analyst Intern', ...sn(7), 90, '2026-12-06', 'Recommended'],
    ['DataNest Analytics - Data Analyst Intern', ...sn(2), 93, '2026-12-06', 'Shortlisted'],
    ['PixelForge Studio - UI Designer Intern', ...sn(4), 70, '2026-11-20', 'Rejected']
  ]
);
export const INTERVIEWS = mk(
  ['studentCode', 'studentName', 'company', 'round', 'interviewDate', 'time', 'status'],
  [
    [...sn(1), 'CodeCraft Labs', 'Technical', '2026-12-14', '11:00', 'Scheduled'],
    [...sn(2), 'DataNest Analytics', 'HR', '2026-12-11', '15:30', 'Scheduled'],
    [...sn(5), 'BrightWave Digital', 'Final', '2026-11-25', '10:00', 'Cleared'],
    [...sn(6), 'GrowthLoop Media', 'Final', '2026-11-27', '12:00', 'Cleared'],
    [...sn(4), 'PixelForge Studio', 'Technical', '2026-11-22', '14:00', 'Rejected']
  ]
);
export const PLACEMENTS = mk(
  ['reference', 'studentCode', 'studentName', 'course', 'company', 'role', 'package', 'placementDate', 'status'],
  [
    ['PLC-PUN-0001', ...sn(5), 'Digital Marketing', 'BrightWave Digital', 'Digital Marketing Executive', 360000, '2026-12-02', 'Placed'],
    ['PLC-PUN-0002', ...sn(6), 'Digital Marketing', 'GrowthLoop Media', 'SEO Associate', 320000, '2026-12-03', 'Offered'],
    ['PLC-PUN-0003', ...sn(10), 'Data Science & AI', 'DataNest Analytics', 'Junior Data Analyst', 420000, '2026-11-30', 'Placed']
  ]
);

// ---- Finance ---------------------------------------------------------------------------
export const FEE_RECORDS = mk(
  ['feeCode', 'studentCode', 'studentName', 'course', 'totalFee', 'discount', 'dueDate'],
  [
    ['FEE-PUN-0001', ...sn(1), 'Full Stack Development', 65000, 0, '2026-12-20'],
    ['FEE-PUN-0002', ...sn(2), 'Data Science & AI', 80000, 0, '2026-10-15'],
    ['FEE-PUN-0003', ...sn(3), 'Full Stack Development', 65000, 0, '2026-11-30'],
    ['FEE-PUN-0004', ...sn(4), 'UI/UX Design', 45000, 0, '2026-12-30'],
    ['FEE-PUN-0005', ...sn(5), 'Digital Marketing', 30000, 0, '2026-10-30'],
    ['FEE-PUN-0006', ...sn(6), 'Digital Marketing', 30000, 0, '2026-11-15'],
    ['FEE-PUN-0007', ...sn(7), 'Data Science & AI', 80000, 0, '2027-01-05'],
    ['FEE-PUN-0008', ...sn(8), 'Full Stack Development', 65000, 0, '2026-11-20'],
    ['FEE-PUN-0009', ...sn(9), 'UI/UX Design', 45000, 0, '2026-12-25'],
    ['FEE-PUN-0010', ...sn(10), 'Data Science & AI', 80000, 0, '2026-07-06'],
    ['FEE-PUN-0011', ...sn(11), 'Full Stack Development', 65000, 0, '2026-10-31'],
    ['FEE-PUN-0012', ...sn(12), 'Full Stack Development', 65000, 0, '2027-01-15']
  ]
);
const PAYS = [
  [1, 20000, '2026-07-20', 'UPI'], [1, 20000, '2026-09-05', 'UPI'], [2, 40000, '2026-06-22', 'Bank Transfer'], [2, 40000, '2026-09-10', 'Bank Transfer'],
  [3, 25000, '2026-07-25', 'Cash'], [4, 15000, '2026-09-18', 'UPI'], [4, 15000, '2026-11-05', 'Card'], [5, 15000, '2026-08-28', 'Cash'],
  [5, 15000, '2026-10-02', 'UPI'], [6, 15000, '2026-08-30', 'UPI'], [7, 30000, '2026-06-25', 'UPI'], [7, 30000, '2026-09-01', 'UPI'],
  [8, 10000, '2026-07-22', 'Cash'], [9, 20000, '2026-09-20', 'UPI'], [10, 80000, '2026-06-28', 'Bank Transfer'], [11, 5000, '2026-07-28', 'Cash'],
  [12, 10000, '2026-12-07', 'UPI'], [1, 5000, '2026-12-08', 'Cash']
];
export const PAYMENTS = PAYS.sort((a, b) => a[2].localeCompare(b[2])).map((p, i) => ({
  receipt: `PAY-PUN-${String(i + 1).padStart(4, '0')}`,
  studentCode: sc(p[0]), studentName: nameOf(sc(p[0])), amount: p[1], paymentDate: p[2], mode: p[3], status: 'Paid'
}));

// ---- Communication ---------------------------------------------------------------------
export const STUDENT_NOTIFS = mk(
  ['reference', 'audience', 'title', 'message', 'sentOn', 'status'],
  [
    ['NTF-PUN-0001', 'All Students', 'Fee due reminder', 'Please clear pending installments before the due date shown on your fee card.', '2026-12-05', 'Sent'],
    ['NTF-PUN-0002', 'FSD-A', 'Guest lecture on Friday', 'Industry expert session at 3 PM in the Seminar Hall.', '2026-12-08', 'Sent'],
    ['NTF-PUN-0003', 'UX-A', 'Prototype review rescheduled', 'The review moves to 10 Dec, 4 PM.', '2026-12-09', 'Scheduled']
  ]
);
export const TRAINER_NOTIFS = mk(
  ['reference', 'audience', 'title', 'message', 'sentOn', 'status'],
  [
    ['TNT-PUN-0001', 'All Trainers', 'Submit exam question papers', 'Question papers for December exams are due by 12 Dec.', '2026-12-04', 'Sent'],
    ['TNT-PUN-0002', 'Rohan Deshmukh', 'FSD-B batch kickoff', 'Please share the syllabus plan for FSD-B.', '2026-12-08', 'Sent']
  ]
);
export const ANNOUNCEMENTS = mk(
  ['reference', 'title', 'message', 'audience', 'postedOn', 'expiresOn', 'status'],
  [
    ['ANN-PUN-0001', 'Winter break', 'The branch will be closed from 25 Dec to 1 Jan.', 'Everyone', '2026-12-01', '2027-01-02', 'Active'],
    ['ANN-PUN-0002', 'Hackathon 2026', 'Registrations are open until 15 Dec. Teams of up to 4.', 'Students', '2026-12-03', '2026-12-19', 'Active'],
    ['ANN-PUN-0003', 'Diwali holidays', 'Classes resume on 16 Nov.', 'Everyone', '2026-11-05', '2026-11-16', 'Expired']
  ]
);
export const GRIEVANCES = mk(
  ['reference', 'studentCode', 'studentName', 'subject', 'description', 'priority', 'raisedOn', 'response', 'status'],
  [
    ['GRV-PUN-0001', ...sn(3), 'Lab system not working', 'System 14 in Lab 1 keeps rebooting.', 'Medium', '2026-12-03', '', 'Open'],
    ['GRV-PUN-0002', ...sn(9), 'Fee instalment extension', 'Requesting two more weeks for the next instalment.', 'High', '2026-12-05', '', 'In Review'],
    ['GRV-PUN-0003', ...sn(1), 'Certificate name correction', 'Name spelling on the enrolment letter needs correction.', 'Low', '2026-11-28', 'Corrected and re-issued.', 'Resolved']
  ]
);
export const SUPPORT = mk(
  ['reference', 'requestedBy', 'subject', 'query', 'channel', 'raisedOn', 'response', 'status'],
  [
    ['REQ-PUN-0001', 'Diya Sharma', 'Course completion certificate', 'When will the DS-A certificates be issued?', 'Portal', '2026-12-06', '', 'Pending'],
    ['REQ-PUN-0002', 'Tanvi Kale', 'Batch timing change', 'Can I move to an afternoon FSD batch?', 'Phone', '2026-12-07', '', 'Pending'],
    ['REQ-PUN-0003', 'Arjun Nair', 'Internship letter', 'Need an internship request letter for DataNest.', 'Email', '2026-12-01', 'Letter emailed on 2 Dec.', 'Answered']
  ]
);
