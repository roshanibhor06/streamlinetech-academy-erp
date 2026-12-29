// ALL data access lives in this file.
// Now (UI phase): records live in the browser (localStorage) with demo seed data.
// Later: VITE_USE_BACKEND=true switches tables that have an `endpoint` to the FastAPI REST API
//   (JWT in the Authorization header). The server then generates IDs and enforces branch access.
import { MODULES } from '../data/modules.js';

const USE_BACKEND = import.meta.env.VITE_USE_BACKEND === 'true';
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';
const PREFIX = 'erp2:';
let activeBranchCode = 'PUN';

const branchCodeFrom = (branch) => {
  const name = String(branch || '').replace(/\s+Main$/i, '').trim();
  if (!name) return 'PUN';
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length > 1) return words.map((word) => word[0]).join('').slice(0, 3).toUpperCase();
  return name.slice(0, 3).toUpperCase();
};

const configureBranch = (user = {}) => {
  activeBranchCode = String(user.branchCode || branchCodeFrom(user.branch || user.branchName)).toUpperCase();
};

configureBranch({});

const storeName = (moduleId, feature, table) => table.store || `${moduleId}:${feature}`;
const isServerBacked = (table) => USE_BACKEND && table.endpoint;
const cache = {}; // server results, so dashboards/reports can read synchronously

const lsGet = (k) => { try { return localStorage.getItem(PREFIX + k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(PREFIX + k, v); } catch { /* storage full or blocked */ } };

const withIds = (rows) => rows.map((r, i) => ({ id: i + 1, ...r }));

const store = {
  read(name, table) {
    if (cache[name]) return cache[name];
    try {
      const raw = lsGet(name);
      if (raw) return JSON.parse(raw);
    } catch { /* broken storage: fall back to demo rows */ }
    return withIds(table.seed || []);
  },
  write(name, rows) { lsSet(name, JSON.stringify(rows)); }
};

async function call(url, method, body) {
  const token = (() => { try { return localStorage.getItem('erp_token'); } catch { return null; } })();
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) {
    let msg = `Server error ${res.status}`;
    try { msg = (await res.json()).detail || msg; } catch { /* no JSON body */ }
    throw new Error(typeof msg === 'string' ? msg : 'Validation failed');
  }
  return res.status === 204 ? null : res.json();
}

// ---- activity log (Dashboard "Recent activities") -----------------------------------------
const SEED_ACTIVITY = [
  { text: 'Fee payment received from Diya Sharma', module: 'finance', at: '2026-12-08T11:20' },
  { text: 'New student registered: Tanvi Kale', module: 'students', at: '2026-12-07T15:05' },
  { text: 'Grievance GRV-PUN-0002 moved to In Review', module: 'communication', at: '2026-12-07T10:40' },
  { text: 'Batch DM-A marked Completed', module: 'courses', at: '2026-12-04T17:30' },
  { text: 'Placement recorded for Rahul Jadhav', module: 'development', at: '2026-12-03T14:10' }
];
function activityList() {
  try { const raw = lsGet('activity'); if (raw) return JSON.parse(raw); } catch { /* ignore */ }
  return SEED_ACTIVITY;
}
function logActivity(text, module) {
  const list = [{ text, module, at: new Date().toISOString().slice(0, 16) }, ...activityList()].slice(0, 40);
  lsSet('activity', JSON.stringify(list));
}

// ---- automatic unique IDs ---------------------------------------------------------------
// Format  PREFIX-BRANCH[-YEAR]-0001. The counter only ever goes up (saved separately from the
// records), so a deleted ID is never handed out again. The server version uses a SQL Server
// SEQUENCE / counter row + UNIQUE constraint for the same guarantee under concurrency.
function nextId(table, rows, rec) {
  const { key, prefix, year, yearFrom } = table.id;
  const y = String((yearFrom && rec[yearFrom] ? rec[yearFrom] : new Date().toISOString()).slice(0, 4));
  const head = `${prefix}-${activeBranchCode}-${year ? `${y}-` : ''}`;
  const maxExisting = rows.reduce((m, r) => {
    const v = String(r[key] || '');
    return v.startsWith(head) ? Math.max(m, parseInt(v.slice(head.length), 10) || 0) : m;
  }, 0);
  let n = Math.max(Number(lsGet(`counter:${head}`)) || 0, maxExisting) + 1;
  while (rows.some((r) => r[key] === head + String(n).padStart(4, '0'))) n += 1; // belt and braces
  lsSet(`counter:${head}`, String(n));
  return head + String(n).padStart(4, '0');
}

function tableOf(moduleId, feature) {
  return MODULES[moduleId]?.tables[feature] || null;
}

function localRows(moduleId, feature, table) {
  if (table.derive) {
    try { return withIds(table.derive(peek)); } catch { return []; }
  }
  const rows = store.read(storeName(moduleId, feature, table), table);
  if (!table.decorate) return rows;
  try { return table.decorate(rows, peek); } catch { return rows; }
}

// Synchronous read used by dropdowns, the dashboard, reports and derived tables.
function peek(moduleId, feature) {
  const table = tableOf(moduleId, feature);
  return table ? localRows(moduleId, feature, table) : [];
}

export const api = {
  peek,
  activity: (n = 6) => activityList().slice(0, n),
  configureBranch,

  async preload() {
    if (!USE_BACKEND) return;
    await Promise.all(Object.entries(MODULES).flatMap(([mid, m]) => Object.entries(m.tables).map(async ([f, t]) => {
      if (t.endpoint && !t.derive) cache[storeName(mid, f, t)] = await call(`${BASE_URL}/${t.endpoint}`, 'GET');
    })));
  },

  async list(moduleId, feature, table) {
    if (isServerBacked(table)) {
      const rows = await call(`${BASE_URL}/${table.endpoint}`, 'GET');
      cache[storeName(moduleId, feature, table)] = rows;
    }
    return localRows(moduleId, feature, table);
  },

  // Adds when rec.id is empty, otherwise updates. Returns the saved record (with its generated ID).
  async save(moduleId, feature, table, rec) {
    if (table.readOnly || table.derive) throw new Error('This table is read-only.');
    if (isServerBacked(table)) {
      const saved = rec.id
        ? await call(`${BASE_URL}/${table.endpoint}/${rec.id}`, 'PUT', rec)
        : await call(`${BASE_URL}/${table.endpoint}`, 'POST', rec);
      const name = storeName(moduleId, feature, table);
      if (Array.isArray(cache[name])) {
        cache[name] = rec.id
          ? cache[name].map((row) => (row.id === saved.id ? saved : row))
          : [saved, ...cache[name]];
      }
      logActivity(`${rec.id ? 'Updated' : 'Added'} ${table.title || feature}: ${saved.studentCode || saved[table.nameKey] || saved.id}`, moduleId);
      return saved;
    }
    const name = storeName(moduleId, feature, table);
    const rows = store.read(name, table).map((r) => ({ ...r }));
    let saved;
    if (rec.id) {
      const i = rows.findIndex((r) => r.id === rec.id);
      if (i < 0) throw new Error('Record no longer exists.');
      const { id, ...patch } = rec;
      if (table.id) delete patch[table.id.key]; // an ID is never changed by an edit
      rows[i] = { ...rows[i], ...patch };
      saved = rows[i];
    } else {
      const id = rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;
      saved = { ...rec, id };
      if (table.id) saved[table.id.key] = nextId(table, rows, rec);
      rows.push(saved);
    }
    store.write(name, rows);
    const label = table.id ? saved[table.id.key] : (saved[table.nameKey] || `#${saved.id}`);
    logActivity(`${rec.id ? 'Updated' : 'Added'} ${table.title || feature}: ${label}`, moduleId);
    return saved;
  },

  async remove(moduleId, feature, table, id) {
    if (table.readOnly || table.derive) throw new Error('This table is read-only.');
    if (isServerBacked(table)) {
      await call(`${BASE_URL}/${table.endpoint}/${id}`, 'DELETE');
      const name = storeName(moduleId, feature, table);
      if (Array.isArray(cache[name])) cache[name] = cache[name].filter((row) => row.id !== id);
      logActivity(`Deleted ${table.title || feature}: #${id}`, moduleId);
      return;
    }
    const name = storeName(moduleId, feature, table);
    const rows = store.read(name, table);
    const gone = rows.find((r) => r.id === id);
    store.write(name, rows.filter((r) => r.id !== id));
    logActivity(`Deleted ${table.title || feature}: ${gone && (table.id ? gone[table.id.key] : gone[table.nameKey] || `#${id}`)}`, moduleId);
  },

  reset() {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
    } catch { /* ignore */ }
  }
};
