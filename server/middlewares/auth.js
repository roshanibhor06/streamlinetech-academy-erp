import jwt from 'jsonwebtoken';
import { query, queryOne } from '../db/pool.js';

const DEV_FALLBACK_SECRET = 'streamline-erp-dev-jwt-secret-change-in-prod';

function getJwtSecret() {
  return (process.env.JWT_SECRET || '').trim() || DEV_FALLBACK_SECRET;
}

export const ALL_ROLES = [
  'Super Admin',
  'Accountant',
  'Branch Owner',
  'Student',
  'Trainer',
  'Company',
];

export function normalizeRole(role) {
  if (!role) return '';
  if (role === 'Trainer / Mentor') return 'Trainer';
  if (role === 'Industry / Company') return 'Company';
  return role;
}

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      userCode: user.user_code,
      role: user.role,
      email: user.email,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '12h' }
  );
}

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const queryToken = typeof req.query?.token === 'string' ? req.query.token.trim() : '';
    const token = bearer || queryToken;

    if (!token) {
      return res.status(401).json({ ok: false, error: 'Authentication required.' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await queryOne(
      `SELECT id, user_code, name, email, role, primary_branch_id, is_active
       FROM users WHERE id = ?`,
      [decoded.sub]
    );

    if (!user || !user.is_active) {
      return res.status(401).json({ ok: false, error: 'Invalid or inactive user account.' });
    }

    const assignedRows = await query(
      'SELECT branch_id FROM user_branches WHERE user_id = ?',
      [user.id]
    );
    const branchIds = assignedRows.map((r) => Number(r.branch_id));
    if (user.primary_branch_id && !branchIds.includes(Number(user.primary_branch_id))) {
      branchIds.push(Number(user.primary_branch_id));
    }

    let studentId = null;
    if (user.role === 'Student') {
      const stu = await queryOne('SELECT id FROM students WHERE user_id = ?', [user.id]);
      studentId = stu ? Number(stu.id) : null;
    }

    req.user = {
      id: Number(user.id),
      userCode: user.user_code,
      name: user.name,
      email: user.email,
      role: user.role,
      primaryBranchId: user.primary_branch_id ? Number(user.primary_branch_id) : null,
      branchIds,
      studentId,
    };

    return next();
  } catch (err) {
    return res.status(401).json({
      ok: false,
      error: err.name === 'TokenExpiredError' ? 'Session expired. Please sign in again.' : 'Invalid authentication token.',
    });
  }
}

export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ ok: false, error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        ok: false,
        error: `Forbidden: Role '${req.user.role}' does not have permission to access this financial resource.`,
      });
    }
    return next();
  };
}

/**
 * Resolves branch filtering strictly from the authenticated user's RBAC scope.
 * Branch Owner can only ever query their assigned branch_id(s).
 */
export function buildBranchFilter(req, columnAlias = 'branch_id', requestedBranchId = null) {
  const reqBranchNum =
    requestedBranchId && requestedBranchId !== 'All' && requestedBranchId !== 'All Branches'
      ? Number(requestedBranchId)
      : null;

  if (req.user.role === 'Branch Owner') {
    const allowed = req.user.branchIds;
    if (!allowed.length) {
      return { clause: '1 = 0', params: [], forbidden: true };
    }
    if (reqBranchNum && !allowed.includes(reqBranchNum)) {
      return { clause: '1 = 0', params: [], forbidden: true };
    }
    const targetIds = reqBranchNum ? [reqBranchNum] : allowed;
    const placeholders = targetIds.map(() => '?').join(',');
    return {
      clause: `${columnAlias} IN (${placeholders})`,
      params: targetIds,
      forbidden: false,
    };
  }

  if (reqBranchNum && Number.isFinite(reqBranchNum)) {
    return {
      clause: `${columnAlias} = ?`,
      params: [reqBranchNum],
      forbidden: false,
    };
  }

  return { clause: '1 = 1', params: [], forbidden: false };
}
