import { STUDENTS_SEED, TRAINERS_SEED, COURSES_SEED } from '../data/academicsMock';

// Abhi dummy data. Backend ready hone par sirf is function ke andar
// fetch('/api/super-admin/academics') lagana hai, page ka code same rahega.
const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
const COURSES_STORAGE_KEY = 'erp_super_admin_courses_v1';

function getCourseList() {
  try {
    const stored = localStorage.getItem(COURSES_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to the bundled demo data if browser storage is unavailable.
  }
  return COURSES_SEED.map((course) => ({ ...course, branch_ids: [...course.branch_ids] }));
}

function saveCourseList(courses) {
  try {
    localStorage.setItem(COURSES_STORAGE_KEY, JSON.stringify(courses));
  } catch {
    throw new Error('Could not save courses in this browser. Check available storage.');
  }
}

export async function getAcademics() {
  await wait(300);
  return {
    students: STUDENTS_SEED.map((s) => ({ ...s })),
    trainers: TRAINERS_SEED.map((t) => ({ ...t })),
    courses: getCourseList().map((c) => ({ ...c, branch_ids: [...c.branch_ids] })),
  };
}

export async function createCourse({ name, duration_weeks, fee, branch_id }) {
  const cleanName = name.trim();
  const cleanDuration = Number(duration_weeks);
  if (!String(fee).trim()) throw new Error('Course fee is required.');
  const cleanFee = Number(fee);
  if (!cleanName) throw new Error('Course name is required.');
  if (!Number.isInteger(cleanDuration) || cleanDuration < 1) {
    throw new Error('Duration must be a positive number of weeks.');
  }
  if (!Number.isFinite(cleanFee) || cleanFee < 0) {
    throw new Error('Enter a valid non-negative course fee.');
  }

  const courses = getCourseList();
  if (courses.some((course) => course.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new Error('A course with this name already exists.');
  }
  const nextId = courses.reduce((max, course) => Math.max(max, Number(course.id) || 0), 0) + 1;
  const course = {
    id: nextId,
    name: cleanName,
    duration_weeks: cleanDuration,
    fee: cleanFee,
    students: 0,
    batches: 0,
    branch_ids: [Number(branch_id)],
    status: 'Active',
  };
  saveCourseList([course, ...courses]);
  return { ...course, branch_ids: [...course.branch_ids] };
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