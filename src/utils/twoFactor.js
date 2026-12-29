// // Pure-JS RFC 6238 TOTP (Google/Microsoft Authenticator) + Email OTP API utilities

// const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// export function generateBase32Secret(length = 16) {
//   let secret = '';
//   if (window.crypto?.getRandomValues) {
//     const bytes = new Uint8Array(length);
//     window.crypto.getRandomValues(bytes);
//     for (let i = 0; i < length; i += 1) {
//       secret += BASE32_ALPHABET[bytes[i] % 32];
//     }
//     return secret;
//   }
//   for (let i = 0; i < length; i += 1) {
//     secret += BASE32_ALPHABET[Math.floor(Math.random() * 32)];
//   }
//   return secret;
// }

// function decodeBase32(base32) {
//   const cleaned = String(base32 || '')
//     .toUpperCase()
//     .replace(/=+$/, '')
//     .replace(/[^A-Z2-7]/g, '');

//   let bits = 0;
//   let value = 0;
//   const bytes = [];

//   for (let i = 0; i < cleaned.length; i += 1) {
//     const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
//     if (idx === -1) continue;
//     value = (value << 5) | idx;
//     bits += 5;
//     if (bits >= 8) {
//       bytes.push((value >>> (bits - 8)) & 0xff);
//       bits -= 8;
//     }
//   }
//   return new Uint8Array(bytes);
// }

// // Pure-JS SHA-1 (works in every HTTP/HTTPS/LAN browser without needing crypto.subtle)
// function sha1(messageBytes) {
//   const ml = messageBytes.length * 8;
//   const paddedLength = Math.ceil((messageBytes.length + 9) / 64) * 64;
//   const padded = new Uint8Array(paddedLength);
//   padded.set(messageBytes);
//   padded[messageBytes.length] = 0x80;

//   const view = new DataView(padded.buffer);
//   view.setUint32(paddedLength - 8, Math.floor(ml / 0x100000000), false);
//   view.setUint32(paddedLength - 4, ml >>> 0, false);

//   let h0 = 0x67452301;
//   let h1 = 0xefcdab89;
//   let h2 = 0x98badcfe;
//   let h3 = 0x10325476;
//   let h4 = 0xc3d2e1f0;

//   const w = new Uint32Array(80);
//   const rotl = (n, bits) => ((n << bits) | (n >>> (32 - bits))) >>> 0;

//   for (let offset = 0; offset < paddedLength; offset += 64) {
//     for (let i = 0; i < 16; i += 1) {
//       w[i] = view.getUint32(offset + i * 4, false);
//     }
//     for (let i = 16; i < 80; i += 1) {
//       w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
//     }

//     let a = h0;
//     let b = h1;
//     let c = h2;
//     let d = h3;
//     let e = h4;

//     for (let i = 0; i < 80; i += 1) {
//       let f = 0;
//       let k = 0;
//       if (i < 20) {
//         f = (b & c) | (~b & d);
//         k = 0x5a827999;
//       } else if (i < 40) {
//         f = b ^ c ^ d;
//         k = 0x6ed9eba1;
//       } else if (i < 60) {
//         f = (b & c) | (b & d) | (c & d);
//         k = 0x8f1bbcdc;
//       } else {
//         f = b ^ c ^ d;
//         k = 0xca62c1d6;
//       }

//       const temp = (rotl(a, 5) + f + e + k + w[i]) >>> 0;
//       e = d;
//       d = c;
//       c = rotl(b, 30);
//       b = a;
//       a = temp;
//     }

//     h0 = (h0 + a) >>> 0;
//     h1 = (h1 + b) >>> 0;
//     h2 = (h2 + c) >>> 0;
//     h3 = (h3 + d) >>> 0;
//     h4 = (h4 + e) >>> 0;
//   }

//   const out = new Uint8Array(20);
//   const outView = new DataView(out.buffer);
//   outView.setUint32(0, h0, false);
//   outView.setUint32(4, h1, false);
//   outView.setUint32(8, h2, false);
//   outView.setUint32(12, h3, false);
//   outView.setUint32(16, h4, false);
//   return out;
// }

// function hmacSha1(keyBytes, messageBytes) {
//   const blockSize = 64;
//   let normalizedKey = keyBytes;
//   if (normalizedKey.length > blockSize) {
//     normalizedKey = sha1(normalizedKey);
//   }
//   const paddedKey = new Uint8Array(blockSize);
//   paddedKey.set(normalizedKey);

//   const oKeyPad = new Uint8Array(blockSize);
//   const iKeyPad = new Uint8Array(blockSize);
//   for (let i = 0; i < blockSize; i += 1) {
//     oKeyPad[i] = paddedKey[i] ^ 0x5c;
//     iKeyPad[i] = paddedKey[i] ^ 0x36;
//   }

//   const innerInput = new Uint8Array(blockSize + messageBytes.length);
//   innerInput.set(iKeyPad);
//   innerInput.set(messageBytes, blockSize);
//   const innerHash = sha1(innerInput);

//   const outerInput = new Uint8Array(blockSize + innerHash.length);
//   outerInput.set(oKeyPad);
//   outerInput.set(innerHash, blockSize);
//   return sha1(outerInput);
// }

// function generateTotpForStep(secret, counter) {
//   const keyBytes = decodeBase32(secret);
//   if (keyBytes.length === 0) return '';

//   const msg = new Uint8Array(8);
//   const view = new DataView(msg.buffer);
//   view.setUint32(0, Math.floor(counter / 0x100000000), false);
//   view.setUint32(4, counter >>> 0, false);

//   const hmac = hmacSha1(keyBytes, msg);
//   const offset = hmac[hmac.length - 1] & 0x0f;

//   const binaryCode =
//     ((hmac[offset] & 0x7f) << 24) |
//     ((hmac[offset + 1] & 0xff) << 16) |
//     ((hmac[offset + 2] & 0xff) << 8) |
//     (hmac[offset + 3] & 0xff);

//   return String(binaryCode % 1000000).padStart(6, '0');
// }

// export function verifyTotpCode(secret, userCode) {
//   const normalized = String(userCode || '').trim();
//   if (!/^\d{6}$/.test(normalized)) return false;

//   const currentStep = Math.floor(Date.now() / 1000 / 30);
//   // Allow +/- 2 steps (60s drift tolerance)
//   for (const delta of [0, -1, 1, -2, 2]) {
//     const expected = generateTotpForStep(secret, currentStep + delta);
//     if (expected && expected === normalized) return true;
//   }
//   return false;
// }

// export function buildOtpAuthUri(email, secret) {
//   const issuer = 'StreamlineTechERP';
//   const label = `${issuer}:${email}`;
//   return `otpauth://totp/${encodeURIComponent(label)}?secret=${secret}&issuer=${encodeURIComponent(
//     issuer
//   )}&algorithm=SHA1&digits=6&period=30`;
// }

// export function getOrCreateTotpSecret(email) {
//   const key = `erp_totp_secret_${String(email || '').toLowerCase()}`;
//   let secret = localStorage.getItem(key);
//   if (!secret) {
//     secret = generateBase32Secret(16);
//     localStorage.setItem(key, secret);
//   }
//   return secret;
// }

// export function isTotpEnrolled(email) {
//   return localStorage.getItem(`erp_totp_enrolled_${String(email || '').toLowerCase()}`) === 'true';
// }

// export function markTotpEnrolled(email) {
//   localStorage.setItem(`erp_totp_enrolled_${String(email || '').toLowerCase()}`, 'true');
// }

// export function resetTotpSetup(email) {
//   const normalized = String(email || '').toLowerCase();
//   localStorage.removeItem(`erp_totp_enrolled_${normalized}`);
//   localStorage.removeItem(`erp_totp_secret_${normalized}`);
//   clearTrustedDeviceFor2FA(normalized);
// }

// const TRUSTED_DEVICE_PREFIX = 'erp_2fa_trusted_';
// const DEFAULT_TRUST_DAYS = 30;

// export function isDeviceTrustedFor2FA(email) {
//   const normalized = String(email || '').trim().toLowerCase();
//   if (!normalized) return false;
//   try {
//     const raw = localStorage.getItem(`${TRUSTED_DEVICE_PREFIX}${normalized}`);
//     if (!raw) return false;
//     const parsed = JSON.parse(raw);
//     if (parsed && typeof parsed.expiresAt === 'number' && parsed.expiresAt > Date.now()) {
//       return true;
//     }
//     localStorage.removeItem(`${TRUSTED_DEVICE_PREFIX}${normalized}`);
//     return false;
//   } catch {
//     return false;
//   }
// }

// export function trustDeviceFor2FA(email, days = DEFAULT_TRUST_DAYS) {
//   const normalized = String(email || '').trim().toLowerCase();
//   if (!normalized) return;
//   try {
//     const now = Date.now();
//     localStorage.setItem(
//       `${TRUSTED_DEVICE_PREFIX}${normalized}`,
//       JSON.stringify({
//         trustedAt: now,
//         expiresAt: now + days * 24 * 60 * 60 * 1000,
//       })
//     );
//   } catch {
//     // Ignore storage quota issues
//   }
// }

// export function clearTrustedDeviceFor2FA(email) {
//   const normalized = String(email || '').trim().toLowerCase();
//   if (!normalized) return;
//   try {
//     localStorage.removeItem(`${TRUSTED_DEVICE_PREFIX}${normalized}`);
//   } catch {
//     // Ignore storage errors
//   }
// }

// export function isEmailJsConfigured() {
//   return Boolean(
//     import.meta.env.VITE_EMAILJS_SERVICE_ID &&
//       import.meta.env.VITE_EMAILJS_TEMPLATE_ID &&
//       import.meta.env.VITE_EMAILJS_PUBLIC_KEY
//   );
// }

// // Send real 6-digit Email OTP via local Express/Nodemailer server (/api/2fa/send-email-otp)
// // or EmailJS fallback if VITE_EMAILJS_* keys are set.
// export async function requestEmailOtp({ toEmail, toName }) {
//   try {
//     const res = await fetch('/api/2fa/send-email-otp', {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({ email: toEmail, name: toName }),
//     });
//     const data = await res.json().catch(() => ({}));
//     if (res.ok && data.ok) {
//       return { sent: true, via: 'smtp' };
//     }
//     if (data?.reason === 'smtp_not_configured' && isEmailJsConfigured()) {
//       return await sendViaEmailJS({ toEmail, toName });
//     }
//     return {
//       sent: false,
//       reason: data?.reason || 'failed',
//       error: data?.error || 'Could not send Email OTP.',
//     };
//   } catch {
//     if (isEmailJsConfigured()) {
//       return await sendViaEmailJS({ toEmail, toName });
//     }
//     return {
//       sent: false,
//       reason: 'server_unreachable',
//       error: 'OTP Email server is not running. Start it with "npm run dev" or configure EmailJS.',
//     };
//   }
// }

// export async function verifyEmailOtp({ email, code, fallbackCode }) {
//   if (fallbackCode) {
//     return { ok: code === fallbackCode };
//   }
//   try {
//     const res = await fetch('/api/2fa/verify-email-otp', {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({ email, code }),
//     });
//     const data = await res.json().catch(() => ({}));
//     return {
//       ok: Boolean(res.ok && data.ok),
//       error: data?.error || 'Invalid Email OTP code.',
//     };
//   } catch {
//     return { ok: false, error: 'Could not reach OTP verification server.' };
//   }
// }

// async function sendViaEmailJS({ toEmail, toName }) {
//   const serviceId = (import.meta.env.VITE_EMAILJS_SERVICE_ID || '').trim();
//   const templateId = (import.meta.env.VITE_EMAILJS_TEMPLATE_ID || '').trim();
//   const publicKey = (import.meta.env.VITE_EMAILJS_PUBLIC_KEY || '').trim();
//   const arr = new Uint32Array(1);
//   window.crypto.getRandomValues(arr);
//   const otpCode = String(100000 + (arr[0] % 900000));

//   try {
//     const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({
//         service_id: serviceId,
//         template_id: templateId,
//         user_id: publicKey,
//         template_params: {
//           to_email: toEmail,
//           to_name: toName || toEmail,
//           otp_code: otpCode,
//           passcode: otpCode,
//           app_name: 'Streamline Tech Erp',
//         },
//       }),
//     });
//     if (!response.ok) {
//       return { sent: false, reason: 'failed', error: 'EmailJS delivery failed.' };
//     }
//     return { sent: true, via: 'emailjs', fallbackCode: otpCode };
//   } catch {
//     return { sent: false, reason: 'failed', error: 'EmailJS request failed.' };
//   }
// }

// Pure-JS RFC 6238 TOTP (Google/Microsoft Authenticator) + Email OTP API utilities

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateBase32Secret(length = 16) {
  let secret = "";
  if (window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(length);
    window.crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i += 1) {
      secret += BASE32_ALPHABET[bytes[i] % 32];
    }
    return secret;
  }
  for (let i = 0; i < length; i += 1) {
    secret += BASE32_ALPHABET[Math.floor(Math.random() * 32)];
  }
  return secret;
}

function decodeBase32(base32) {
  const cleaned = String(base32 || "")
    .toUpperCase()
    .replace(/=+$/, "")
    .replace(/[^A-Z2-7]/g, "");

  let bits = 0;
  let value = 0;
  const bytes = [];

  for (let i = 0; i < cleaned.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(bytes);
}

// Pure-JS SHA-1 (works in every HTTP/HTTPS/LAN browser without needing crypto.subtle)
function sha1(messageBytes) {
  const ml = messageBytes.length * 8;
  const paddedLength = Math.ceil((messageBytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(messageBytes);
  padded[messageBytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, Math.floor(ml / 0x100000000), false);
  view.setUint32(paddedLength - 4, ml >>> 0, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;

  const w = new Uint32Array(80);
  const rotl = (n, bits) => ((n << bits) | (n >>> (32 - bits))) >>> 0;

  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 80; i += 1) {
      w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let i = 0; i < 80; i += 1) {
      let f = 0;
      let k = 0;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }

      const temp = (rotl(a, 5) + f + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = rotl(b, 30);
      b = a;
      a = temp;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  return out;
}

function hmacSha1(keyBytes, messageBytes) {
  const blockSize = 64;
  let normalizedKey = keyBytes;
  if (normalizedKey.length > blockSize) {
    normalizedKey = sha1(normalizedKey);
  }
  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(normalizedKey);

  const oKeyPad = new Uint8Array(blockSize);
  const iKeyPad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i += 1) {
    oKeyPad[i] = paddedKey[i] ^ 0x5c;
    iKeyPad[i] = paddedKey[i] ^ 0x36;
  }

  const innerInput = new Uint8Array(blockSize + messageBytes.length);
  innerInput.set(iKeyPad);
  innerInput.set(messageBytes, blockSize);
  const innerHash = sha1(innerInput);

  const outerInput = new Uint8Array(blockSize + innerHash.length);
  outerInput.set(oKeyPad);
  outerInput.set(innerHash, blockSize);
  return sha1(outerInput);
}

function generateTotpForStep(secret, counter) {
  const keyBytes = decodeBase32(secret);
  if (keyBytes.length === 0) return "";

  const msg = new Uint8Array(8);
  const view = new DataView(msg.buffer);
  view.setUint32(0, Math.floor(counter / 0x100000000), false);
  view.setUint32(4, counter >>> 0, false);

  const hmac = hmacSha1(keyBytes, msg);
  const offset = hmac[hmac.length - 1] & 0x0f;

  const binaryCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(binaryCode % 1000000).padStart(6, "0");
}

export function verifyTotpCode(secret, userCode) {
  const normalized = String(userCode || "").trim();
  if (!/^\d{6}$/.test(normalized)) return false;

  const currentStep = Math.floor(Date.now() / 1000 / 30);
  // Allow +/- 2 steps (60s drift tolerance)
  for (const delta of [0, -1, 1, -2, 2]) {
    const expected = generateTotpForStep(secret, currentStep + delta);
    if (expected && expected === normalized) return true;
  }
  return false;
}

export function buildOtpAuthUri(email, secret) {
  const issuer = "StreamlineTechERP";
  const label = `${issuer}:${email}`;
  return `otpauth://totp/${encodeURIComponent(label)}?secret=${secret}&issuer=${encodeURIComponent(
    issuer,
  )}&algorithm=SHA1&digits=6&period=30`;
}

export function getOrCreateTotpSecret(email) {
  const key = `erp_totp_secret_${String(email || "").toLowerCase()}`;
  let secret = localStorage.getItem(key);
  if (!secret) {
    secret = generateBase32Secret(16);
    localStorage.setItem(key, secret);
  }
  return secret;
}

export function isTotpEnrolled(email) {
  return (
    localStorage.getItem(
      `erp_totp_enrolled_${String(email || "").toLowerCase()}`,
    ) === "true"
  );
}

export function markTotpEnrolled(email) {
  localStorage.setItem(
    `erp_totp_enrolled_${String(email || "").toLowerCase()}`,
    "true",
  );
}

export function resetTotpSetup(email) {
  const normalized = String(email || "").toLowerCase();
  localStorage.removeItem(`erp_totp_enrolled_${normalized}`);
  localStorage.removeItem(`erp_totp_secret_${normalized}`);
  clearTrustedDeviceFor2FA(normalized);
}

const TRUSTED_DEVICE_PREFIX = "erp_2fa_trusted_";
const DEFAULT_TRUST_DAYS = 30;

export function isDeviceTrustedFor2FA(email) {
  const normalized = String(email || "")
    .trim()
    .toLowerCase();
  if (!normalized) return false;
  try {
    const raw = localStorage.getItem(`${TRUSTED_DEVICE_PREFIX}${normalized}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.expiresAt === "number" &&
      parsed.expiresAt > Date.now()
    ) {
      return true;
    }
    localStorage.removeItem(`${TRUSTED_DEVICE_PREFIX}${normalized}`);
    return false;
  } catch {
    return false;
  }
}

export function trustDeviceFor2FA(email, days = DEFAULT_TRUST_DAYS) {
  const normalized = String(email || "")
    .trim()
    .toLowerCase();
  if (!normalized) return;
  try {
    const now = Date.now();
    localStorage.setItem(
      `${TRUSTED_DEVICE_PREFIX}${normalized}`,
      JSON.stringify({
        trustedAt: now,
        expiresAt: now + days * 24 * 60 * 60 * 1000,
      }),
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function clearTrustedDeviceFor2FA(email) {
  const normalized = String(email || "")
    .trim()
    .toLowerCase();
  if (!normalized) return;
  try {
    localStorage.removeItem(`${TRUSTED_DEVICE_PREFIX}${normalized}`);
  } catch {
    // Ignore storage errors
  }
}

export function isEmailJsConfigured() {
  return Boolean(
    import.meta.env.VITE_EMAILJS_SERVICE_ID &&
    import.meta.env.VITE_EMAILJS_TEMPLATE_ID &&
    import.meta.env.VITE_EMAILJS_PUBLIC_KEY,
  );
}

function extractApiError(data, fallback) {
  if (typeof data?.detail === "string" && data.detail.trim())
    return data.detail;
  if (Array.isArray(data?.detail) && data.detail.length > 0) {
    const msgs = data.detail
      .map((item) => item?.msg)
      .filter(Boolean)
      .join(", ");
    if (msgs) return msgs;
  }
  return data?.error || fallback;
}

// Send real 6-digit Email OTP via FastAPI + Resend (/api/2fa/send-email-otp)
// or EmailJS fallback if VITE_EMAILJS_* keys are set and the API is unreachable.
export async function requestEmailOtp({ toEmail, toName }) {
  try {
    const res = await fetch("/api/2fa/send-email-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: String(toEmail || "").trim(),
        name: toName || "User",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      return { sent: true, via: "resend" };
    }
    return {
      sent: false,
      reason: data?.reason || "failed",
      error: extractApiError(data, "Could not send Email OTP."),
    };
  } catch {
    if (isEmailJsConfigured()) {
      return await sendViaEmailJS({ toEmail, toName });
    }
    return {
      sent: false,
      reason: "server_unreachable",
      error:
        'OTP Email server is not running. Start it with "npm run dev" or configure EmailJS.',
    };
  }
}

export async function verifyEmailOtp({ email, code, fallbackCode }) {
  if (fallbackCode) {
    return { ok: code === fallbackCode };
  }
  try {
    const res = await fetch("/api/2fa/verify-email-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: String(email || "").trim(),
        code: String(code || "").trim(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    return {
      ok: Boolean(res.ok && data.ok),
      error: extractApiError(data, "Invalid Email OTP code."),
    };
  } catch {
    return { ok: false, error: "Could not reach OTP verification server." };
  }
}

async function sendViaEmailJS({ toEmail, toName }) {
  const serviceId = (import.meta.env.VITE_EMAILJS_SERVICE_ID || "").trim();
  const templateId = (import.meta.env.VITE_EMAILJS_TEMPLATE_ID || "").trim();
  const publicKey = (import.meta.env.VITE_EMAILJS_PUBLIC_KEY || "").trim();
  const arr = new Uint32Array(1);
  window.crypto.getRandomValues(arr);
  const otpCode = String(100000 + (arr[0] % 900000));

  try {
    const response = await fetch(
      "https://api.emailjs.com/api/v1.0/email/send",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: serviceId,
          template_id: templateId,
          user_id: publicKey,
          template_params: {
            to_email: toEmail,
            to_name: toName || toEmail,
            otp_code: otpCode,
            passcode: otpCode,
            app_name: "Streamline Tech Erp",
          },
        }),
      },
    );
    if (!response.ok) {
      return {
        sent: false,
        reason: "failed",
        error: "EmailJS delivery failed.",
      };
    }
    return { sent: true, via: "emailjs", fallbackCode: otpCode };
  } catch {
    return { sent: false, reason: "failed", error: "EmailJS request failed." };
  }
}
