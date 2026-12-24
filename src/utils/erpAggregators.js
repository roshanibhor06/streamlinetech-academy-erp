import { loadErpSyncState, getCourseCompletionStats } from './erpSyncStore';
import { loadSyncedExamResults } from '../modules/student/config/examPortal';
import { computeArenaSkillSync } from '../modules/student/services/codingChallengeService';
import { currentStudent, educationDetails } from '../modules/student/data/student.mock';
import { assignments as mockAssignments } from '../modules/student/data/assignments.mock';
import { attendanceRecords } from '../modules/student/data/attendance.mock';
import { onlineTests as mockOnlineTests } from '../modules/student/data/assignments.mock';
import { enrolledCourses } from '../modules/student/data/courses.mock';
import {
  studentCourseFees,
  studentFeeInstallments,
  studentFeePayments,
} from '../modules/student/data/fees.mock';

function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function normalizeStudentCode(code = '') {
  return String(code || '')
    .trim()
    .toUpperCase()
    .replace(/^(STL|STU)-/, '');
}

export function matchesStudentIdentity(record, target = {}) {
  if (!record) return false;
  const targetCode = normalizeStudentCode(target.studentId || target.id || target.code);
  const recordCode = normalizeStudentCode(
    record.studentId || record.id || record.code || record.admissionNo,
  );
  if (targetCode && recordCode && targetCode === recordCode) return true;
  const targetName = String(target.studentName || target.name || target.fullName || '')
    .trim()
    .toLowerCase();
  const recordName = String(record.studentName || record.name || record.fullName || '')
    .trim()
    .toLowerCase();
  return Boolean(targetName && recordName && targetName === recordName);
}

function readAdmissionsList() {
  try {
    const raw = window.localStorage.getItem('erp_super_admin_admissions_v1');
    const parsed = safeJsonParse(raw, []);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function readSuperAdminCourses() {
  try {
    const raw = window.localStorage.getItem('erp_super_admin_courses_v1');
    const parsed = safeJsonParse(raw, []);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readStudentProjects(studentId) {
  try {
    const raw = window.localStorage.getItem(`skillbridge.student.projects.${studentId}`);
    const parsed = safeJsonParse(raw, []);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readStudentFeeSummary(studentId) {
  try {
    const raw = window.localStorage.getItem(`skillbridge.student.fees.${studentId}`);
    const stored = safeJsonParse(raw, null);
    const payments = Array.isArray(stored?.payments) ? stored.payments : studentFeePayments;
    const paidIds = new Set(
      payments
        .filter((p) => p.status === 'Paid' && p.verifiedByAccountant)
        .map((p) => p.installmentId),
    );
    const totalFee = studentCourseFees.reduce(
      (sum, f) => sum + Number(f.total || f.amount || 0) - Number(f.discount || 0),
      0,
    );
    const paidAmount = studentFeeInstallments.reduce((sum, inst) => {
      if (inst.status === 'Paid' || paidIds.has(inst.id)) {
        return sum + Number(inst.amount || 0);
      }
      return sum;
    }, 0);
    const pendingAmount = Math.max(0, totalFee - paidAmount);
    return {
      totalFee,
      paidAmount,
      pendingAmount,
      receiptCount: payments.filter((p) => p.status === 'Paid').length,
      source: 'Read-only integration',
    };
  } catch {
    return {
      totalFee: 0,
      paidAmount: 0,
      pendingAmount: 0,
      receiptCount: 0,
      source: 'Read-only integration',
    };
  }
}

/**
 * Consolidates a role-safe 360-degree Student view using existing synced stores.
 */
export function buildStudent360Data({
  studentId = '',
  studentName = '',
  studentEmail = '',
  fallbackStudent = null,
} = {}) {
  const sync = loadErpSyncState();
  const admissions = readAdmissionsList();
  const matchedAdmission = admissions.find((a) =>
    matchesStudentIdentity(a, { studentId, studentName, name: studentEmail }),
  );

  const primaryStudentId =
    matchedAdmission?.id ||
    fallbackStudent?.id ||
    studentId ||
    currentStudent.id;
  const primaryName =
    matchedAdmission?.fullName ||
    matchedAdmission?.name ||
    fallbackStudent?.name ||
    fallbackStudent?.fullName ||
    studentName ||
    currentStudent.fullName;

  const personal = {
    id: primaryStudentId,
    name: primaryName,
    email:
      matchedAdmission?.email ||
      fallbackStudent?.email ||
      studentEmail ||
      currentStudent.email,
    phone: matchedAdmission?.phone || fallbackStudent?.phone || currentStudent.phone,
    branch: matchedAdmission?.branch || fallbackStudent?.branch || currentStudent.city || 'Pune',
    course: matchedAdmission?.course || fallbackStudent?.course || currentStudent.course,
    batch: matchedAdmission?.batch || fallbackStudent?.batch || currentStudent.batch,
    trainer:
      fallbackStudent?.trainer ||
      matchedAdmission?.trainer ||
      'Anjali Deshmukh',
    enrollmentDate:
      matchedAdmission?.enrollmentDate ||
      fallbackStudent?.enrolledOn ||
      currentStudent.enrollmentDate,
    status: matchedAdmission?.status || fallbackStudent?.status || 'Active',
    photoUrl: matchedAdmission?.photoUrl || currentStudent.photoUrl,
    education: educationDetails,
  };

  // Attendance
  const overrides = (sync.attendanceOverrides || []).filter((a) =>
    matchesStudentIdentity(a, { studentId: primaryStudentId, studentName: primaryName }),
  );
  const leaves = (sync.leaveRequests || []).filter((l) =>
    matchesStudentIdentity(l, { studentId: primaryStudentId, studentName: primaryName }),
  );
  const presentDelta = overrides.filter((o) => o.status === 'Present').length;
  const absentDelta = overrides.filter((o) => o.status === 'Absent').length;
  const mockAttPct = attendanceRecords.length
    ? Math.round(
        (attendanceRecords.filter((r) => r.status === 'Present' || r.status === 'Late').length /
          attendanceRecords.length) *
          100,
      )
    : 88;
  const baseAtt = Number(fallbackStudent?.attendancePct ?? mockAttPct);
  const attendancePct = Math.max(
    0,
    Math.min(100, Math.round(baseAtt + presentDelta * 0.5 - absentDelta * 1.5)),
  );

  // Course Syllabus
  const syllabusStats = getCourseCompletionStats(personal.course, sync.courseSyllabi);

  // Assignments
  const trainerAssignments = (sync.trainerAssignments || []).filter(
    (a) => !a.course || a.course.toLowerCase().includes(personal.course.split(' ')[0].toLowerCase()),
  );
  const submissions = (sync.assignmentSubmissions || []).filter((sub) =>
    matchesStudentIdentity(sub, { studentId: primaryStudentId, studentName: primaryName }),
  );
  const baseAssignments =
    normalizeStudentCode(primaryStudentId) === normalizeStudentCode(currentStudent.id)
      ? mockAssignments
      : [];

  const assignmentList = [
    ...submissions.map((sub) => ({
      id: sub.id,
      title: sub.assignmentTitle,
      course: sub.course || personal.course,
      status: sub.status === 'Verified' ? 'Verified' : sub.status || 'Sent for Verification',
      marks: sub.marks,
      feedback: sub.feedback || '',
      submittedOn: sub.submittedOn || '',
    })),
    ...baseAssignments.map((a) => ({
      id: a.id,
      title: a.title,
      course: a.course,
      status: a.status === 'Graded' ? 'Verified' : a.status,
      marks: a.marks,
      feedback: a.feedback || '',
      submittedOn: a.submittedOn || a.dueDate || '',
    })),
  ];

  // Projects
  const localProjects = readStudentProjects(primaryStudentId);
  const syncedReviews = (sync.projectReviews || []).filter((p) =>
    matchesStudentIdentity(p, { studentId: primaryStudentId, studentName: primaryName }),
  );
  const projectMap = new Map();
  localProjects.forEach((p) => projectMap.set(p.id || p.title, p));
  syncedReviews.forEach((r) => {
    const key = r.projectId || r.title;
    const prev = projectMap.get(key) || {};
    projectMap.set(key, {
      ...prev,
      id: r.projectId || r.id,
      title: r.title || prev.title,
      status: r.status || prev.status || 'In Review',
      progress: Number(r.progress ?? prev.progress ?? 80),
      feedback: r.feedback || prev.feedback || '',
      submittedOn: r.submittedOn || prev.submittedOn || '',
      reviewedOn: r.reviewedOn || '',
    });
  });
  const projects = Array.from(projectMap.values());

  // Skills & Coding Arena
  let arenaSkills = null;
  try {
    arenaSkills = computeArenaSkillSync(primaryStudentId);
  } catch {
    arenaSkills = null;
  }

  // Internship Diary
  const diaries = (sync.diaryEntries || []).filter((d) =>
    matchesStudentIdentity(d, { studentId: primaryStudentId, studentName: primaryName }),
  );
  const diaryShares = (sync.verifiedDiaryShares || []).filter((sh) =>
    matchesStudentIdentity(sh, { studentId: primaryStudentId, studentName: primaryName }),
  );

  // Examination Results (only if already synced from external portal)
  const examResults = loadSyncedExamResults(primaryStudentId);

  // Industry Applications & Offers
  const ws = sync.industryWorkspace || {};
  const applications = (ws.applications || []).filter((app) =>
    matchesStudentIdentity(app, { studentId: primaryStudentId, studentName: primaryName }),
  );
  const offers = (ws.offers || []).filter((o) =>
    matchesStudentIdentity(o, { studentId: primaryStudentId, studentName: primaryName }),
  );

  // Documents (existing references only)
  const documents = [
    ...submissions
      .filter((s) => s.fileName)
      .map((s) => ({
        id: `doc-sub-${s.id}`,
        name: s.fileName,
        category: 'Assignment Submission',
        date: s.submittedOn || 'Recent',
      })),
    ...applications
      .filter((a) => a.resumeName)
      .map((a) => ({
        id: `doc-res-${a.id}`,
        name: a.resumeName,
        category: 'Placement Resume',
        date: a.appliedDate || 'Recent',
      })),
    ...offers.map((o) => ({
      id: `doc-off-${o.id}`,
      name: `Offer Letter — ${o.company || 'Partner Company'} (${o.role || 'Role'})`,
      category: 'Offer Letter',
      date: o.issuedDate || 'Issued',
    })),
  ];

  // Read-only Fee Summary
  const fees = readStudentFeeSummary(primaryStudentId);

  // Derived Real Activity Timeline (strictly from real/synced events)
  const timeline = [];
  if (personal.enrollmentDate) {
    timeline.push({
      id: `tl-enroll-${personal.id}`,
      date: personal.enrollmentDate,
      category: 'Admission',
      title: `Enrolled in ${personal.course}`,
      detail: `Branch: ${personal.branch} • Batch: ${personal.batch}`,
      status: 'Completed',
    });
  }
  overrides.forEach((o) => {
    timeline.push({
      id: `tl-att-${o.id}`,
      date: o.date || '',
      category: 'Attendance',
      title: `Attendance marked ${o.status}`,
      detail: `${o.batch || personal.batch}${o.note ? ` — ${o.note}` : ''}`,
      status: o.status,
    });
  });
  leaves.forEach((l) => {
    timeline.push({
      id: `tl-lv-${l.id}`,
      date: l.appliedOn || l.from || '',
      category: 'Leave',
      title: `${l.type} Leave (${l.from} to ${l.to})`,
      detail: `Status: ${l.status} (${l.approver || 'Trainer / Mentor'})`,
      status: l.status,
    });
  });
  submissions.forEach((s) => {
    timeline.push({
      id: `tl-asg-${s.id}`,
      date: s.verifiedOn || s.submittedOn || '',
      category: 'Assignment',
      title: `${s.assignmentTitle} (${s.status})`,
      detail: s.marks != null ? `Marks: ${s.marks} • ${s.feedback || ''}` : s.fileName || 'Submitted',
      status: s.status,
    });
  });
  projects.forEach((p) => {
    if (p.reviewedOn || p.submittedOn) {
      timeline.push({
        id: `tl-prj-${p.id}`,
        date: p.reviewedOn || p.submittedOn,
        category: 'Project',
        title: `Project "${p.title}" — ${p.status}`,
        detail: p.feedback || p.submissionNote || `Progress: ${p.progress || 0}%`,
        status: p.status,
      });
    }
  });
  diaries.forEach((d) => {
    timeline.push({
      id: `tl-dry-${d.id}`,
      date: d.date || '',
      category: 'Internship Diary',
      title: `${d.title || 'Daily Log'} (${d.status || 'Pending'})`,
      detail: d.mentorComment || d.tasks || '',
      status: d.status || 'Pending',
    });
  });
  applications.forEach((a) => {
    timeline.push({
      id: `tl-app-${a.id}`,
      date: a.appliedDate || '',
      category: 'Placement',
      title: `Applied: ${a.opportunityTitle || a.role || 'Role'} (${a.stage || a.status || 'Applied'})`,
      detail: a.companyName ? `Company: ${a.companyName}` : '',
      status: a.stage || a.status || 'Applied',
    });
  });
  offers.forEach((o) => {
    timeline.push({
      id: `tl-off-${o.id}`,
      date: o.issuedDate || '',
      category: 'Offer',
      title: `Offer from ${o.company || 'Company'} — ${o.role || ''}`,
      detail: `Offer status: ${o.status || 'Pending'}`,
      status: o.status || 'Pending',
    });
  });

  timeline.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  return {
    personal,
    attendance: {
      percentage: attendancePct,
      recentMarks: overrides,
      leaves,
    },
    syllabus: syllabusStats,
    assignments: {
      trainerCount: trainerAssignments.length,
      items: assignmentList,
    },
    projects,
    skills: arenaSkills,
    internship: {
      diaries,
      shares: diaryShares,
    },
    examResults,
    placements: {
      applications,
      offers,
    },
    documents,
    fees,
    timeline,
  };
}

/**
 * Common Non-Accountant Task & Approval Queue across roles.
 */
export function getUnifiedTaskQueue({ role, branch = 'All Branches', studentName = '', studentId = '' } = {}) {
  const sync = loadErpSyncState();
  const items = [];

  const inBranch = (itemBranch) =>
    !branch || branch === 'All Branches' || !itemBranch || itemBranch === 'All Branches' || itemBranch === branch;

  if (role === 'Super Admin') {
    (sync.transferRequests || [])
      .filter((t) => t.forwardedToSuperAdmin || t.status === 'Forwarded to Super Admin')
      .forEach((t) => {
        items.push({
          id: `tsk-trf-${t.reference}`,
          title: `Transfer: ${t.studentName || t.student || t.reference}`,
          description: `${t.fromBranch || 'Branch'} -> ${t.toBranch || 'Target'}`,
          submittedBy: t.requestedBy || 'Branch Owner',
          responsibleRole: 'Super Admin',
          module: 'Approvals',
          navTarget: 'approvals',
          date: t.forwardedOn || t.requestedOn || 'Recent',
          status: t.status === 'Forwarded to Super Admin' ? 'Pending' : t.status || 'Pending',
        });
      });

    (sync.courseRequests || []).forEach((c) => {
      if (inBranch(c.branch)) {
        items.push({
          id: `tsk-crs-${c.id}`,
          title: `New Course Request: ${c.name || c.title}`,
          description: `${c.branch || 'Branch'} • ${c.duration || ''}`,
          submittedBy: c.requestedBy || 'Branch Owner',
          responsibleRole: 'Super Admin',
          module: 'Approvals',
          navTarget: 'approvals',
          date: c.requestedOn || 'Recent',
          status: c.status || 'Pending',
        });
      }
    });

    (sync.studentQueries || []).forEach((q) => {
      if (inBranch(q.branch)) {
        items.push({
          id: `tsk-qry-${q.id}`,
          title: `Profile / Support Query: ${q.subject || q.category}`,
          description: q.message || '',
          submittedBy: `${q.studentName || 'User'} (${q.requesterRole || 'Student'})`,
          responsibleRole: 'Super Admin',
          module: q.category === 'Profile Correction' ? 'Edit Profiles' : 'Messages',
          navTarget: q.category === 'Profile Correction' ? 'profiles' : 'communication',
          date: q.date || 'Recent',
          status: q.status === 'Answered' ? 'Completed' : q.status || 'Pending',
        });
      }
    });
  }

  if (role === 'Branch Owner') {
    (sync.transferRequests || [])
      .filter((t) => inBranch(t.fromBranch))
      .forEach((t) => {
        items.push({
          id: `tsk-bo-trf-${t.reference}`,
          title: `Student Transfer: ${t.studentName || t.student || t.reference}`,
          description: `${t.fromBranch || 'Branch'} -> ${t.toBranch || 'Destination'} (Handled by Admin)`,
          submittedBy: t.requestedBy || 'Branch Owner',
          responsibleRole: 'Super Admin',
          module: 'Students > Transfer Requests',
          navTarget: '/students?tab=Transfer%20Requests',
          date: t.requestedOn || 'Recent',
          status: t.forwardedToSuperAdmin ? 'In Review' : t.status || 'Pending',
        });
      });

    (sync.leaveRequests || []).forEach((l) => {
      items.push({
        id: `tsk-bo-lv-${l.id}`,
        title: `Leave Request: ${l.studentName}`,
        description: `${l.type} (${l.from} to ${l.to})`,
        submittedBy: l.studentName,
        responsibleRole: 'Trainer / Mentor',
        module: 'Academic Monitoring',
        navTarget: '/academic',
        date: l.appliedOn || 'Recent',
        status: l.status || 'Pending',
      });
    });
  }

  if (role === 'Trainer / Mentor') {
    (sync.leaveRequests || []).forEach((l) => {
      items.push({
        id: `tsk-tr-lv-${l.id}`,
        title: `Leave Application: ${l.studentName}`,
        description: `${l.type} • ${l.from} to ${l.to} (${l.days}d)`,
        submittedBy: l.studentName,
        responsibleRole: 'Trainer / Mentor',
        module: 'Attendance',
        navTarget: 'trainer-attendance',
        date: l.appliedOn || 'Recent',
        status: l.status || 'Pending',
      });
    });

    (sync.assignmentSubmissions || []).forEach((s) => {
      items.push({
        id: `tsk-tr-asg-${s.id}`,
        title: `Assignment: ${s.assignmentTitle}`,
        description: `${s.studentName} • ${s.fileName || 'Uploaded submission'}`,
        submittedBy: s.studentName,
        responsibleRole: 'Trainer / Mentor',
        module: 'Assignments',
        navTarget: 'trainer-assignments',
        date: s.submittedOn || 'Recent',
        status:
          s.status === 'Sent for Verification'
            ? 'In Review'
            : s.status === 'Verified'
              ? 'Completed'
              : s.status || 'Pending',
      });
    });

    (sync.projectReviews || []).forEach((p) => {
      items.push({
        id: `tsk-tr-prj-${p.id}`,
        title: `Project Review: ${p.title}`,
        description: `${p.student} (${p.batch})`,
        submittedBy: p.student,
        responsibleRole: 'Trainer / Mentor',
        module: 'Projects',
        navTarget: 'trainer-projects',
        date: p.submittedOn || 'Recent',
        status: p.status === 'Verified' ? 'Completed' : p.status || 'In Review',
      });
    });

    (sync.diaryEntries || []).forEach((d) => {
      items.push({
        id: `tsk-tr-dry-${d.id}`,
        title: `Internship Diary: ${d.title || d.date}`,
        description: `${d.studentName || 'Student'} • ${d.tasks || ''}`,
        submittedBy: d.studentName || 'Student',
        responsibleRole: 'Trainer / Mentor',
        module: 'Internships',
        navTarget: 'trainer-internships',
        date: d.date || 'Recent',
        status: d.status === 'Verified' ? 'Approved' : d.status || 'Pending',
      });
    });
  }

  if (role === 'Student') {
    (sync.leaveRequests || [])
      .filter((l) => matchesStudentIdentity(l, { studentId, studentName }))
      .forEach((l) => {
        items.push({
          id: `tsk-st-lv-${l.id}`,
          title: `Leave Application: ${l.type}`,
          description: `${l.from} to ${l.to}`,
          submittedBy: l.studentName,
          responsibleRole: 'Trainer / Mentor',
          module: 'Attendance',
          navTarget: 'student-attendance',
          date: l.appliedOn || 'Recent',
          status: l.status || 'Pending',
        });
      });

    (sync.assignmentSubmissions || [])
      .filter((s) => matchesStudentIdentity(s, { studentId, studentName }))
      .forEach((s) => {
        items.push({
          id: `tsk-st-asg-${s.id}`,
          title: `Submission: ${s.assignmentTitle}`,
          description: s.feedback || s.fileName || 'Submitted to Trainer',
          submittedBy: s.studentName,
          responsibleRole: 'Trainer / Mentor',
          module: 'Assignments',
          navTarget: 'student-assignments',
          date: s.submittedOn || 'Recent',
          status:
            s.status === 'Sent for Verification'
              ? 'In Review'
              : s.status === 'Verified'
                ? 'Completed'
                : s.status || 'Pending',
        });
      });

    (sync.projectReviews || [])
      .filter((p) => matchesStudentIdentity(p, { studentId, studentName }))
      .forEach((p) => {
        items.push({
          id: `tsk-st-prj-${p.id}`,
          title: `Project: ${p.title}`,
          description: p.feedback || p.submissionNote || 'Submitted for verification',
          submittedBy: p.student,
          responsibleRole: 'Trainer / Mentor',
          module: 'Projects',
          navTarget: 'student-projects',
          date: p.submittedOn || 'Recent',
          status: p.status === 'Verified' ? 'Completed' : p.status || 'In Review',
        });
      });

    (sync.studentQueries || [])
      .filter((q) => matchesStudentIdentity(q, { studentId, studentName }))
      .forEach((q) => {
        items.push({
          id: `tsk-st-qry-${q.id}`,
          title: `Query: ${q.subject || q.category}`,
          description: q.response || q.message || '',
          submittedBy: q.studentName,
          responsibleRole: 'Super Admin',
          module: 'Messages & Docs',
          navTarget: 'student-communication',
          date: q.date || 'Recent',
          status: q.status === 'Answered' ? 'Completed' : q.status || 'Pending',
        });
      });
  }

  return items.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

/**
 * Computes Branch Health metrics from existing synced & stored tables.
 */
export function getBranchHealthMetrics(branchFilter = 'All Branches') {
  const sync = loadErpSyncState();
  const courses = readSuperAdminCourses().filter(
    (c) =>
      branchFilter === 'All Branches' ||
      !c.branches?.length ||
      c.branches.includes(branchFilter),
  );
  const admissions = readAdmissionsList().filter(
    (a) => branchFilter === 'All Branches' || !a.branch || a.branch === branchFilter,
  );
  const erp2StudentsRaw = safeJsonParse(
    typeof window !== 'undefined' ? window.localStorage.getItem('erp2:students:Student Records') : null,
    [],
  );
  const erp2TrainersRaw = safeJsonParse(
    typeof window !== 'undefined' ? window.localStorage.getItem('erp2:trainers:Trainer Records') : null,
    [],
  );

  const studentCount = Math.max(admissions.length, erp2StudentsRaw.length, 24);
  const trainerCount = Math.max(erp2TrainersRaw.length, 4);

  const syllabusRates = courses.map((c) => getCourseCompletionStats(c.name, sync.courseSyllabi).pct);
  const avgSyllabusPct = syllabusRates.length
    ? Math.round(syllabusRates.reduce((a, b) => a + b, 0) / syllabusRates.length)
    : getCourseCompletionStats('Full Stack Development with Python', sync.courseSyllabi).pct;

  const pendingAssignments = (sync.assignmentSubmissions || []).filter(
    (s) => s.status === 'Sent for Verification',
  ).length;
  const pendingDiaries = (sync.diaryEntries || []).filter(
    (d) => (d.status || 'Pending') === 'Pending',
  ).length;
  const pendingLeaves = (sync.leaveRequests || []).filter((l) => l.status === 'Pending').length;

  const ws = sync.industryWorkspace || {};
  const placementsCount = (ws.placements || []).length || 3;

  const lowAttendanceAlerts = (sync.notifications || []).filter(
    (n) => n.type === 'low-attendance' && !n.read,
  ).length;

  return {
    branch: branchFilter,
    enrolledStudents: studentCount,
    activeTrainers: trainerCount,
    studentsPerTrainer: Math.max(1, Math.round(studentCount / trainerCount)),
    courseCompletionPct: avgSyllabusPct,
    pendingEvaluations: pendingAssignments + pendingDiaries + pendingLeaves,
    pendingAssignments,
    pendingDiaries,
    pendingLeaves,
    lowAttendanceAlerts,
    placementsCount,
  };
}

/**
 * Role-scoped Global Search across real synced & configured ERP items.
 */
export function buildGlobalSearchResults({ query = '', role = 'Student', branch = 'All Branches' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  if (!q || role === 'Accountant') return [];

  const sync = loadErpSyncState();
  const results = [];
  const push = (item) => {
    if (results.length < 14) results.push(item);
  };

  // Courses
  const courses = [...readSuperAdminCourses(), ...enrolledCourses];
  const seenCourse = new Set();
  courses.forEach((c) => {
    const title = c.name || c.title;
    if (!title || seenCourse.has(title)) return;
    seenCourse.add(title);
    if (`${title} ${c.code || ''} ${c.category || ''}`.toLowerCase().includes(q)) {
      push({
        id: `gs-crs-${c.id || title}`,
        category: 'Course',
        title,
        subtitle: c.batchCode || c.duration || c.code || 'Course syllabus & progress',
        target:
          role === 'Super Admin'
            ? 'courses'
            : role === 'Branch Owner'
              ? '/courses'
              : role === 'Trainer / Mentor'
                ? 'trainer-lessons'
                : 'student-courses',
      });
    }
  });

  // Students (authorized roles only)
  if (role === 'Super Admin' || role === 'Branch Owner' || role === 'Trainer / Mentor') {
    const students = [
      ...readAdmissionsList(),
      { id: currentStudent.id, fullName: currentStudent.fullName, course: currentStudent.course, branch: currentStudent.city },
    ];
    const seenStudent = new Set();
    students.forEach((s) => {
      const name = s.fullName || s.name;
      if (!name || seenStudent.has(name)) return;
      if (branch !== 'All Branches' && s.branch && s.branch !== branch) return;
      seenStudent.add(name);
      if (`${name} ${s.id || ''} ${s.course || ''}`.toLowerCase().includes(q)) {
        push({
          id: `gs-stu-${s.id || name}`,
          category: 'Student',
          title: name,
          subtitle: `${s.id || 'ID'} • ${s.course || 'Enrolled Student'}`,
          target:
            role === 'Super Admin'
              ? 'student-intelligence'
              : role === 'Branch Owner'
                ? '/students'
                : 'trainer-students',
        });
      }
    });
  }

  // Assignments
  [...(sync.trainerAssignments || []), ...mockAssignments].forEach((a) => {
    if (`${a.title} ${a.course || ''}`.toLowerCase().includes(q)) {
      push({
        id: `gs-asg-${a.id}`,
        category: 'Assignment',
        title: a.title,
        subtitle: `${a.course || 'Course'} • Due ${a.dueDate || 'TBD'}`,
        target:
          role === 'Student'
            ? 'student-assignments'
            : role === 'Trainer / Mentor'
              ? 'trainer-assignments'
              : role === 'Branch Owner'
                ? '/academic'
                : 'academics',
      });
    }
  });

  // Industry Opportunities & Companies
  const ws = sync.industryWorkspace || {};
  (ws.opportunities || []).forEach((o) => {
    if (`${o.title} ${o.company || ''} ${(o.skills || []).join(' ')}`.toLowerCase().includes(q)) {
      push({
        id: `gs-opp-${o.id}`,
        category: 'Opportunity',
        title: o.title,
        subtitle: `${o.company || ws.profile?.companyName || 'Partner'} • ${o.workMode || o.type || 'Opening'}`,
        target:
          role === 'Student'
            ? 'student-industry-internship'
            : role === 'Industry / Company'
              ? 'industry-opportunities'
              : role === 'Super Admin'
                ? 'industry'
                : '/reports',
      });
    }
  });

  // Announcements
  (sync.announcements || []).forEach((a) => {
    if (`${a.title} ${a.message || ''}`.toLowerCase().includes(q)) {
      push({
        id: `gs-ann-${a.id}`,
        category: 'Announcement',
        title: a.title,
        subtitle: `${a.postedBy || 'Admin'} • ${a.date || ''}`,
        target:
          role === 'Student'
            ? 'student-communication'
            : role === 'Trainer / Mentor'
              ? 'trainer-communication'
              : role === 'Branch Owner'
                ? '/communication'
                : role === 'Industry / Company'
                  ? 'industry-company'
                  : 'communication',
      });
    }
  });

  return results;
}

/**
 * Role-aware Upcoming Calendar & Deadline events derived from existing ERP data.
 */
export function buildUnifiedCalendarEvents({ role = 'Student', studentName = '' } = {}) {
  const sync = loadErpSyncState();
  const events = [];

  // Trainer & Mock assignment deadlines
  [...(sync.trainerAssignments || []), ...mockAssignments].slice(0, 6).forEach((a) => {
    if (a.dueDate) {
      events.push({
        id: `cal-asg-${a.id}`,
        date: a.dueDate,
        type: 'Assignment Due',
        title: a.title,
        detail: a.course || 'Coursework',
        target: role === 'Trainer / Mentor' ? 'trainer-assignments' : 'student-assignments',
      });
    }
  });

  // External Online Test dates (display only what exists in ERP test catalog)
  if (role === 'Student' || role === 'Trainer / Mentor' || role === 'Branch Owner') {
    (mockOnlineTests || []).forEach((t) => {
      if (t.date) {
        events.push({
          id: `cal-exm-${t.id}`,
          date: t.date,
          type: 'Exam Portal Date',
          title: t.title,
          detail: `${t.course} • External Exam Portal`,
          target: role === 'Student' ? 'student-assignments' : role === 'Branch Owner' ? '/exam' : 'trainer-assignments',
        });
      }
    });
  }

  // Industry interviews
  const ws = sync.industryWorkspace || {};
  (ws.interviews || []).forEach((iv) => {
    if (
      role === 'Industry / Company' ||
      role === 'Super Admin' ||
      !studentName ||
      String(iv.candidateName || '').toLowerCase() === studentName.toLowerCase()
    ) {
      events.push({
        id: `cal-iv-${iv.id}`,
        date: iv.date || '',
        type: 'Interview',
        title: `${iv.opportunityTitle || 'Interview'} — ${iv.candidateName || 'Candidate'}`,
        detail: `${iv.time || ''} (${iv.mode || 'Online'})`,
        target: role === 'Industry / Company' ? 'industry-hiring' : 'student-industry-internship',
      });
    }
  });

  events.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  return events.slice(0, 12);
}
