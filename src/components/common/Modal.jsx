import React from 'react';
import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, subtitle, children, maxWidth = 'max-w-2xl' }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/50 p-4 backdrop-blur-[2px]">
      <div
        className={`w-full ${maxWidth} rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4 bg-white">
          <div>
            <h3 className="text-lg font-bold text-[#142B4A]">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="no-print rounded-lg p-1.5 text-slate-400 hover:bg-[#8EC5F5]/25 hover:text-[#142B4A] transition-colors"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
