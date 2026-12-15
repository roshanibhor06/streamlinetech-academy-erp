// Abhi ye file dummy data se kaam karti hai.
// Backend ready hone par sirf in functions ke andar fetch('/api/super-admin/...') lagana hai.
// Pages ka code same rahega.
import { APPROVALS_SEED } from '../data/approvalsMock';
import { USERS_SEED, BRANCHES } from '../data/usersMock';
import { OVERVIEW_SEED } from '../data/overviewMock';

let users = [...USERS_SEED];

const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getBranches() {
  await wait();
  return BRANCHES.map((b) => ({ ...b }));
}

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
export async function getOverview() {
  await wait(300);
  return JSON.parse(JSON.stringify(OVERVIEW_SEED));
}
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