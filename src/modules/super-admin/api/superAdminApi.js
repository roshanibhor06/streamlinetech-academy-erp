import { BRANCHES, USERS_SEED } from '../data/usersMock';
import { OVERVIEW_SEED } from '../data/overviewMock';
import { APPROVALS_SEED } from '../data/approvalsMock';
import { BRANCH_DETAILS_SEED } from '../data/branchesMock';
import { INITIAL_USERS } from '../../../data/mockData';
import { apiRequest, getAuthToken } from '../../../utils/apiClient';

const GOV_STORAGE_KEY = 'erp_governance_state_v1';
const USERS_STORAGE_KEY = 'erp_super_admin_users_v1';
const REGISTERED_USERS_KEY = 'erp_registered_users_v1';
export const ERP_USERS_EVENT = 'erp:users-updated';

export function loadGovernanceState() {
  try {
    const raw = localStorage.getItem(GOV_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveGovernanceState(state) {
  try {
    localStorage.setItem(GOV_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

const wait = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms));

/* ---------------- Users ---------------- */
function normalizeUsername(username, email = '') {
  const raw = String(username || '').trim().replace(/^@+/, '').toLowerCase();
  if (raw) return raw;
  return String(email || '').split('@')[0].trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
}

function resolveBranchLabel(branchId) {
  if (branchId == null || branchId === '') return 'All Branches';
  return BRANCHES.find((b) => Number(b.id) === Number(branchId))?.name || 'Pune';
}

function loadUsers() {
  try {
    const stored = localStorage.getItem(USERS_STORAGE_KEY);
    if (!stored) return USERS_SEED.map((u) => ({ ...u, username: normalizeUsername(u.username, u.email) }));
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed)
      ? parsed.map((u) => ({ ...u, username: normalizeUsername(u.username, u.email) }))
      : [...USERS_SEED];
  } catch {
    return [...USERS_SEED];
  }
}

function persistUsers(nextUsers) {
  try {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(nextUsers));
  } catch {
    throw new Error('Could not save users in this browser. Check available storage.');
  }
}

function syncUserToAuthStore(userRecord, previousEmail = '') {
  try {
    const raw = localStorage.getItem(REGISTERED_USERS_KEY);
    const baseList = raw ? JSON.parse(raw) : INITIAL_USERS;
    const currentList = Array.isArray(baseList) ? [...baseList] : [...INITIAL_USERS];
    const targetEmail = (previousEmail || userRecord.email).toLowerCase();
    const idx = currentList.findIndex((u) => u.email?.toLowerCase() === targetEmail);

    const authPatch = {
      name: userRecord.name,
      username: userRecord.username,
      email: userRecord.email,
      role: userRecord.role,
      branch:
        userRecord.role === 'Super Admin' || userRecord.role === 'Accountant' || userRecord.branch_id == null
          ? 'All Branches'
          : resolveBranchLabel(userRecord.branch_id),
      status: userRecord.status || 'Active',
      provider: 'Email',
    };

    if (userRecord.password) {
      authPatch.password = userRecord.password;
    }
    if (typeof userRecord.twoFactorEnabled === 'boolean') {
      authPatch.twoFactorEnabled = userRecord.twoFactorEnabled;
      authPatch.twoFactorMethod = userRecord.twoFactorMethod || 'Email OTP';
    }

    if (idx >= 0) {
      currentList[idx] = { ...currentList[idx], ...authPatch };
    } else {
      currentList.push({
        id: `USR-${Date.now().toString().slice(-4)}`,
        twoFactorEnabled: false,
        twoFactorMethod: 'Email OTP',
        ...authPatch,
      });
    }

    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(currentList));
    window.dispatchEvent(new CustomEvent(ERP_USERS_EVENT));
  } catch {
    // Ignore auth sync storage quota issues
  }
}

let users = loadUsers();

export async function getUsers() {
  await wait();
  users = loadUsers();
  return users.map((u) => ({ ...u }));
}

export async function createUser(payload) {
  await wait();
  users = loadUsers();
  const email = payload.email.trim().toLowerCase();
  const username = normalizeUsername(payload.username, email);
  if (!username || username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
    throw new Error('Username must be at least 3 characters (letters, numbers, dot, underscore, hyphen).');
  }
  if (!payload.password || String(payload.password).length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  if (users.some((u) => u.email.toLowerCase() === email)) {
    throw new Error('A user with this email already exists.');
  }
  if (users.some((u) => normalizeUsername(u.username, u.email) === username)) {
    throw new Error('This username is already taken.');
  }

  const nextId = users.reduce((max, u) => Math.max(max, u.id), 0) + 1;
  const user = {
    id: nextId,
    name: payload.name.trim(),
    username,
    email,
    role: payload.role,
    branch_id: payload.branch_id ?? null,
    status: payload.status || 'Active',
    hasPassword: true,
    twoFactorEnabled: Boolean(payload.twoFactorEnabled),
  };
  const nextUsers = [user, ...users];
  persistUsers(nextUsers);
  users = nextUsers;

  syncUserToAuthStore({
    ...user,
    password: String(payload.password),
  });

  return { ...user };
}

export async function updateUser(id, payload) {
  await wait();
  users = loadUsers();
  const existing = users.find((u) => u.id === id);
  const email = payload.email.trim().toLowerCase();
  const username = normalizeUsername(payload.username, email);
  if (!username || username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
    throw new Error('Username must be at least 3 characters (letters, numbers, dot, underscore, hyphen).');
  }
  if (payload.password && String(payload.password).length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  if (users.some((u) => u.id !== id && u.email.toLowerCase() === email)) {
    throw new Error('A user with this email already exists.');
  }
  if (users.some((u) => u.id !== id && normalizeUsername(u.username, u.email) === username)) {
    throw new Error('This username is already taken.');
  }

  const nextUsers = users.map((u) =>
    u.id === id
      ? {
          ...u,
          name: payload.name.trim(),
          username,
          email,
          role: payload.role,
          branch_id: payload.branch_id ?? null,
          status: payload.status || u.status,
          hasPassword: u.hasPassword || Boolean(payload.password),
        }
      : u
  );
  persistUsers(nextUsers);
  users = nextUsers;

  const updated = users.find((u) => u.id === id);
  syncUserToAuthStore(
    {
      ...updated,
      ...(payload.password ? { password: String(payload.password) } : {}),
    },
    existing?.email || email
  );
  return updated;
}

export async function setUserStatus(id, status) {
  await wait(120);
  users = loadUsers();
  const nextUsers = users.map((u) => (u.id === id ? { ...u, status } : u));
  persistUsers(nextUsers);
  users = nextUsers;
  const updated = users.find((u) => u.id === id);
  if (updated) {
    syncUserToAuthStore(updated);
  }
  return updated;
}

/* ---------------- Dashboard overview ---------------- */
export async function getOverview() {
  await wait(200);
  return JSON.parse(JSON.stringify(OVERVIEW_SEED));
}

/* ---------------- Approvals ---------------- */
export async function getApprovals(filters = {}) {
  if (getAuthToken()) {
    try {
      const qs = new URLSearchParams();
      if (filters.type && filters.type !== 'All') qs.set('type', filters.type);
      if (filters.status && filters.status !== 'All') qs.set('status', filters.status);
      if (filters.dateFrom) qs.set('date_from', filters.dateFrom);
      if (filters.dateTo) qs.set('date_to', filters.dateTo);
      if (filters.q) qs.set('q', filters.q);
      const data = await apiRequest(`/api/super-admin/approvals?${qs.toString()}`);
      if (data?.ok) return data.approvals;
    } catch {
      // Fallback to local governance state if backend unavailable
    }
  }

  await wait();
  const gov = loadGovernanceState();
  const localApprovals = gov?.superAdminApprovals || APPROVALS_SEED;
  return localApprovals.map((a) => ({ ...a }));
}

export async function decideApproval(id, status, remarks = '') {
  if (getAuthToken()) {
    try {
      const data = await apiRequest(`/api/super-admin/approvals/${id}/decide`, {
        method: 'POST',
        body: JSON.stringify({ decision: status, remarks }),
      });
      if (data?.ok) return data.approval;
    } catch (err) {
      if (err.status && err.status < 500) throw err;
    }
  }

  await wait(150);
  const gov = loadGovernanceState() || {};
  const currentApprovals = gov.superAdminApprovals || [...APPROVALS_SEED];
  const target = currentApprovals.find((a) => a.id === id);

  const nextApprovals = currentApprovals.map((a) =>
    a.id === id ? { ...a, status, remarks } : a
  );

  let nextCADetails = gov.caDetails;
  if (target?.type === 'New CA Details' && Array.isArray(nextCADetails)) {
    const mapped = status === 'Approved' ? 'APPROVED' : 'REJECTED';
    nextCADetails = nextCADetails.map((c) =>
      c.id === target.entity_id || c.ca_code === target.entity_code
        ? { ...c, status: mapped, review_remark: remarks }
        : c
    );
  }

  let nextBranchReqs = gov.branchAccessRequests;
  let nextBranchGrants = gov.branchAccessGrants || [];
  if (target?.type === 'Branch Access Request' && Array.isArray(nextBranchReqs)) {
    const mapped = status === 'Approved' ? 'APPROVED' : 'REJECTED';
    nextBranchReqs = nextBranchReqs.map((r) =>
      r.id === target.entity_id
        ? { ...r, status: mapped, reviewRemark: remarks }
        : r
    );
    const reqObj = nextBranchReqs.find((r) => r.id === target.entity_id);
    if (status === 'Approved' && reqObj) {
      nextBranchGrants = [
        ...nextBranchGrants.filter(
          (g) =>
            !(
              g.ownerEmail?.toLowerCase() === reqObj.ownerEmail?.toLowerCase() &&
              g.branch === reqObj.targetBranch
            )
        ),
        {
          ownerEmail: reqObj.ownerEmail,
          branch: reqObj.targetBranch,
          approvedBy: 'Super Admin',
          approvedAt: new Date().toISOString(),
          expiresAt: null,
        },
      ];
    }
  }

  saveGovernanceState({
    ...gov,
    superAdminApprovals: nextApprovals,
    caDetails: nextCADetails,
    branchAccessRequests: nextBranchReqs,
    branchAccessGrants: nextBranchGrants,
  });

  return { ...nextApprovals.find((a) => a.id === id) };
}

/* ---------------- Branches ---------------- */
let branchDetails = [...BRANCH_DETAILS_SEED];

export async function getBranches() {
  if (getAuthToken()) {
    try {
      const data = await apiRequest('/api/branches');
      if (data?.ok) return data.branches;
    } catch {
      // Fallback to local seed
    }
  }
  await wait();
  return branchDetails.map(({ id, name }) => ({ id, name }));
}

export async function getBranchDetails() {
  if (getAuthToken()) {
    try {
      const data = await apiRequest('/api/branches');
      if (data?.ok) {
        branchDetails = data.branches.map((branch) => {
          const fallback = branchDetails.find((item) => Number(item.id) === Number(branch.id)) || {};
          return {
            ...fallback,
            ...branch,
            manager: branch.manager_name || branch.manager || fallback.manager || '',
            status: branch.status || (branch.is_active ? 'Active' : 'Inactive'),
            students: fallback.students || 0,
            courses: fallback.courses || fallback.batches || 0,
            trainers: fallback.trainers || 0,
            revenue: fallback.revenue || 0,
          };
        });
        return branchDetails.map((branch) => ({ ...branch }));
      }
    } catch {
      // Use the bundled branch details when the branch endpoint is unavailable.
    }
  }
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
    courses: 0,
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
  await wait(120);
  branchDetails = branchDetails.map((b) => (b.id === id ? { ...b, status } : b));
  return { ...branchDetails.find((b) => b.id === id) };
}
