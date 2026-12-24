import { STUDENTS_SEED, TRAINERS_SEED, COURSES_SEED } from '../data/academicsMock';
import { emitErpSync } from '../../../utils/erpSyncStore';

const wait = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms));
export const COURSES_STORAGE_KEY = 'erp_super_admin_courses_v1';

function withFeeStructure(course) {
  const totalFee = Number(course.fee) || 0;
  const registrationFee =
    course.registrationFee != null ? Number(course.registrationFee) : Math.round(totalFee * 0.1);
  const examFee = course.examFee != null ? Number(course.examFee) : Math.round(totalFee * 0.1);
  const otherFee = course.otherFee != null ? Number(course.otherFee) : 0;
  const tuitionFee =
    course.tuitionFee != null
      ? Number(course.tuitionFee)
      : Math.max(0, totalFee - registrationFee - examFee - otherFee);
  const computedTotal = tuitionFee + registrationFee + examFee + otherFee;
  return {
    ...course,
    tuitionFee,
    registrationFee,
    examFee,
    otherFee,
    fee: computedTotal,
    installmentPlan: course.installmentPlan || '3 Installments',
    description:
      course.description ||
      `${course.name} covers structured modules, lab sessions, and capstone assessment.`,
    branch_ids: [...(course.branch_ids || [1])],
    assignedTrainers: Array.isArray(course.assignedTrainers)
      ? [...course.assignedTrainers]
      : (COURSES_SEED.find((c) => c.name === course.name)?.assignedTrainers || ['Siddharth Gokhale']),
  };
}

function getCourseList() {
  try {
    const stored = localStorage.getItem(COURSES_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed.map(withFeeStructure);
    }
  } catch {
    // Fall back to the bundled demo data if browser storage is unavailable.
  }
  return COURSES_SEED.map(withFeeStructure);
}

function saveCourseList(courses) {
  try {
    localStorage.setItem(COURSES_STORAGE_KEY, JSON.stringify(courses));
    emitErpSync();
  } catch {
    throw new Error('Could not save courses in this browser. Check available storage.');
  }
}

export async function getAcademics() {
  await wait(180);
  return {
    students: STUDENTS_SEED.map((s) => ({ ...s })),
    trainers: TRAINERS_SEED.map((t) => ({ ...t })),
    courses: getCourseList(),
  };
}

export async function createCourse({
  name,
  duration_weeks,
  tuitionFee,
  registrationFee,
  examFee,
  otherFee,
  fee,
  installmentPlan,
  description,
  branch_ids,
  branch_id,
  assignedTrainers,
}) {
  const cleanName = String(name || '').trim();
  const cleanDuration = Number(duration_weeks);
  if (!cleanName) throw new Error('Course name is required.');
  if (!Number.isInteger(cleanDuration) || cleanDuration < 1) {
    throw new Error('Duration must be a positive number of weeks.');
  }

  const tFee = Number(tuitionFee || 0);
  const rFee = Number(registrationFee || 0);
  const eFee = Number(examFee || 0);
  const oFee = Number(otherFee || 0);
  const hasBreakdown =
    tuitionFee !== undefined ||
    registrationFee !== undefined ||
    examFee !== undefined ||
    otherFee !== undefined;
  const totalFee = hasBreakdown ? tFee + rFee + eFee + oFee : Number(fee);

  if (!Number.isFinite(totalFee) || totalFee < 0 || [tFee, rFee, eFee, oFee].some((v) => v < 0)) {
    throw new Error('Enter valid non-negative fee amounts.');
  }

  const courses = getCourseList();
  if (courses.some((course) => course.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new Error('A course with this name already exists.');
  }
  const nextId = courses.reduce((max, course) => Math.max(max, Number(course.id) || 0), 0) + 1;
  const assignedBranches =
    Array.isArray(branch_ids) && branch_ids.length > 0
      ? branch_ids.map(Number)
      : branch_id != null
        ? [Number(branch_id)]
        : [1, 2, 3];

  const course = withFeeStructure({
    id: nextId,
    name: cleanName,
    duration_weeks: cleanDuration,
    tuitionFee: hasBreakdown ? tFee : undefined,
    registrationFee: hasBreakdown ? rFee : undefined,
    examFee: hasBreakdown ? eFee : undefined,
    otherFee: hasBreakdown ? oFee : undefined,
    fee: totalFee,
    installmentPlan: installmentPlan || '3 Installments',
    description: description?.trim() || '',
    students: 0,
    batches: 0,
    branch_ids: assignedBranches,
    assignedTrainers: Array.isArray(assignedTrainers) ? [...assignedTrainers] : [],
    status: 'Active',
  });
  saveCourseList([course, ...courses]);
  return course;
}

export async function updateCourse(id, payload) {
  const courses = getCourseList();
  const existing = courses.find((c) => c.id === id);
  if (!existing) throw new Error('Course not found.');

  const cleanName = String(payload.name ?? existing.name).trim();
  const cleanDuration = Number(payload.duration_weeks ?? existing.duration_weeks);
  if (!cleanName) throw new Error('Course name is required.');
  if (!Number.isInteger(cleanDuration) || cleanDuration < 1) {
    throw new Error('Duration must be a positive number of weeks.');
  }
  if (courses.some((c) => c.id !== id && c.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new Error('Another course with this name already exists.');
  }

  const tFee = Number(payload.tuitionFee ?? existing.tuitionFee);
  const rFee = Number(payload.registrationFee ?? existing.registrationFee);
  const eFee = Number(payload.examFee ?? existing.examFee);
  const oFee = Number(payload.otherFee ?? existing.otherFee);
  if ([tFee, rFee, eFee, oFee].some((v) => !Number.isFinite(v) || v < 0)) {
    throw new Error('Enter valid non-negative fee amounts.');
  }

  const updated = withFeeStructure({
    ...existing,
    name: cleanName,
    duration_weeks: cleanDuration,
    tuitionFee: tFee,
    registrationFee: rFee,
    examFee: eFee,
    otherFee: oFee,
    fee: tFee + rFee + eFee + oFee,
    installmentPlan: payload.installmentPlan ?? existing.installmentPlan,
    description: payload.description ?? existing.description,
    branch_ids:
      Array.isArray(payload.branch_ids) && payload.branch_ids.length > 0
        ? payload.branch_ids.map(Number)
        : existing.branch_ids,
    assignedTrainers: Array.isArray(payload.assignedTrainers)
      ? [...payload.assignedTrainers]
      : existing.assignedTrainers || [],
    status: payload.status ?? existing.status,
  });

  saveCourseList(courses.map((c) => (c.id === id ? updated : c)));
  return updated;
}

export async function deleteCourse(id) {
  const courses = getCourseList();
  if (!courses.some((c) => c.id === id)) throw new Error('Course not found.');
  saveCourseList(courses.filter((c) => c.id !== id));
  return true;
}

export async function setCourseStatus(id, status) {
  if (!['Active', 'Inactive'].includes(status)) {
    throw new Error('Invalid course status.');
  }
  const courses = getCourseList();
  const updated = courses.map((course) => (course.id === id ? { ...course, status } : course));
  if (!updated.some((course) => course.id === id)) {
    throw new Error('Course not found.');
  }
  saveCourseList(updated);
  return { ...updated.find((course) => course.id === id) };
}
