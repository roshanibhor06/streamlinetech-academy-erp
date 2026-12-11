import nodemailer from 'nodemailer';
import crypto from 'node:crypto';
import dotenv from 'dotenv';

export function isSmtpConfigured() {
  dotenv.config({ override: true });
  return Boolean(
    (process.env.SMTP_USER || '').trim() && (process.env.SMTP_PASS || '').trim()
  );
}

export function createTransporter() {
  dotenv.config({ override: true });
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);

  if (!user || !pass) return null;

  if (host) {
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
}

export async function sendMailWithAdapter({
  to,
  cc,
  subject,
  text,
  html,
  attachments = [],
  simulateFailure = false,
}) {
  if (simulateFailure) {
    return {
      ok: false,
      status: 'Failed',
      error: 'Simulated SMTP delivery failure (421 Temporary service unavailable).',
    };
  }

  const transporter = createTransporter();
  const fromName = (process.env.SMTP_FROM_NAME || 'Streamline Tech ERP Finance').trim();
  const fromUser = (process.env.SMTP_USER || 'noreply@streamlinetech.edu').trim();

  if (!transporter) {
    const dryRun = String(process.env.REMINDER_DRY_RUN || 'true').toLowerCase() !== 'false';
    if (!dryRun) {
      return {
        ok: false,
        status: 'Failed',
        error: 'SMTP_USER / SMTP_PASS not configured in .env and REMINDER_DRY_RUN is disabled.',
      };
    }
    return {
      ok: true,
      sandbox: true,
      status: 'Sent',
      messageId: `sandbox-smtp-${crypto.randomUUID()}`,
      note: 'SMTP credentials not set; logged via safe sandbox mode.',
    };
  }

  try {
    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromUser}>`,
      to,
      cc: cc || undefined,
      subject,
      text,
      html,
      attachments,
    });
    return {
      ok: true,
      sandbox: false,
      status: 'Sent',
      messageId: info.messageId || `smtp-${Date.now()}`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'Failed',
      error: err?.message || 'SMTP dispatch failed.',
    };
  }
}
