import { STUDENTS_SEED, TRAINERS_SEED, COURSES_SEED } from '../data/academicsMock';

// Abhi dummy data. Backend ready hone par sirf is function ke andar
// fetch('/api/super-admin/academics') lagana hai, page ka code same rahega.
const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getAcademics() {
  await wait(300);
  return {
    students: STUDENTS_SEED.map((s) => ({ ...s })),
    trainers: TRAINERS_SEED.map((t) => ({ ...t })),
    courses: COURSES_SEED.map((c) => ({ ...c, branch_ids: [...c.branch_ids] })),
  };
}