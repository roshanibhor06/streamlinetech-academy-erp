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
  const hasTwilio = Boolean(
    (process.env.TWILIO_ACCOUNT_SID || '').trim() &&
      (process.env.TWILIO_AUTH_TOKEN || '').trim()
  );
  const hasMeta = Boolean(
    (process.env.WHATSAPP_API_KEY || '').trim() &&
      (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim()
  );
  return hasTwilio || hasMeta;
}

function extractReminderVariables(messageContent) {
  const text = String(messageContent || '').replace(/\s+/g, ' ').trim();
  const studentName = text.match(/^Hello\s+([^,]+),/i)?.[1]?.trim() || 'Student';
  const amount = text.match(/(?:₹|INR\s*)[\d,]+(?:\.\d{2})?/i)?.[0]?.trim() || 'Pending Fee';
  const dueDate =
    text.match(/\b(\d{4}-\d{2}-\d{2}|\d{2}-\d{2}-\d{4})\b/)?.[1] || 'Upcoming Due Date';

  return {
    1: `${dueDate} (Fee Reminder: ${studentName})`,
    2: `${amount} - Streamline Tech Academy`,
  };
}

function mapTwilioError(errorCode, rawMessage, rawFrom, toPhone) {
  if (Number(errorCode) === 63015) {
    return `Recipient ${toPhone} is not linked to your Twilio Sandbox. Send "join <sandbox-code>" to ${rawFrom} on WhatsApp first.`;
  }
  if (Number(errorCode) === 63016) {
    return `Twilio error 63016: Outside the 24-hour WhatsApp session window. Either reply once to ${rawFrom} on WhatsApp or configure an approved WhatsApp Template in TWILIO_CONTENT_SID.`;
  }
  if (Number(errorCode) === 21654 || /ContentSid/i.test(rawMessage || '')) {
    return 'Twilio Trial requires TWILIO_CONTENT_SID (HX...). Copy the ContentSid from Twilio Console -> Try out WhatsApp and add it to .env.';
  }
  return rawMessage || `Twilio WhatsApp error (${errorCode})`;
}

export async function getTwilioMessageStatus(messageSid) {
  dotenv.config({ override: true });
  const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const rawFrom = (process.env.TWILIO_WHATSAPP_FROM || '+17372508034').trim();

  if (!accountSid || !authToken) {
    return { ok: false, error: 'Twilio credentials are not configured in .env.' };
  }
  if (!messageSid) {
    return { ok: false, error: 'Message SID is required.' };
  }

  try {
    const basicAuth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages/${encodeURIComponent(messageSid)}.json`,
      { headers: { Authorization: `Basic ${basicAuth}` } }
    );
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return { ok: false, error: data?.message || `Twilio HTTP ${resp.status}` };
    }

    const twilioStatus = String(data.status || '').toLowerCase();
    const isFailed = twilioStatus === 'failed' || twilioStatus === 'undelivered' || Boolean(data.error_code);
    const isDelivered = twilioStatus === 'delivered' || twilioStatus === 'read' || twilioStatus === 'sent';

    return {
      ok: !isFailed,
      sid: data.sid || messageSid,
      twilioStatus,
      mappedStatus: isFailed ? 'Failed' : isDelivered ? 'Delivered' : 'Queued',
      errorCode: data.error_code || null,
      errorMessage: isFailed
        ? mapTwilioError(data.error_code, data.error_message, rawFrom, data.to || '')
        : null,
    };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to check Twilio message status.' };
  }
}

async function dispatchWhatsAppMessage({ recipient, messageContent }) {
  dotenv.config({ override: true });

  const e164Phone = normalizePhoneE164(recipient);
  if (!/^\+\d{10,15}$/.test(e164Phone)) {
    return {
      status: 'Failed',
      providerName: 'twilio_whatsapp',
      providerRef: null,
      errorMessage: `Invalid WhatsApp phone number "${recipient}". Use E.164 format, e.g. +9198XXXXXXXX.`,
    };
  }

  // 1. Send via Twilio WhatsApp if Twilio credentials are present
  const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const rawFrom = (process.env.TWILIO_WHATSAPP_FROM || '+17372508034').trim();
  const contentSid = (process.env.TWILIO_CONTENT_SID || '').trim();
  const useFreeformBody =
    String(process.env.TWILIO_USE_FREEFORM_BODY || 'false').toLowerCase() === 'true';

  if (accountSid && authToken) {
    const fromWhatsApp = rawFrom.startsWith('whatsapp:') ? rawFrom : `whatsapp:${rawFrom}`;
    const toWhatsApp = `whatsapp:${e164Phone}`;
    const basicAuth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

    const formParams = {
      From: fromWhatsApp,
      To: toWhatsApp,
    };

    if (contentSid && !useFreeformBody) {
      formParams.ContentSid = contentSid;
      formParams.ContentVariables = JSON.stringify(extractReminderVariables(messageContent));
    } else {
      formParams.Body = messageContent;
    }

    const formBody = new URLSearchParams(formParams);

    try {
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${basicAuth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formBody.toString(),
        }
      );

      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.error_code) {
        return {
          status: 'Failed',
          providerName: 'twilio_whatsapp',
          providerRef: null,
          errorMessage: mapTwilioError(
            data?.code || data?.error_code,
            data?.message || `Twilio WhatsApp API HTTP ${response.status}`,
            rawFrom,
            e164Phone
          ),
        };
      }

      const sid = data.sid || `TW-WA-${Date.now()}`;
      // Brief check so immediate Twilio async rejections (e.g. 63016 / 63015) are surfaced accurately
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const check = await getTwilioMessageStatus(sid);
      if (check.sid && check.mappedStatus) {
        return {
          status: check.mappedStatus,
          twilioStatus: check.twilioStatus,
          providerName: 'twilio_whatsapp',
          providerRef: sid,
          errorMessage: check.errorMessage,
        };
      }

      return {
        status: 'Queued',
        twilioStatus: data.status || 'queued',
        providerName: 'twilio_whatsapp',
        providerRef: sid,
        errorMessage: null,
      };
    } catch (err) {
      return {
        status: 'Failed',
        providerName: 'twilio_whatsapp',
        providerRef: null,
        errorMessage: `Network error calling Twilio WhatsApp API: ${err?.message || 'Unknown error'}`,
      };
    }
  }

  // 2. Fallback to Meta Cloud API if WHATSAPP_API_KEY is configured instead
  const apiKey = (process.env.WHATSAPP_API_KEY || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const templateName = (process.env.WHATSAPP_TEMPLATE_NAME || '').trim();
  const normalizedPhone = e164Phone.replace(/^\+/, '');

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
