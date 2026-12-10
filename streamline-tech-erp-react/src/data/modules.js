// Every module page is described here: its tabs, fields (= table columns + form inputs), demo data,
// validation and row actions. ModulePage / RecordDialog render everything from these definitions.
//
// Field:  F(key, label, type, options)    type: id | text | number | email | tel | select | date | time | textarea | file
//   req           required            table:false  hide from table        form:false  not typed by user
//   dmin / dmax   date limits: 'today' | 'YYYY-MM-DD' | { field: 'startDate' }
//   options|ref   dropdown values: fixed list, or live records from another table
//   fill          copy extra values from the chosen record (e.g. student name)
// Table:  title, store (shared data), id {key,prefix,year} (auto ID), seed, validate, actions, derive, decorate
import * as S from './seeds.js';
import { attendanceByStudent, LOW_ATT, POOR_SCORE, SRC, read, avg, sum } from './analytics.js';
import { fmt, monthKey, monthLabel } from '../utils/dates.js';

const F = (key, label, type = 'text', o = {}) => ({ key, label, type, ...o });
const V = (key, label, o = {}) => F(key, label, 'text', { form: false, ...o }); // view-only column
const sel = (key, label, options, o = {}) => F(key, label, 'select', { options, req: true, ...o });
const status = (options, o = {}) => F('status', 'Status', 'select', { options, req: true, default: options[0], ...o });
const dt = (key, label, o = {}) => F(key, label, 'date', { req: true, ...o });
const tm = (key, label, o = {}) => F(key, label, 'time', { req: true, ...o });
const num = (key, label, o = {}) => F(key, label, 'number', { req: true, min: 0, ...o });
const rs = (key, label, ref, o = {}) => F(key, label, 'select', { req: true, ref, ...o });

const R_STUDENT = { module: 'students', feature: 'Registration & Records', value: 'studentCode', label: 'name', fill: { studentName: 'name' } };
const R_COURSE = { module: 'courses', feature: 'Course Management', value: 'name' };
const R_BATCH = { module: 'courses', feature: 'Batch Management', value: 'name' };
const R_TRAINER = { module: 'trainers', feature: 'Trainer Records', value: 'name' };
const R_ROOM = { module: 'operations', feature: 'Classrooms', value: 'name' };
const R_LAB = { module: 'operations', feature: 'Computer Labs', value: 'name' };
const R_JOB = { module: 'development', feature: 'Jobs & Internships', value: 'title' };

const stu = (o = {}, fill) => [
  rs('studentCode', 'Student ID', fill ? { ...R_STUDENT, fill: { ...R_STUDENT.fill, ...fill } } : R_STUDENT, { table: o.showCode !== false, wide: false }),
  V('studentName', 'Student')
];

const pick = (fields, keys, over = {}) => keys.map((k) => ({ ...fields.find((f) => f.key === k), group: undefined, ...(over[k] || {}) }));

// build a table definition
function table(title, cfg) {
  const t = { title, ...cfg };
  t.columns = t.fields.filter((f) => f.table !== false);
  t.nameKey = cfg.nameKey || t.columns[1]?.key || t.columns[0].key;
  if (t.derive || t.readOnly) { t.canAdd = false; t.readOnly = true; }
  return t;
}

const overlap = (a, b) => a.fromTime < b.toTime && b.fromTime < a.toTime;

// ================== STUDENTS ==================
const STUDENT_FIELDS = [
  F('studentCode', 'Student ID', 'id'),
  F('name', 'Full name', 'text', { req: true, group: 'Personal details' }),
  dt('dob', 'Date of birth', { dmax: 'today', dmaxMsg: 'Date of birth cannot be in the future', table: false }),
  sel('gender', 'Gender', ['Male', 'Female', 'Other'], { table: false }),
  F('phone', 'Phone', 'tel', { req: true, hint: '10-digit mobile number' }),
  F('email', 'Email', 'email', { table: false }),
  F('guardian', 'Guardian name', 'text', { table: false }),
  F('address', 'Address', 'textarea', { table: false }),
  F('qualification', 'Qualification', 'text', { req: true, table: false, group: 'Academic details' }),
  F('college', 'College / School', 'text', { table: false }),
  F('yearOfPassing', 'Year of passing', 'number', { min: 1990, max: 2035, table: false }),
  F('percentage', 'Percentage / CGPA', 'number', { min: 0, max: 100, step: 0.1, table: false }),
  rs('course', 'Course', R_COURSE, { group: 'Enrollment' }),
  rs('batch', 'Batch', R_BATCH, { table: false }),
  dt('registrationDate', 'Registration date', { dmax: 'today', dmaxMsg: 'Registration date cannot be in the future' }),
  dt('admissionDate', 'Admission date', { dmin: { field: 'registrationDate' }, dminMsg: 'Admission cannot be before the registration date', table: false }),
  status(['Active', 'Inactive', 'Dropped', 'Completed'], { group: 'Status', default: 'Active' }),
  F('statusReason', 'Status reason', 'text', { table: false }),
  F('statusSince', 'Status since', 'date', { dmax: 'today', table: false })
];

const validateBatchMatchesCourse = (v, get) => {
  if (!v.batch || !v.course) return {};
  const b = get(...SRC.batches).find((x) => x.name === v.batch);
  return b && b.course !== v.course ? { batch: `Batch ${v.batch} belongs to ${b.course}` } : {};
};

const STUDENT_BASE = { store: 'students', endpoint: 'students', seed: S.STUDENTS, viewFields: STUDENT_FIELDS, id: { key: 'studentCode', prefix: 'ST', year: true, yearFrom: 'registrationDate' } };

const STUDENT_TABLES = {
  'Registration & Records': table('Student', {
    ...STUDENT_BASE,
    fields: STUDENT_FIELDS,
    validate: validateBatchMatchesCourse,
    note: 'Student IDs (ST-PUN-2026-0001) are generated automatically on registration and never change or get reused.'
  }),
  'Profile Management': table('Student profile', {
    ...STUDENT_BASE,
    canAdd: false,
    fields: [STUDENT_FIELDS[0], ...pick(STUDENT_FIELDS, ['name', 'dob', 'gender', 'phone', 'email', 'guardian', 'address'], { dob: { table: true }, email: { table: true }, guardian: { table: true } })]
  }),
  'Academic Details': table('Academic details', {
    ...STUDENT_BASE,
    canAdd: false,
    fields: [STUDENT_FIELDS[0], ...pick(STUDENT_FIELDS, ['name', 'qualification', 'college', 'yearOfPassing', 'percentage'], { college: { table: true }, yearOfPassing: { table: true }, percentage: { table: true } })]
  }),
  'Document Management': table('Document', {
    endpoint: 'student-documents',
    seed: S.DOCUMENTS,
    fields: [
      ...stu(),
      sel('docType', 'Document type', ['Aadhaar Card', 'Passport Photo', 'SSC Marksheet', 'HSC Marksheet', 'Degree Marksheet', 'Transfer Certificate', 'Other']),
      F('fileName', 'File', 'file', { req: true, hint: 'PDF, JPG, PNG or DOC up to 5 MB' }),
      dt('uploadedOn', 'Uploaded on', { dmax: 'today', default: '' }),
      status(['Pending', 'Verified', 'Rejected'])
    ],
    nameKey: 'studentName',
    actions: [
      { label: 'Verify', patch: { status: 'Verified' }, when: (r) => r.status === 'Pending', tone: 'ok' },
      { label: 'Reject', patch: { status: 'Rejected' }, when: (r) => r.status === 'Pending', tone: 'bad' }
    ]
  }),
  'Enrollment Management': table('Enrollment', {
    ...STUDENT_BASE,
    canAdd: false,
    validate: validateBatchMatchesCourse,
    fields: [STUDENT_FIELDS[0], ...pick(STUDENT_FIELDS, ['name', 'course', 'batch', 'registrationDate', 'admissionDate', 'status'], { batch: { table: true }, admissionDate: { table: true } })]
  }),
  'Status Management': table('Student status', {
    ...STUDENT_BASE,
    canAdd: false,
    fields: [STUDENT_FIELDS[0], ...pick(STUDENT_FIELDS, ['name', 'status', 'statusReason', 'statusSince'], { statusReason: { table: true, req: false }, statusSince: { table: true } })]
  }),
  'Transfer Requests': table('Transfer request', {
    endpoint: 'student-transfers',
    seed: S.TRANSFERS,
    id: { key: 'reference', prefix: 'TRF' },
    fields: [
      F('reference', 'Reference', 'id'),
      ...stu(),
      sel('toBranch', 'Transfer to branch', ['Mumbai Central', 'Nashik', 'Nagpur', 'Kolhapur', 'Other']),
      dt('requestedOn', 'Requested on', { dmax: 'today' }),
      F('reason', 'Reason', 'textarea', { req: true, table: false }),
      status(['Pending', 'Approved', 'Rejected'])
    ],
    nameKey: 'studentName',
    actions: [
      { label: 'Approve', patch: { status: 'Approved' }, when: (r) => r.status === 'Pending', tone: 'ok' },
      { label: 'Reject', patch: { status: 'Rejected' }, when: (r) => r.status === 'Pending', tone: 'bad' }
    ]
  })
};

// ================== TRAINERS ==================
const TRAINER_FIELDS = [
  F('trainerCode', 'Trainer ID', 'id'),
  F('name', 'Full name', 'text', { req: true }),
  F('phone', 'Phone', 'tel', { req: true, hint: '10-digit mobile number', table: false }),
  F('email', 'Email', 'email', { req: true, table: false }),
  F('expertise', 'Expertise', 'text', { req: true }),
  F('qualification', 'Qualification', 'text', { table: false }),
  num('experience', 'Experience (years)', { max: 50, suffix: ' yrs' }),
  dt('joiningDate', 'Joining date', { hint: 'Date the trainer joined the branch' }),
  sel('employmentType', 'Employment type', ['Full-time', 'Part-time', 'Contract']),
  num('monthlyPay', 'Monthly pay (₹)', { money: true, table: false }),
  status(['Active', 'On Leave', 'Inactive'], { default: 'Active' })
];
const TRAINER_BASE = { store: 'trainers', endpoint: 'trainers', seed: S.TRAINERS, viewFields: TRAINER_FIELDS, id: { key: 'trainerCode', prefix: 'TR' } };

const ALLOC_TABLE = table('Trainer allocation', {
  store: 'trainerAlloc',
  endpoint: 'trainer-allocations',
  seed: S.ALLOCATIONS,
  fields: [
    rs('trainer', 'Trainer', R_TRAINER),
    rs('batch', 'Batch', R_BATCH),
    num('hoursPerWeek', 'Hours per week', { min: 1, max: 40, suffix: ' hrs' }),
    dt('fromDate', 'From', {}),
    dt('toDate', 'To', { dmin: { field: 'fromDate' }, dminMsg: 'End date cannot be earlier than start date' }),
    status(['Active', 'Pending', 'Completed'])
  ],
  nameKey: 'trainer',
  validate: (v, get, id) => {
    if (!v.trainer || !v.hoursPerWeek) return {};
    const load = sum(get(...SRC.trainerAlloc).filter((r) => r.trainer === v.trainer && r.status === 'Active' && r.id !== id).map((r) => r.hoursPerWeek)) + (v.status === 'Active' ? Number(v.hoursPerWeek) : 0);
    return load > 40 ? { hoursPerWeek: `Trainer would be at ${load} hrs/week (max 40)` } : {};
  }
});

const TRAINER_TABLES = {
  'Trainer Records': table('Trainer', { ...TRAINER_BASE, fields: TRAINER_FIELDS }),
  'Employment Details': table('Employment details', {
    ...TRAINER_BASE,
    canAdd: false,
    fields: [TRAINER_FIELDS[0], ...pick(TRAINER_FIELDS, ['name', 'joiningDate', 'employmentType', 'monthlyPay', 'status'], { monthlyPay: { table: true } })]
  }),
  'Availability': table('Availability', {
    endpoint: 'trainer-availability',
    seed: S.AVAILABILITY,
    fields: [
      rs('trainer', 'Trainer', R_TRAINER),
      sel('days', 'Available days', ['Monday - Friday', 'Monday - Saturday', 'Monday, Wednesday, Friday', 'Tuesday - Saturday', 'Weekends only']),
      tm('fromTime', 'From time'),
      tm('toTime', 'To time', { after: 'fromTime' }),
      status(['Available', 'Unavailable'])
    ]
  }),
  'Batch Allocation': ALLOC_TABLE,
  'Workload Monitoring': table('Workload', {
    derive: (get) => {
      const alloc = get(...SRC.trainerAlloc).filter((a) => a.status === 'Active');
      const students = get(...SRC.students).filter((s) => ['Active', 'Inactive'].includes(s.status));
      return get(...SRC.trainers).map((t) => {
        const mine = alloc.filter((a) => a.trainer === t.name);
        const hours = sum(mine.map((a) => a.hoursPerWeek));
        return {
          trainerCode: t.trainerCode, name: t.name, batches: mine.length, hoursPerWeek: hours,
          students: sum(mine.map((a) => students.filter((s) => s.batch === a.batch).length)),
          status: hours > 24 ? 'Overloaded' : hours > 0 ? 'Normal' : 'Available'
        };
      });
    },
    fields: [V('trainerCode', 'Trainer ID'), V('name', 'Trainer'), V('batches', 'Active batches'), V('hoursPerWeek', 'Hours / week', { suffix: ' hrs' }), V('students', 'Students'), status([], { form: false })]
  }),
  'Performance Monitoring': table('Performance review', {
    endpoint: 'trainer-performance',
    seed: S.TRAINER_PERF,
    fields: [
      rs('trainer', 'Trainer', R_TRAINER),
      F('period', 'Review period', 'text', { req: true, hint: 'e.g. Jul - Dec 2026' }),
      num('rating', 'Rating (out of 5)', { min: 1, max: 5, step: 0.1 }),
      num('passRate', 'Student pass rate (%)', { max: 100, suffix: '%' }),
      num('feedbackScore', 'Feedback score (%)', { max: 100, suffix: '%' }),
      status(['Excellent', 'Good', 'Average', 'Poor'])
    ]
  })
};

// ================== COURSES & BATCHES ==================
const COURSE_FIELDS = [
  F('code', 'Course ID', 'id'),
  F('name', 'Course name', 'text', { req: true }),
  sel('category', 'Category', ['Technology', 'Design', 'Marketing', 'Business'], { table: false }),
  F('duration', 'Duration', 'text', { req: true, hint: 'e.g. 24 weeks' }),
  num('fee', 'Course fee (₹)', { money: true }),
  dt('startDate', 'Start date'),
  dt('endDate', 'End date', { dmin: { field: 'startDate' }, dminMsg: 'End date cannot be earlier than start date' }),
  F('description', 'Description', 'textarea', { req: true, table: false }),
  status(['Active', 'Upcoming', 'Inactive'])
];
const COURSE_BASE = { store: 'courses', endpoint: 'courses', seed: S.COURSES, viewFields: COURSE_FIELDS, id: { key: 'code', prefix: 'CRS' } };

const BATCH_FIELDS = [
  F('batchCode', 'Batch ID', 'id'),
  F('name', 'Batch name', 'text', { req: true, hint: 'e.g. FSD-C' }),
  rs('course', 'Course', R_COURSE),
  rs('trainer', 'Lead trainer', R_TRAINER, { table: false }),
  dt('startDate', 'Start date'),
  dt('endDate', 'End date', { dmin: { field: 'startDate' }, dminMsg: 'End date cannot be earlier than start date' }),
  tm('startTime', 'Class start time', { table: false }),
  tm('endTime', 'Class end time', { table: false, after: 'startTime' }),
  num('capacity', 'Capacity', { min: 1, max: 200 }),
  status(['Upcoming', 'Running', 'Completed'])
];

const COURSE_TABLES = {
  'Course Management': table('Course', { ...COURSE_BASE, fields: COURSE_FIELDS }),
  'Course Description': table('Course description', {
    ...COURSE_BASE, canAdd: false,
    fields: [COURSE_FIELDS[0], ...pick(COURSE_FIELDS, ['name', 'category', 'description', 'status'], { category: { table: true }, description: { table: true } })]
  }),
  'Syllabus Management': table('Syllabus module', {
    endpoint: 'syllabus',
    seed: S.SYLLABUS,
    fields: [
      rs('course', 'Course', R_COURSE),
      F('module', 'Module title', 'text', { req: true }),
      F('topics', 'Topics covered', 'textarea', { req: true, table: false }),
      num('hours', 'Hours', { min: 1, max: 500, suffix: ' hrs' }),
      status(['Pending', 'In Progress', 'Completed'])
    ],
    nameKey: 'module'
  }),
  'Batch Management': table('Batch', {
    store: 'batches', endpoint: 'batches', seed: S.BATCHES, viewFields: BATCH_FIELDS,
    id: { key: 'batchCode', prefix: 'BAT' }, fields: BATCH_FIELDS
  }),
  'Student Batch Allocation': table('Batch allocation', {
    ...STUDENT_BASE, canAdd: false, validate: validateBatchMatchesCourse,
    fields: [STUDENT_FIELDS[0], ...pick(STUDENT_FIELDS, ['name', 'course', 'batch', 'status'], { batch: { table: true } })]
  }),
  'Trainer Batch Allocation': ALLOC_TABLE,
  'Batch Status': table('Batch status', {
    derive: (get) => {
      const students = get(...SRC.students).filter((s) => ['Active', 'Completed', 'Inactive'].includes(s.status));
      const today = new Date().toISOString().slice(0, 10);
      return get(...SRC.batches).map((b) => {
        const span = (new Date(b.endDate) - new Date(b.startDate)) || 1;
        const pct = Math.max(0, Math.min(100, Math.round(((new Date(b.status === 'Completed' ? b.endDate : today) - new Date(b.startDate)) / span) * 100)));
        return { batchCode: b.batchCode, name: b.name, course: b.course, strength: `${students.filter((s) => s.batch === b.name).length} / ${b.capacity}`, progress: b.status === 'Upcoming' ? 0 : pct, endDate: b.endDate, status: b.status };
      });
    },
    fields: [V('batchCode', 'Batch ID'), V('name', 'Batch'), V('course', 'Course'), V('strength', 'Strength'), V('progress', 'Progress', { suffix: '%' }), V('endDate', 'Ends', { type: 'date' }), V('status', 'Status')]
  }),
  'Course Completion': table('Course completion', {
    derive: (get) => {
      const students = get(...SRC.students);
      return get(...SRC.courses).map((c) => {
        const enrolled = students.filter((s) => s.course === c.name && s.status !== 'Dropped');
        const done = enrolled.filter((s) => s.status === 'Completed').length;
        return {
          code: c.code, name: c.name, batches: get(...SRC.batches).filter((b) => b.course === c.name).length, enrolled: enrolled.length, completed: done,
          completion: enrolled.length ? Math.round((done / enrolled.length) * 100) : 0,
          status: !enrolled.length ? 'Upcoming' : done === enrolled.length ? 'Completed' : 'In Progress'
        };
      });
    },
    fields: [V('code', 'Course ID'), V('name', 'Course'), V('batches', 'Batches'), V('enrolled', 'Enrolled'), V('completed', 'Completed'), V('completion', 'Completion', { suffix: '%' }), V('status', 'Status')]
  })
};

// ================== ACADEMIC MONITORING ==================
const attendanceNote = `Below ${LOW_ATT}% attendance is flagged.`;
const ACADEMIC_TABLES = {
  'Attendance': table('Attendance record', {
    endpoint: 'attendance',
    seed: S.ATTENDANCE,
    fields: [
      dt('date', 'Attendance date', { dmax: 'today', dmaxMsg: 'Attendance cannot be marked for a future date' }),
      ...stu(),
      rs('batch', 'Batch', R_BATCH),
      sel('status', 'Status', ['Present', 'Absent', 'Late']),
      F('remarks', 'Remarks', 'text', { table: false })
    ],
    nameKey: 'studentName',
    validate: (v, get, id) => get(...SRC.attendance).some((r) => r.id !== id && r.date === v.date && r.studentCode === v.studentCode) ? { studentCode: 'Attendance already marked for this student on this date' } : {}
  }),
  'Low Attendance': table('Low attendance', {
    derive: (get) => attendanceByStudent(get).filter((a) => a.pct < LOW_ATT).sort((a, b) => a.pct - b.pct).map((a) => ({ studentCode: a.studentCode, studentName: a.studentName, batch: a.batch, sessions: a.total, attended: a.attended, pct: a.pct, status: 'Low Attendance' })),
    fields: [V('studentCode', 'Student ID'), V('studentName', 'Student'), V('batch', 'Batch'), V('sessions', 'Sessions'), V('attended', 'Attended'), V('pct', 'Attendance', { suffix: '%' }), V('status', 'Status')],
    note: attendanceNote
  }),
  'Assignments': table('Assignment', {
    endpoint: 'assignments',
    seed: S.ASSIGNMENTS,
    id: { key: 'reference', prefix: 'ASG' },
    fields: [
      F('reference', 'Reference', 'id'),
      F('title', 'Assignment title', 'text', { req: true }),
      rs('batch', 'Batch', R_BATCH),
      dt('assignedOn', 'Assigned on'),
      dt('dueDate', 'Submission deadline', { dmin: { field: 'assignedOn' }, dminMsg: 'Deadline cannot be before the assigned date' }),
      num('submitted', 'Submitted', { min: 0 }),
      num('total', 'Total students', { min: 1 }),
      status(['Open', 'Closed', 'Overdue'])
    ],
    validate: (v) => (Number(v.submitted) > Number(v.total) ? { submitted: 'Cannot exceed total students' } : {})
  }),
  'Examinations': table('Examination', {
    seed: S.EXAMS,
    source: 'Examination module',
    note: 'Read-only. Exam schedules and marks are maintained in the separate Examination module and synced here.',
    fields: [V('reference', 'Reference'), V('title', 'Exam'), V('batch', 'Batch'), V('examDate', 'Exam date', { type: 'date' }), V('startTime', 'Time'), V('maxMarks', 'Max marks'), V('avgMarks', 'Avg marks'), V('passPct', 'Pass rate', { suffix: '%' }), V('status', 'Status')],
    readOnly: true
  }),
  'Assessments': table('Assessment', {
    endpoint: 'assessments',
    seed: S.ASSESSMENTS,
    fields: [
      F('title', 'Assessment', 'text', { req: true }),
      sel('type', 'Type', ['Quiz', 'Practical', 'Viva', 'Written']),
      rs('batch', 'Batch', R_BATCH),
      dt('date', 'Assessment date'),
      F('avgScore', 'Average score (%)', 'number', { min: 0, max: 100, suffix: '%' }),
      status(['Scheduled', 'Completed'])
    ]
  }),
  'Projects': table('Project', {
    endpoint: 'projects',
    seed: S.PROJECTS,
    id: { key: 'reference', prefix: 'PRJ' },
    fields: [
      F('reference', 'Reference', 'id'),
      F('title', 'Project title', 'text', { req: true }),
      ...stu({ showCode: false }),
      rs('batch', 'Batch', R_BATCH),
      dt('submissionDate', 'Submission date'),
      F('score', 'Score (%)', 'number', { min: 0, max: 100, suffix: '%' }),
      status(['Pending', 'In Progress', 'Completed'])
    ],
    nameKey: 'title'
  }),
  'Performance Tracking': table('Performance record', {
    endpoint: 'performance',
    seed: S.PERFORMANCE,
    fields: [
      ...stu(),
      rs('batch', 'Batch', R_BATCH),
      num('avgScore', 'Average score (%)', { max: 100, suffix: '%' }),
      V('attendancePct', 'Attendance', { suffix: '%' }),
      F('assignmentsDone', 'Assignments done', 'text', { hint: 'e.g. 8/10', table: false }),
      sel('grade', 'Grade', ['A', 'B', 'C', 'D', 'F']),
      status(['Excellent', 'Good', 'Average', 'Poor'])
    ],
    nameKey: 'studentName',
    decorate: (rows, get) => {
      const att = Object.fromEntries(attendanceByStudent(get).map((a) => [a.studentCode, a.pct]));
      return rows.map((r) => ({ ...r, attendancePct: att[r.studentCode] ?? '' }));
    },
    note: `Average score below ${POOR_SCORE}% is treated as poor performance - use the status filter to list those students.`
  }),
  'Skill Passport': table('Skill passport entry', {
    endpoint: 'skill-passport',
    seed: S.SKILLS,
    fields: [
      ...stu(),
      F('skill', 'Skill', 'text', { req: true }),
      sel('level', 'Level', ['Beginner', 'Intermediate', 'Advanced', 'Expert']),
      F('certifiedOn', 'Certified on', 'date', { dmax: 'today' }),
      status(['Pending', 'Verified'])
    ],
    nameKey: 'studentName'
  }),
  'Internship Diary': table('Internship diary', {
    endpoint: 'internship-diary',
    seed: S.INTERN_DIARY,
    fields: [
      ...stu(),
      F('company', 'Company', 'text', { req: true }),
      dt('startDate', 'Internship start'),
      dt('endDate', 'Internship end', { dmin: { field: 'startDate' }, dminMsg: 'End date cannot be earlier than start date' }),
      num('entries', 'Diary entries', { min: 0 }),
      F('lastEntry', 'Last entry', 'date', { dmax: 'today' }),
      status(['In Progress', 'Pending', 'Completed'])
    ],
    nameKey: 'studentName'
  })
};

// ================== BRANCH OPERATIONS ==================
const ROOMS = [R_ROOM, R_LAB];
const timeRange = [tm('fromTime', 'From time'), tm('toTime', 'To time', { after: 'fromTime' })];
const OPERATIONS_TABLES = {
  'Classrooms': table('Classroom', {
    endpoint: 'classrooms', seed: S.CLASSROOMS, id: { key: 'code', prefix: 'CLS' },
    fields: [F('code', 'Room ID', 'id'), F('name', 'Room name', 'text', { req: true }), sel('floor', 'Floor', ['Ground', 'First', 'Second', 'Third']), num('capacity', 'Capacity', { min: 1 }), sel('projector', 'Projector', ['Yes', 'No']), status(['Available', 'Occupied', 'Maintenance'])]
  }),
  'Computer Labs': table('Computer lab', {
    endpoint: 'labs', seed: S.LABS, id: { key: 'code', prefix: 'LAB' },
    fields: [F('code', 'Lab ID', 'id'), F('name', 'Lab name', 'text', { req: true }), num('systems', 'Total systems', { min: 1 }), num('faulty', 'Faulty systems', { min: 0 }), F('software', 'Installed software', 'text', { table: false }), status(['Available', 'Occupied', 'Maintenance'])],
    validate: (v) => (Number(v.faulty) > Number(v.systems) ? { faulty: 'Cannot exceed total systems' } : {})
  }),
  'Equipment': table('Equipment', {
    endpoint: 'equipment', seed: S.EQUIPMENT, id: { key: 'code', prefix: 'EQP' },
    fields: [F('code', 'Asset ID', 'id'), F('name', 'Equipment', 'text', { req: true }), sel('type', 'Type', ['AV', 'IT', 'Network', 'Furniture', 'Power', 'Lab', 'Other']), num('quantity', 'Quantity', { min: 1 }), F('location', 'Location', 'text', { req: true }), dt('purchasedOn', 'Purchased on', { dmax: 'today' }), status(['Working', 'In Repair', 'Retired'])]
  }),
  'Resource Allocation': table('Resource allocation', {
    endpoint: 'resource-allocations', seed: S.RESOURCE_ALLOC,
    fields: [rs('resource', 'Room / lab', ROOMS), rs('batch', 'Batch', R_BATCH), dt('date', 'Date'), ...timeRange, status(['Allocated', 'Pending', 'Released'])],
    nameKey: 'resource'
  }),
  'Timetable': table('Timetable slot', {
    endpoint: 'timetable', seed: S.TIMETABLE,
    fields: [dt('date', 'Class date'), ...timeRange, rs('batch', 'Batch', R_BATCH), F('subject', 'Subject / topic', 'text', { req: true }), rs('trainer', 'Trainer', R_TRAINER), rs('room', 'Room / lab', ROOMS, { table: true }), status(['Scheduled', 'Completed', 'Cancelled'])],
    nameKey: 'subject',
    validate: (v, get, id) => {
      const e = {};
      if (!v.date || !v.fromTime || !v.toTime) return e;
      get(...SRC.timetable).filter((r) => r.id !== id && r.date === v.date && r.status !== 'Cancelled' && overlap(r, v)).forEach((r) => {
        if (r.room === v.room) e.room = `${v.room} is already booked ${r.fromTime}-${r.toTime} (${r.batch})`;
        if (r.trainer === v.trainer) e.trainer = `${v.trainer} already teaches ${r.batch} at that time`;
      });
      return e;
    }
  }),
  'Trainer Scheduling': table('Trainer schedule', {
    endpoint: 'trainer-schedule', seed: S.TRAINER_SCHEDULE,
    fields: [rs('trainer', 'Trainer', R_TRAINER), rs('batch', 'Batch', R_BATCH), dt('date', 'Date'), ...timeRange, status(['Confirmed', 'Pending', 'Cancelled'])],
    nameKey: 'trainer',
    actions: [{ label: 'Confirm', patch: { status: 'Confirmed' }, when: (r) => r.status === 'Pending', tone: 'ok' }]
  }),
  'Branch Events': table('Branch event', {
    endpoint: 'events', seed: S.EVENTS,
    fields: [F('title', 'Event', 'text', { req: true }), dt('eventDate', 'Event date'), tm('startTime', 'Start time'), F('venue', 'Venue', 'text', { req: true }), status(['Upcoming', 'Completed', 'Cancelled'])]
  }),
  'Audit & Inspection': table('Audit / inspection', {
    endpoint: 'audits', seed: S.AUDITS, id: { key: 'reference', prefix: 'AUD' },
    fields: [F('reference', 'Reference', 'id'), sel('type', 'Type', ['Audit', 'Inspection']), F('inspector', 'Inspector / body', 'text', { req: true }), dt('date', 'Date'), F('nextDue', 'Next due', 'date', { dmin: { field: 'date' }, dminMsg: 'Next due date cannot be before the audit date' }), F('findings', 'Findings', 'textarea', { table: false }), status(['Scheduled', 'Completed', 'Action Required'])],
    nameKey: 'type'
  })
};

// ================== STUDENT DEVELOPMENT & PLACEMENT ==================
const DEVELOPMENT_TABLES = {
  'Progress Monitoring': table('Progress update', {
    endpoint: 'student-progress', seed: S.PROGRESS,
    fields: [...stu(), F('milestone', 'Milestone / note', 'text', { req: true }), num('progress', 'Progress (%)', { max: 100, suffix: '%' }), dt('updatedOn', 'Updated on', { dmax: 'today' }), status(['On Track', 'At Risk', 'Completed'])],
    nameKey: 'studentName'
  }),
  'Early Warnings': table('Early warning', {
    derive: (get) => {
      const by = {};
      const add = (code, name, batch, reason, action) => { const o = by[code] || (by[code] = { studentCode: code, studentName: name, batch, reasons: [], actions: [] }); o.reasons.push(reason); o.actions.push(action); };
      attendanceByStudent(get).filter((a) => a.pct < LOW_ATT).forEach((a) => add(a.studentCode, a.studentName, a.batch, `Attendance ${a.pct}%`, 'Counselling call'));
      read(get, 'performance').filter((p) => p.avgScore < POOR_SCORE).forEach((p) => add(p.studentCode, p.studentName, p.batch, `Average score ${p.avgScore}%`, 'Extra coaching'));
      read(get, 'progress').filter((p) => p.status === 'At Risk').forEach((p) => add(p.studentCode, p.studentName, '', p.milestone, 'Mentor review'));
      return Object.values(by).map((o) => ({ studentCode: o.studentCode, studentName: o.studentName, batch: o.batch, reason: o.reasons.join('; '), action: [...new Set(o.actions)].join(', '), status: 'Needs Support' }));
    },
    fields: [V('studentCode', 'Student ID'), V('studentName', 'Student'), V('batch', 'Batch'), V('reason', 'Reason'), V('action', 'Suggested action'), V('status', 'Status')],
    note: 'Built automatically from low attendance, poor scores and at-risk progress updates.'
  }),
  'Feedback': table('Feedback', {
    endpoint: 'student-feedback', seed: S.FEEDBACK,
    fields: [...stu(), sel('givenBy', 'Given by', ['Trainer', 'Student', 'Parent', 'Branch Owner']), num('rating', 'Rating (1-5)', { min: 1, max: 5 }), F('comments', 'Comments', 'textarea', { req: true, table: false }), dt('date', 'Date', { dmax: 'today' }), status(['Open', 'Reviewed'])],
    nameKey: 'studentName',
    actions: [{ label: 'Mark reviewed', patch: { status: 'Reviewed' }, when: (r) => r.status === 'Open', tone: 'ok' }]
  }),
  'Skill Development': table('Skill development', {
    endpoint: 'skill-development', seed: S.SKILL_DEV,
    fields: [...stu(), F('skill', 'Skill', 'text', { req: true }), sel('currentLevel', 'Current level', ['Beginner', 'Intermediate', 'Advanced']), sel('targetLevel', 'Target level', ['Intermediate', 'Advanced', 'Expert']), status(['In Progress', 'Completed'])],
    nameKey: 'studentName'
  }),
  'Jobs & Internships': table('Opportunity', {
    endpoint: 'jobs', seed: S.JOBS, id: { key: 'reference', prefix: 'JOB' },
    fields: [F('reference', 'Reference', 'id'), F('company', 'Company', 'text', { req: true }), F('role', 'Role', 'text', { req: true }), sel('type', 'Type', ['Job', 'Internship']), num('openings', 'Openings', { min: 1 }), F('package', 'Package / stipend', 'text', { req: true }), dt('lastDate', 'Last date to apply'), status(['Open', 'Closed']), V('title', 'Position', { table: false })],
    nameKey: 'company',
    decorate: (rows) => rows.map((r) => ({ ...r, title: `${r.company} - ${r.role}` }))
  }),
  'Candidate Recommendation': table('Recommendation', {
    endpoint: 'recommendations', seed: S.RECOMMENDATIONS,
    fields: [rs('job', 'Opportunity', R_JOB), ...stu(), num('matchScore', 'Match score (%)', { max: 100, suffix: '%' }), dt('recommendedOn', 'Recommended on', { dmax: 'today' }), status(['Recommended', 'Shortlisted', 'Rejected'])],
    nameKey: 'studentName'
  }),
  'Interview Tracking': table('Interview', {
    endpoint: 'interviews', seed: S.INTERVIEWS,
    fields: [...stu(), rs('company', 'Company', { module: 'development', feature: 'Jobs & Internships', value: 'company' }), sel('round', 'Round', ['Aptitude', 'Technical', 'HR', 'Final']), dt('interviewDate', 'Interview date'), tm('time', 'Interview time'), status(['Scheduled', 'Cleared', 'Rejected'])],
    nameKey: 'studentName'
  }),
  'Placement Tracking': table('Placement', {
    endpoint: 'placements', seed: S.PLACEMENTS, id: { key: 'reference', prefix: 'PLC' },
    fields: [F('reference', 'Reference', 'id'), ...stu({}, { course: 'course' }), V('course', 'Course', { table: false }), F('company', 'Company', 'text', { req: true }), F('role', 'Role', 'text', { req: true }), num('package', 'Annual package (₹)', { money: true, min: 1 }), dt('placementDate', 'Placement date', { dmax: 'today' }), status(['Offered', 'Placed', 'Joined'])],
    nameKey: 'studentName'
  })
};

// ================== FINANCE ==================
const paidBy = (get) => {
  const m = {};
  read(get, 'payments').filter((p) => p.status === 'Paid').forEach((p) => { m[p.studentCode] = (m[p.studentCode] || 0) + Number(p.amount); });
  return m;
};
const today = () => new Date().toISOString().slice(0, 10);
const FEE_FIELDS = [
  F('feeCode', 'Fee ID', 'id'),
  ...stu({}, { course: 'course' }),
  V('course', 'Course'),
  num('totalFee', 'Total fee (₹)', { money: true, min: 1 }),
  num('discount', 'Discount (₹)', { money: true, table: false }),
  V('paid', 'Paid', { money: true }),
  V('balance', 'Balance', { money: true }),
  dt('dueDate', 'Fee due date'),
  V('status', 'Status')
];
const FINANCE_TABLES = {
  'Course Fees': table('Course fee', {
    derive: (get) => get(...SRC.courses).map((c) => ({ code: c.code, name: c.name, duration: c.duration, fee: c.fee, status: c.status })),
    fields: [V('code', 'Course ID'), V('name', 'Course'), V('duration', 'Duration'), V('fee', 'Fee', { money: true }), V('status', 'Status')],
    note: 'Fees are set in Courses & Batches > Course Management.'
  }),
  'Student Fee Records': table('Fee record', {
    endpoint: 'fee-records', seed: S.FEE_RECORDS, id: { key: 'feeCode', prefix: 'FEE' },
    fields: FEE_FIELDS,
    nameKey: 'studentName',
    validate: (v) => (Number(v.discount) > Number(v.totalFee) ? { discount: 'Discount cannot exceed the total fee' } : {}),
    decorate: (rows, get) => {
      const paid = paidBy(get);
      return rows.map((r) => {
        const net = Number(r.totalFee) - Number(r.discount || 0);
        const p = paid[r.studentCode] || 0;
        const balance = Math.max(0, net - p);
        return { ...r, paid: p, balance, status: balance === 0 ? 'Paid' : r.dueDate < today() ? 'Overdue' : p > 0 ? 'Partial' : 'Pending' };
      });
    },
    note: 'Paid, balance and status are calculated from the Payment Records.'
  }),
  'Pending Fees': table('Pending fee', {
    derive: (get) => get(...SRC.fees).filter((f) => f.balance > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .map((f) => ({ studentCode: f.studentCode, studentName: f.studentName, course: f.course, balance: f.balance, dueDate: f.dueDate, status: f.status })),
    fields: [V('studentCode', 'Student ID'), V('studentName', 'Student'), V('course', 'Course'), V('balance', 'Amount due', { money: true }), V('dueDate', 'Due date', { type: 'date' }), V('status', 'Status')]
  }),
  'Payment Records': table('Payment', {
    endpoint: 'payments', seed: S.PAYMENTS, id: { key: 'receipt', prefix: 'PAY' },
    fields: [F('receipt', 'Receipt no.', 'id'), ...stu(), num('amount', 'Amount (₹)', { money: true, min: 1 }), dt('paymentDate', 'Payment date', { dmax: 'today', dmaxMsg: 'Payment date cannot be in the future' }), sel('mode', 'Mode', ['Cash', 'UPI', 'Card', 'Bank Transfer', 'Cheque']), status(['Paid', 'Pending', 'Failed'])],
    nameKey: 'studentName',
    validate: (v, get, id) => {
      if (!v.studentCode || !v.amount || v.status !== 'Paid') return {};
      const fee = get(...SRC.fees).find((f) => f.studentCode === v.studentCode);
      if (!fee) return { studentCode: 'No fee record exists for this student' };
      const prev = id ? Number(get(...SRC.payments).find((p) => p.id === id)?.amount || 0) : 0;
      return Number(v.amount) > fee.balance + prev ? { amount: `Exceeds outstanding balance of ₹${(fee.balance + prev).toLocaleString('en-IN')}` } : {};
    }
  }),
  'Fee Collection': table('Fee collection', {
    derive: (get) => {
      const by = {};
      read(get, 'payments').filter((p) => p.status === 'Paid').forEach((p) => { const k = monthKey(p.paymentDate); by[k] = by[k] || { n: 0, amt: 0 }; by[k].n += 1; by[k].amt += Number(p.amount); });
      let run = 0;
      return Object.keys(by).sort().map((k) => { run += by[k].amt; return { month: monthLabel(k), receipts: by[k].n, collected: by[k].amt, cumulative: run, status: 'Collected' }; });
    },
    fields: [V('month', 'Month'), V('receipts', 'Receipts'), V('collected', 'Collected', { money: true }), V('cumulative', 'Cumulative', { money: true }), V('status', 'Status')]
  }),
  'Financial Summary': table('Financial summary', {
    derive: (get) => {
      const fees = get(...SRC.fees);
      return get(...SRC.courses).map((c) => {
        const mine = fees.filter((f) => f.course === c.name);
        const billed = sum(mine.map((f) => f.totalFee - (f.discount || 0)));
        const coll = sum(mine.map((f) => f.paid));
        const pct = billed ? Math.round((coll / billed) * 100) : 0;
        return { course: c.name, students: mine.length, billed, collected: coll, pending: billed - coll, pct, status: !billed ? 'Upcoming' : pct >= 80 ? 'Good' : pct >= 50 ? 'Average' : 'Poor' };
      });
    },
    fields: [V('course', 'Course'), V('students', 'Students'), V('billed', 'Billed', { money: true }), V('collected', 'Collected', { money: true }), V('pending', 'Outstanding', { money: true }), V('pct', 'Collected %', { suffix: '%' }), V('status', 'Status')]
  })
};

// ================== COMMUNICATION ==================
const NOTIF_FIELDS = (audienceRef, extra) => [
  F('reference', 'Reference', 'id'),
  F('audience', 'Send to', 'select', { req: true, ref: audienceRef, extra }),
  F('title', 'Title', 'text', { req: true }),
  F('message', 'Message', 'textarea', { req: true, table: false }),
  dt('sentOn', 'Send date'),
  status(['Sent', 'Scheduled'])
];
const COMM_TABLES = {
  'Student Notifications': table('Student notification', {
    endpoint: 'student-notifications', seed: S.STUDENT_NOTIFS, id: { key: 'reference', prefix: 'NTF' },
    fields: NOTIF_FIELDS(R_BATCH, ['All Students']), nameKey: 'title'
  }),
  'Trainer Notifications': table('Trainer notification', {
    endpoint: 'trainer-notifications', seed: S.TRAINER_NOTIFS, id: { key: 'reference', prefix: 'TNT' },
    fields: NOTIF_FIELDS(R_TRAINER, ['All Trainers']), nameKey: 'title'
  }),
  'Announcements': table('Announcement', {
    endpoint: 'announcements', seed: S.ANNOUNCEMENTS, id: { key: 'reference', prefix: 'ANN' },
    fields: [F('reference', 'Reference', 'id'), F('title', 'Title', 'text', { req: true }), F('message', 'Message', 'textarea', { req: true, table: false }), sel('audience', 'Audience', ['Everyone', 'Students', 'Trainers']), dt('postedOn', 'Posted on'), dt('expiresOn', 'Expires on', { dmin: { field: 'postedOn' }, dminMsg: 'Expiry cannot be before the posting date' }), status(['Active', 'Scheduled', 'Expired'])],
    nameKey: 'title'
  }),
  'Grievances': table('Grievance', {
    endpoint: 'grievances', seed: S.GRIEVANCES, id: { key: 'reference', prefix: 'GRV' },
    fields: [F('reference', 'Reference', 'id'), ...stu({ showCode: false }), F('subject', 'Subject', 'text', { req: true }), F('description', 'Description', 'textarea', { req: true, table: false }), sel('priority', 'Priority', ['Low', 'Medium', 'High']), dt('raisedOn', 'Submission date', { dmax: 'today' }), F('response', 'Branch response', 'textarea', { table: false }), status(['Open', 'In Review', 'Resolved'])],
    nameKey: 'studentName',
    actions: [
      { label: 'Start review', patch: { status: 'In Review' }, when: (r) => r.status === 'Open', tone: 'warn' },
      { label: 'Resolve', patch: { status: 'Resolved' }, when: (r) => r.status !== 'Resolved', tone: 'ok' }
    ]
  }),
  'Support Requests': table('Support request', {
    endpoint: 'support-requests', seed: S.SUPPORT, id: { key: 'reference', prefix: 'REQ' },
    fields: [F('reference', 'Reference', 'id'), F('requestedBy', 'Requested by', 'text', { req: true }), F('subject', 'Subject', 'text', { req: true }), F('query', 'Query', 'textarea', { req: true, table: false }), sel('channel', 'Channel', ['Portal', 'Phone', 'Email', 'Walk-in']), dt('raisedOn', 'Raised on', { dmax: 'today' }), F('response', 'Your response', 'textarea', { table: false, hint: 'Reply to the student here, then mark as answered.' }), status(['Pending', 'Answered'])],
    nameKey: 'requestedBy',
    actions: [{ label: 'Mark answered', patch: { status: 'Answered' }, when: (r) => r.status === 'Pending', tone: 'ok' }]
  }),
  'Communication History': table('Communication', {
    derive: (get) => [
      ...get('communication', 'Student Notifications').map((n) => ({ date: n.sentOn, type: 'Student notification', to: n.audience, title: n.title, status: n.status })),
      ...get('communication', 'Trainer Notifications').map((n) => ({ date: n.sentOn, type: 'Trainer notification', to: n.audience, title: n.title, status: n.status })),
      ...get(...SRC.announcements).map((n) => ({ date: n.postedOn, type: 'Announcement', to: n.audience, title: n.title, status: n.status }))
    ].sort((a, b) => b.date.localeCompare(a.date)),
    fields: [V('date', 'Date', { type: 'date' }), V('type', 'Type'), V('to', 'Sent to'), V('title', 'Title'), V('status', 'Status')],
    nameKey: 'title'
  })
};

export const MODULES = {
  students: { id: 'students', name: 'Students', sub: 'Register students, manage profiles, documents, enrollment and transfers.', features: Object.keys(STUDENT_TABLES), tables: STUDENT_TABLES },
  trainers: { id: 'trainers', name: 'Trainers', sub: 'Manage trainers, availability, batch allocation, workload and performance.', features: Object.keys(TRAINER_TABLES), tables: TRAINER_TABLES },
  courses: { id: 'courses', name: 'Courses & Batches', sub: 'Create courses and syllabus, run batches and allocate students and trainers.', features: Object.keys(COURSE_TABLES), tables: COURSE_TABLES },
  academic: { id: 'academic', name: 'Academic Monitoring', sub: 'Monitor attendance, assignments, assessments, projects and performance.', features: Object.keys(ACADEMIC_TABLES), tables: ACADEMIC_TABLES },
  operations: { id: 'operations', name: 'Branch Operations', sub: 'Classrooms, labs, equipment, timetable, scheduling, audits and inspections.', features: Object.keys(OPERATIONS_TABLES), tables: OPERATIONS_TABLES },
  development: { id: 'development', name: 'Student Development', sub: 'Track growth, support students, and manage jobs, interviews and placements.', features: Object.keys(DEVELOPMENT_TABLES), tables: DEVELOPMENT_TABLES },
  finance: { id: 'finance', name: 'Finance & Fees', sub: 'Fee records, payments, pending fees and branch financial summaries.', features: Object.keys(FINANCE_TABLES), tables: FINANCE_TABLES },
  communication: { id: 'communication', name: 'Communication', sub: 'Notifications, announcements, grievances and support requests.', features: Object.keys(COMM_TABLES), tables: COMM_TABLES },
  // Reports has its own page (pages/Reports.jsx); it is listed here only so links and search know it exists.
  reports: { id: 'reports', name: 'Reports', sub: 'Reports and analytics for this branch.', features: [], tables: {} }
};

export { fmt };
