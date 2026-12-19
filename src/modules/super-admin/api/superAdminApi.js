import { USERS_SEED } from '../data/usersMock';
import { OVERVIEW_SEED } from '../data/overviewMock';
import { APPROVALS_SEED } from '../data/approvalsMock';
import { BRANCH_DETAILS_SEED } from '../data/branchesMock';
import { apiRequest, getAuthToken } from '../../../utils/apiClient';

const GOV_STORAGE_KEY = 'erp_governance_state_v1';
const USERS_STORAGE_KEY = 'erp_super_admin_users_v1';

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
function loadUsers() {
  try {
    const stored = localStorage.getItem(USERS_STORAGE_KEY);
    if (!stored) return [...USERS_SEED];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [...USERS_SEED];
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

let users = loadUsers();

export async function getUsers() {
  await wait();
  users = loadUsers();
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
  const nextUsers = [user, ...users];
  persistUsers(nextUsers);
  users = nextUsers;
  return { ...user };
}

export async function updateUser(id, payload) {
  await wait();
  const email = payload.email.trim().toLowerCase();
  if (users.some((u) => u.id !== id && u.email.toLowerCase() === email)) {
    throw new Error('A user with this email already exists.');
  }
  const nextUsers = users.map((u) =>
    u.id === id ? { ...u, ...payload, email, name: payload.name.trim(), id } : u
  );
  persistUsers(nextUsers);
  users = nextUsers;
  return users.find((u) => u.id === id);
}

export async function setUserStatus(id, status) {
  await wait(120);
  const nextUsers = users.map((u) => (u.id === id ? { ...u, status } : u));
  persistUsers(nextUsers);
  users = nextUsers;
  return users.find((u) => u.id === id);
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
