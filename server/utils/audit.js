import crypto from 'node:crypto';
import { getPool } from '../db/pool.js';

export function getClientIp(req) {
  const forwarded = req?.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim().slice(0, 45);
  }
  return (req?.ip || req?.socket?.remoteAddress || '127.0.0.1').slice(0, 45);
}

export async function logFinancialAudit(
  connOrPool,
  {
    actor,
    action,
    entityType,
    entityId,
    branchId = null,
    oldValues = null,
    newValues = null,
    auditFlag = 'Normal',
    ipAddress = null,
    attachmentRef = null,
  }
) {
  const db = connOrPool || getPool();
  const logCode = `AUD-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
  await db.execute(
    `INSERT INTO financial_audit_logs
      (log_code, actor_id, actor_name, actor_role, action, entity_type, entity_id, branch_id, old_values_json, new_values_json, audit_flag, ip_address, attachment_ref)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      logCode,
      actor?.id || null,
      actor?.name || 'System',
      actor?.role || 'System',
      action,
      entityType,
      String(entityId),
      branchId || null,
      oldValues ? JSON.stringify(oldValues) : null,
      newValues ? JSON.stringify(newValues) : null,
      auditFlag,
      ipAddress,
      attachmentRef,
    ]
  );
  return logCode;
}

export async function createNotification(
  connOrPool,
  {
    userId = null,
    targetRole = 'Accountant',
    branchId = null,
    alertType,
    severity = 'warning',
    title,
    message,
  }
) {
  const db = connOrPool || getPool();
  await db.execute(
    `INSERT INTO notifications (user_id, target_role, branch_id, alert_type, severity, title, message)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, targetRole, branchId, alertType, severity, title, message]
  );
}
