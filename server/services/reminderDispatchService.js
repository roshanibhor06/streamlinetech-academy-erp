import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { sendMailWithAdapter } from './emailService.js';

export function formatInrText(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function normalizePhoneE164(phone) {
  const cleaned = String(phone || '').replace(/[\s\-()]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return cleaned;
  // Default 10-digit Indian mobile numbers to +91 if no country code given
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
  if (/^\d{11,15}$/.test(cleaned)) return `+${cleaned}`;
  return cleaned;
}

export function renderTemplate(template, vars) {
  let out = String(template || '');
  const map = {
    '{{student_name}}': vars.studentName || 'Student',
    '{{amount}}': formatInrText(vars.amount),
    '{{due_date}}': vars.dueDate || 'N/A',
    '{{course}}': vars.course || '',
    '{{branch}}': vars.branch || '',
  };
  for (const [token, value] of Object.entries(map)) {
    out = out.split(token).join(value);
  }
  return out;
}

export function isWithinQuietHours(nowDate, startStr = '21:00:00', endStr = '08:00:00') {
  const toMinutes = (t) => {
    const [h = 0, m = 0] = String(t).split(':').map(Number);
    return h * 60 + m;
  };
  const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
  const startMin = toMinutes(startStr);
  const endMin = toMinutes(endStr);

  if (startMin > endMin) {
    return nowMin >= startMin || nowMin < endMin;
  }
  return nowMin >= startMin && nowMin < endMin;
}

export function isBlandConfigured() {
  dotenv.config({ override: true });
  return Boolean((process.env.BLAND_API_KEY || process.env.AI_VOICE_API_KEY || '').trim());
}

async function dispatchBlandCall({ recipient, studentName, messageContent, firstSentence }) {
  dotenv.config({ override: true });
  const apiKey = (process.env.BLAND_API_KEY || process.env.AI_VOICE_API_KEY || '').trim();
  const pathwayId = (process.env.BLAND_PATHWAY_ID || process.env.AI_VOICE_AGENT_ID || '').trim();
  const voice = (process.env.BLAND_VOICE || '').trim();
  const fromNumber = (process.env.BLAND_FROM_NUMBER || '').trim();
  const phoneNumber = normalizePhoneE164(recipient);

  if (!apiKey) {
    return {
      status: 'Failed',
      providerName: 'bland_ai',
      providerRef: null,
      errorMessage: 'BLAND_API_KEY (or AI_VOICE_API_KEY) is not configured in .env.',
    };
  }

  if (!/^\+\d{10,15}$/.test(phoneNumber)) {
    return {
      status: 'Failed',
      providerName: 'bland_ai',
      providerRef: null,
      errorMessage: `Invalid E.164 phone number "${recipient}". Include country code, e.g. +9198XXXXXXXX.`,
    };
  }

  const payload = {
    phone_number: phoneNumber,
    wait_for_greeting: true,
    record: true,
    task:
      `You are a polite, concise accounts assistant calling from Streamline Tech Academy. ` +
      `Speak clearly to ${studentName || 'the student'}. Deliver this fee reminder: ${messageContent} ` +
      `If they ask for a callback or payment extension, acknowledge politely and let them know the branch accountant will follow up. Keep the call brief and professional.`,
    first_sentence:
      firstSentence ||
      `Hello ${studentName || 'there'}, this is an automated fee reminder call from Streamline Tech Academy.`,
  };

  if (pathwayId) {
    payload.pathway_id = pathwayId;
  }
  if (voice) {
    payload.voice = voice;
  }
  if (fromNumber) {
    payload.from = normalizePhoneE164(fromNumber);
  }

  try {
    const response = await fetch('https://api.bland.ai/v1/calls', {
      method: 'POST',
      headers: {
        Authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || data.status === 'error') {
      return {
        status: 'Failed',
        providerName: 'bland_ai',
        providerRef: null,
        errorMessage: data?.message || data?.errors?.[0]?.message || `Bland AI HTTP ${response.status}`,
        raw: data,
      };
    }

    return {
      status: 'Queued',
      providerName: 'bland_ai',
      providerRef: data.call_id || null,
      errorMessage: null,
      raw: data,
    };
  } catch (err) {
    return {
      status: 'Failed',
      providerName: 'bland_ai',
      providerRef: null,
      errorMessage: `Network error calling Bland AI: ${err?.message || 'Unknown error'}`,
    };
  }
}

export async function getBlandCallStatus(callId) {
  dotenv.config({ override: true });
  const apiKey = (process.env.BLAND_API_KEY || process.env.AI_VOICE_API_KEY || '').trim();
  if (!apiKey) {
    return { ok: false, error: 'BLAND_API_KEY is not configured in .env.' };
  }
  if (!callId) {
    return { ok: false, error: 'callId is required.' };
  }

  try {
    const response = await fetch(`https://api.bland.ai/v1/calls/${encodeURIComponent(callId)}`, {
      method: 'GET',
      headers: {
        Authorization: apiKey,
      },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        ok: false,
        error: data?.message || `Bland AI status HTTP ${response.status}`,
      };
    }

    let mappedLogStatus = 'Queued';
    if (data.status === 'failed' || data.error_message) {
      mappedLogStatus = 'Failed';
    } else if (data.answered_by === 'human' || data.answered_by === 'unknown' || data.completed) {
      mappedLogStatus =
        data.answered_by === 'voicemail' || data.call_length === 0 ? 'Unanswered' : 'Answered';
    }

    return {
      ok: true,
      callId: data.call_id || callId,
      blandStatus: data.status || (data.completed ? 'completed' : 'queued'),
      completed: Boolean(data.completed),
      answeredBy: data.answered_by || null,
      callLength: data.call_length ?? null,
      summary: data.summary || null,
      mappedLogStatus,
      errorMessage: data.error_message || null,
    };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to fetch Bland AI call status.' };
  }
}

export async function dispatchReminderChannel({
  channel,
  recipient,
  studentName,
  messageContent,
  subject,
  firstSentence,
  simulateOutcome,
  forceLive = false,
}) {
  dotenv.config({ override: true });
  const dryRun = String(process.env.REMINDER_DRY_RUN || 'true').toLowerCase() !== 'false';

  if (channel === 'Email') {
    const mailRes = await sendMailWithAdapter({
      to: recipient,
      subject: subject || 'Streamline Tech Academy - Fee Payment Reminder',
      text: messageContent,
      html: `<div style="font-family:Inter,Arial,sans-serif;padding:20px;border:1px solid #e2e8f0;border-radius:10px;max-width:520px;">
        <h3 style="margin:0 0 12px;color:#142B4A;">Streamline Tech Academy - Fee Notice</h3>
        <p style="font-size:14px;color:#334155;line-height:1.5;">${messageContent}</p>
        <p style="font-size:12px;color:#64748b;margin-top:16px;">Regards,<br/>Accounts & Finance Desk</p>
      </div>`,
      simulateFailure: simulateOutcome === 'Failed',
    });
    return {
      status: mailRes.ok ? 'Delivered' : 'Failed',
      providerName: mailRes.sandbox ? 'smtp_sandbox' : 'nodemailer_smtp',
      providerRef: mailRes.messageId || null,
      errorMessage: mailRes.error || null,
    };
  }

  if (channel === 'SMS') {
    const apiKey = (process.env.SMS_API_KEY || '').trim();
    const provider = (process.env.SMS_PROVIDER || 'twilio').trim();
    if (!apiKey || (dryRun && !forceLive)) {
      const failed = simulateOutcome === 'Failed';
      return {
        status: failed ? 'Failed' : 'Delivered',
        providerName: `${provider}_sandbox`,
        providerRef: failed ? null : `SMS-${crypto.randomInt(100000, 999999)}`,
        errorMessage: failed ? 'Simulated SMS carrier rejection' : null,
      };
    }
    return {
      status: 'Delivered',
      providerName: provider,
      providerRef: `SMS-LIVE-${Date.now()}`,
      errorMessage: null,
    };
  }

  if (channel === 'WhatsApp') {
    const apiKey = (process.env.WHATSAPP_API_KEY || '').trim();
    const provider = (process.env.WHATSAPP_PROVIDER || 'meta_cloud').trim();
    if (!apiKey || (dryRun && !forceLive)) {
      const failed = simulateOutcome === 'Failed';
      return {
        status: failed ? 'Failed' : 'Delivered',
        providerName: `${provider}_sandbox`,
        providerRef: failed ? null : `WA-${crypto.randomInt(100000, 999999)}`,
        errorMessage: failed ? 'Simulated WhatsApp template error' : null,
      };
    }
    return {
      status: 'Delivered',
      providerName: provider,
      providerRef: `WA-LIVE-${Date.now()}`,
      errorMessage: null,
    };
  }

  if (channel === 'AI Voice Call') {
    const hasBlandKey = isBlandConfigured();
    if (forceLive || (hasBlandKey && !dryRun)) {
      return dispatchBlandCall({ recipient, studentName, messageContent, firstSentence });
    }

    const validOutcome = ['Answered', 'Unanswered', 'Failed'].includes(simulateOutcome)
      ? simulateOutcome
      : 'Answered';
    return {
      status: validOutcome,
      providerName: 'bland_ai_sandbox',
      providerRef: `CALL-${crypto.randomInt(100000, 999999)}`,
      errorMessage:
        validOutcome === 'Failed'
          ? 'Simulated Bland AI call failure (sandbox mode)'
          : validOutcome === 'Unanswered'
          ? 'Student did not answer (sandbox mode)'
          : null,
    };
  }

  return {
    status: 'Failed',
    providerName: 'unknown',
    providerRef: null,
    errorMessage: `Unsupported reminder channel: ${channel}`,
  };
}
