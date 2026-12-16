import { USERS_SEED } from '../data/usersMock';
import { OVERVIEW_SEED } from '../data/overviewMock';
import { APPROVALS_SEED } from '../data/approvalsMock';
import { BRANCH_DETAILS_SEED } from '../data/branchesMock';

// Abhi ye file dummy data se kaam karti hai.
// Backend ready hone par sirf in functions ke andar fetch('/api/super-admin/...') lagana hai.
// Pages ka code same rahega.

const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

/* ---------------- Users ---------------- */
let users = [...USERS_SEED];

export async function getUsers() {
  await wait();
  return users.map((u) => ({ ...u }));
}

export async function createUser(payload) {
  await wait();
  const email = payload.email.trim().toLowerCase();
  if (users.some((u) => u.email.toLowerCase() === email)) {
    throw new Error('A user with this email already exists.');
  }
  const nextId = users.reduce((max, u) => Math.max(max, u.id), 0) + 1;
  const user = { ...payload, email, name: payload.name.trim(), id: nextId };
  users = [user, ...users];
  return { ...user };
}

export async function updateUser(id, payload) {
  await wait();
  const email = payload.email.trim().toLowerCase();
  if (users.some((u) => u.id !== id && u.email.toLowerCase() === email)) {
    throw new Error('A user with this email already exists.');
  }
  users = users.map((u) =>
    u.id === id ? { ...u, ...payload, email, name: payload.name.trim(), id } : u
  );
  return users.find((u) => u.id === id);
}

export async function setUserStatus(id, status) {
  await wait(150);
  users = users.map((u) => (u.id === id ? { ...u, status } : u));
  return users.find((u) => u.id === id);
}

/* ---------------- Dashboard overview ---------------- */
export async function getOverview() {
  await wait(300);
  return JSON.parse(JSON.stringify(OVERVIEW_SEED));
}

/* ---------------- Approvals ---------------- */
let approvals = [...APPROVALS_SEED];

export async function getApprovals() {
  await wait();
  return approvals.map((a) => ({ ...a }));
}

export async function decideApproval(id, status, remarks = '') {
  await wait(200);
  approvals = approvals.map((a) => (a.id === id ? { ...a, status, remarks } : a));
  return { ...approvals.find((a) => a.id === id) };
}

/* ---------------- Branches ---------------- */
let branchDetails = [...BRANCH_DETAILS_SEED];

// Dropdowns (Users & Roles, Approvals) ke liye: sirf id aur name
export async function getBranches() {
  await wait();
  return branchDetails.map(({ id, name }) => ({ id, name }));
}

export async function getBranchDetails() {
  await wait();
  return branchDetails.map((b) => ({ ...b }));
}

export async function createBranch(payload) {
  await wait();
  const name = payload.name.trim();
  if (branchDetails.some((b) => b.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('A branch with this name already exists.');
  }
  const nextId = branchDetails.reduce((max, b) => Math.max(max, b.id), 0) + 1;
  const branch = {
    ...payload,
    name,
    id: nextId,
    students: 0,
    batches: 0,
    trainers: 0,
    revenue: 0,
  };
  branchDetails = [...branchDetails, branch];
  return { ...branch };
}

export async function updateBranch(id, payload) {
  await wait();
  const name = payload.name.trim();
  if (branchDetails.some((b) => b.id !== id && b.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('A branch with this name already exists.');
  }
  branchDetails = branchDetails.map((b) => (b.id === id ? { ...b, ...payload, name, id } : b));
  return { ...branchDetails.find((b) => b.id === id) };
}

export async function setBranchStatus(id, status) {
  await wait(150);
  branchDetails = branchDetails.map((b) => (b.id === id ? { ...b, status } : b));
  return { ...branchDetails.find((b) => b.id === id) };
}