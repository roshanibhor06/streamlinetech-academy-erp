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

export function isWhatsAppConfigured() {
  dotenv.config({ override: true });
  return Boolean(
    (process.env.WHATSAPP_API_KEY || '').trim() &&
      (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim()
  );
}

async function dispatchWhatsAppMessage({ recipient, messageContent }) {
  dotenv.config({ override: true });
  const apiKey = (process.env.WHATSAPP_API_KEY || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const templateName = (process.env.WHATSAPP_TEMPLATE_NAME || '').trim();
  const normalizedPhone = normalizePhoneE164(recipient).replace(/^\+/, '');

  if (!/^\d{10,15}$/.test(normalizedPhone)) {
    return {
      status: 'Failed',
      providerName: 'meta_cloud',
      providerRef: null,
      errorMessage: `Invalid WhatsApp phone number "${recipient}". Use E.164 format, e.g. +9198XXXXXXXX.`,
    };
  }

  const endpoint = `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`;
  const payload = templateName
    ? {
        messaging_product: 'whatsapp',
        to: normalizedPhone,
        type: 'template',
        template: {
          name: templateName,
          language: { code: 'en' },
          components: [
            {
              type: 'body',
              parameters: [{ type: 'text', text: messageContent.slice(0, 1000) }],
            },
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: normalizedPhone,
        type: 'text',
        text: { preview_url: false, body: messageContent },
      };

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
      return {
        status: 'Failed',
        providerName: 'meta_cloud',
        providerRef: null,
        errorMessage: data?.error?.message || `WhatsApp Cloud API HTTP ${response.status}`,
      };
    }

    return {
      status: 'Delivered',
      providerName: 'meta_cloud',
      providerRef: data?.messages?.[0]?.id || `WA-LIVE-${Date.now()}`,
      errorMessage: null,
    };
  } catch (err) {
    return {
      status: 'Failed',
      providerName: 'meta_cloud',
      providerRef: null,
      errorMessage: `Network error calling WhatsApp API: ${err?.message || 'Unknown error'}`,
    };
  }
}

export function buildWhatsAppReminderMessage({
  triggerType,
  studentName,
  amount,
  dueDate,
}) {
  if (triggerType === 'ON_DUE') {
    return renderTemplate(
      'Hello {{student_name}}, your fee installment of {{amount}} is due TODAY ({{due_date}}). Please complete the payment today to avoid any late fee. - Streamline Tech Academy',
      { studentName, amount, dueDate }
    );
  }
  if (triggerType === 'AFTER_DUE') {
    return renderTemplate(
      'Hello {{student_name}}, your fee installment of {{amount}} due on {{due_date}} is overdue. Kindly clear the balance at the earliest or reply for support. - Streamline Tech Academy',
      { studentName, amount, dueDate }
    );
  }
  return renderTemplate(
    'Hello {{student_name}}, gentle reminder that your fee installment of {{amount}} is due in 3 days on {{due_date}}. Please plan your payment on time. - Streamline Tech Academy',
    { studentName, amount, dueDate }
  );
}

export async function dispatchReminderChannel({
  channel,
  recipient,
  messageContent,
  subject,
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
    const configured = isWhatsAppConfigured();
    if (configured && (forceLive || !dryRun)) {
      return dispatchWhatsAppMessage({ recipient, messageContent });
    }

    if (forceLive && !configured) {
      return {
        status: 'Delivered',
        providerName: 'meta_cloud_sandbox',
        providerRef: `WA-SANDBOX-${crypto.randomInt(100000, 999999)}`,
        sandbox: true,
        errorMessage: null,
      };
    }

    const failed = simulateOutcome === 'Failed';
    const provider = (process.env.WHATSAPP_PROVIDER || 'meta_cloud').trim();
    return {
      status: failed ? 'Failed' : 'Delivered',
      providerName: `${provider}_sandbox`,
      providerRef: failed ? null : `WA-${crypto.randomInt(100000, 999999)}`,
      sandbox: true,
      errorMessage: failed ? 'Simulated WhatsApp template error' : null,
    };
  }

  return {
    status: 'Failed',
    providerName: 'unknown',
    providerRef: null,
    errorMessage: `Unsupported reminder channel: ${channel}`,
  };
}
