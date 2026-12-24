import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, QrCode, Smartphone } from 'lucide-react';

const DEFAULT_UPI_ID = 'sohamyeshi-1@okicici';
const DEFAULT_PAYEE_NAME = 'Soham Yeshi';

export default function UpiQrCard({
  amount = 0,
  studentId = '',
  studentName = '',
  upiId = DEFAULT_UPI_ID,
  payeeName = DEFAULT_PAYEE_NAME,
  compact = false,
}) {
  const [qrMode, setQrMode] = useState('provided'); // 'provided' | 'dynamic'
  const [dynamicQrUrl, setDynamicQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const numericAmount = Math.max(0, Number(amount) || 0);
  const noteText = studentId
    ? `Fee ${studentId}${studentName ? ` ${studentName}` : ''}`
    : 'Academy Fee Payment';

  const upiUri =
    `upi://pay?pa=${encodeURIComponent(upiId)}` +
    `&pn=${encodeURIComponent(payeeName)}` +
    (numericAmount > 0 ? `&am=${numericAmount.toFixed(2)}` : '') +
    `&cu=INR&tn=${encodeURIComponent(noteText)}`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: 240,
      margin: 2,
      color: { dark: '#142B4A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setDynamicQrUrl(url);
      })
      .catch(() => {
        if (active) setDynamicQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [upiUri]);

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3478C8]/15 text-[#3478C8]">
            <QrCode className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#142B4A]">
              UPI QR Fee Payment
            </p>
            <p className="text-[11px] text-slate-500">
              Scan to pay with any UPI app
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setQrMode('provided')}
            className={`rounded-md px-2.5 py-1 transition-colors ${
              qrMode === 'provided'
                ? 'bg-[#142B4A] text-white'
                : 'text-slate-600 hover:text-[#142B4A]'
            }`}
          >
            Provided GPay QR
          </button>
          <button
            type="button"
            onClick={() => setQrMode('dynamic')}
            className={`rounded-md px-2.5 py-1 transition-colors ${
              qrMode === 'dynamic'
                ? 'bg-[#142B4A] text-white'
                : 'text-slate-600 hover:text-[#142B4A]'
            }`}
          >
            Amount QR{numericAmount > 0 ? ` (₹${numericAmount.toLocaleString('en-IN')})` : ''}
          </button>
        </div>
      </div>

      <div
        className={`flex ${
          compact ? 'flex-col items-center text-center gap-3' : 'flex-col sm:flex-row items-center gap-4'
        } rounded-xl border border-slate-200 bg-white p-3.5`}
      >
        <div className="shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5">
          {qrMode === 'dynamic' && dynamicQrUrl ? (
            <img
              src={dynamicQrUrl}
              alt={`UPI QR for ${payeeName}`}
              className="h-44 w-44 object-contain"
            />
          ) : (
            <img
              src="/upi-qr-soham.jpg"
              alt={`Google Pay UPI QR for ${payeeName} (${upiId})`}
              className="h-48 w-40 object-cover object-center rounded-lg"
            />
          )}
        </div>

        <div className={`flex-1 space-y-2 ${compact ? 'w-full text-center' : 'text-left'}`}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Payee Name
            </p>
            <p className="text-sm font-bold text-[#142B4A]">{payeeName}</p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              UPI ID
            </p>
            <div className={`mt-0.5 flex items-center gap-2 ${compact ? 'justify-center' : ''}`}>
              <code className="rounded-md bg-[#F3F6FB] px-2 py-1 text-xs font-semibold text-[#142B4A] border border-slate-200">
                {upiId}
              </code>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#3478C8] hover:bg-slate-50"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {numericAmount > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Fee Amount to Pay
              </p>
              <p className="text-base font-bold tabular-nums text-[#3478C8]">
                ₹{numericAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
          )}

          <div className={`pt-1 flex flex-wrap gap-2 ${compact ? 'justify-center' : ''}`}>
            <a
              href={upiUri}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#3478C8]/40 bg-[#F3F6FB] px-2.5 py-1.5 text-[11px] font-semibold text-[#142B4A] hover:bg-[#8EC5F5]/25"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#3478C8]" />
              <span>Open in UPI App</span>
            </a>
          </div>

          <p className="text-[11px] text-slate-500">
            Ask the student to scan this QR with GPay, PhonePe, Paytm, or BHIM, then enter the UTR / UPI Ref ID below and confirm.
          </p>
        </div>
      </div>
    </div>
  );
}
