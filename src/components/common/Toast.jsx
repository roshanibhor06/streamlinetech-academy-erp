import React from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;

  const isWarning = toast.type === 'warning';
  const isInfo = toast.type === 'info';

  return (
    <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl bg-[#142B4A] px-4 py-3 text-white shadow-xl border border-[#3478C8]/40 max-w-md">
      <div className="rounded-lg bg-[#8EC5F5]/20 p-1.5 text-[#8EC5F5]">
        {isWarning ? (
          <AlertTriangle className="h-4 w-4 text-amber-300" />
        ) : isInfo ? (
          <Info className="h-4 w-4" />
        ) : (
          <CheckCircle2 className="h-4 w-4 text-emerald-300" />
        )}
      </div>
      <div className="text-sm font-medium">{toast.message}</div>
      <button
        type="button"
        onClick={onDismiss}
        className="ml-2 rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
