import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import {
  dispatchReminderChannel,
  getBlandCallStatus,
  isBlandConfigured,
  normalizePhoneE164,
  renderTemplate,
} from './services/reminderDispatchService.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.OTP_SERVER_PORT || 4000);

app.use(cors());
app.use(express.json());

// In-memory store for active 6-digit Email OTPs (5-minute expiry, max 5 attempts)
const otpStore = new Map();

function createTransporter() {
  const user = (process.env.SMTP_USER || '').trim();
  // Gmail App Passwords are often copied with spaces (e.g. "abcd efgh ijkl mnop")
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);

  if (!user || !pass) {
    return null;
  }

  if (host) {
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  // Default to Gmail SMTP (works with a Gmail App Password)
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
}

app.get('/api/health', (_req, res) => {
  dotenv.config({ override: true });
  const configured = Boolean(
    (process.env.SMTP_USER || '').trim() && (process.env.SMTP_PASS || '').trim()
  );
  res.json({
    ok: true,
    emailConfigured: configured,
    blandConfigured: isBlandConfigured(),
  });
});

app.post('/api/reminders/test-call', async (req, res) => {
  dotenv.config({ override: true });
  const phone = normalizePhoneE164(req.body?.phone);
  const studentName = String(req.body?.studentName || 'Student').trim();
  const amount = Number(req.body?.amount || 25000);
  const dueDate = String(req.body?.dueDate || '2026-12-10').trim();
  const customMessage = String(req.body?.message || '').trim();
  const forceLive = req.body?.forceLive !== false;

  if (!phone) {
    return res.status(400).json({ ok: false, error: 'Phone number is required.' });
  }

  const messageContent =
    customMessage ||
    renderTemplate(
      'Dear {{student_name}}, this is a fee reminder from Streamline Tech Academy for {{amount}} due on {{due_date}}.',
      { studentName, amount, dueDate }
    );

  const result = await dispatchReminderChannel({
    channel: 'AI Voice Call',
    recipient: phone,
    studentName,
    messageContent,
    firstSentence: `Hello ${studentName}, this is a fee reminder call from Streamline Tech Academy regarding your pending installment of ${Math.round(amount)} rupees due on ${dueDate}.`,
    forceLive,
  });

  if (result.status === 'Failed') {
    return res.status(400).json({
      ok: false,
      phone,
      ...result,
    });
  }

  return res.json({
    ok: true,
    phone,
    messageContent,
    ...result,
  });
});

app.get('/api/reminders/call-status/:callId', async (req, res) => {
  const result = await getBlandCallStatus(req.params.callId);
  if (!result.ok) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

app.post('/api/2fa/send-email-otp', async (req, res) => {
  dotenv.config({ override: true });
  const email = String(req.body?.email || '').trim().toLowerCase();
  const name = String(req.body?.name || 'User').trim();

  if (!email || !email.includes('@')) {
    return res.status(400).json({ ok: false, error: 'Valid email is required.' });
  }

  const transporter = createTransporter();
  if (!transporter) {
    return res.status(503).json({
      ok: false,
      reason: 'smtp_not_configured',
      error:
        'SMTP_USER and SMTP_PASS are not set in .env. Add your Gmail & App Password in .env and restart the server.',
    });
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const expiresAt = Date.now() + 5 * 60 * 1000;

  otpStore.set(email, { code: otpCode, expiresAt, attempts: 0 });

  try {
    await transporter.sendMail({
      from: `"Streamline Tech Erp Security" <${process.env.SMTP_USER}>`,
      to: email,
      subject: `${otpCode} is your Streamline Tech Erp verification code`,
      text: `Hello ${name},\n\nYour 6-digit verification code for Streamline Tech Erp is: ${otpCode}\n\nThis code expires in 5 minutes. Do not share it with anyone.`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; max-width: 480px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
          <div style="background: #142B4A; color: #ffffff; padding: 18px 24px;">
            <h2 style="margin: 0; font-size: 18px;">Streamline Tech Erp</h2>
            <p style="margin: 4px 0 0; font-size: 12px; color: #8EC5F5;">Two-Factor Authentication</p>
          </div>
          <div style="padding: 24px; color: #142B4A; background: #ffffff;">
            <p style="margin: 0 0 12px; font-size: 14px;">Hello <strong>${name}</strong>,</p>
            <p style="margin: 0 0 18px; font-size: 14px;">Use the 6-digit verification code below to finish signing in:</p>
            <div style="background: #F3F6FB; border: 1px solid #8EC5F5; border-radius: 10px; padding: 14px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #3478C8;">
              ${otpCode}
            </div>
            <p style="margin: 18px 0 0; font-size: 12px; color: #64748b;">This code expires in 5 minutes. If you did not attempt to sign in, you can safely ignore this email.</p>
          </div>
        </div>
      `,
    });

    return res.json({ ok: true, message: `OTP sent to ${email}` });
  } catch (err) {
    otpStore.delete(email);
    return res.status(500).json({
      ok: false,
      reason: 'smtp_failed',
      error: `Failed to send OTP email: ${err?.message || 'SMTP error'}`,
    });
  }
});

app.post('/api/2fa/verify-email-otp', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const code = String(req.body?.code || '').trim();

  if (!email || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ ok: false, error: 'Enter a valid 6-digit code.' });
  }

  const record = otpStore.get(email);
  if (!record) {
    return res.status(400).json({
      ok: false,
      error: 'No active OTP found for this email. Click Resend OTP.',
    });
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(email);
    return res.status(400).json({
      ok: false,
      error: 'This OTP code has expired. Please request a new code.',
    });
  }

  record.attempts += 1;
  if (record.attempts > 5) {
    otpStore.delete(email);
    return res.status(429).json({
      ok: false,
      error: 'Too many invalid attempts. Please request a new OTP.',
    });
  }

  if (record.code !== code) {
    return res.status(400).json({
      ok: false,
      error: 'Incorrect Email OTP code. Please check your inbox and try again.',
    });
  }

  otpStore.delete(email);
  return res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Streamline Tech Erp 2FA Email Server running on http://localhost:${PORT}`);
});
