import React from 'react';

export default function Footer() {
  return (
    <footer className="no-print mt-auto bg-[#142B4A] px-6 py-3 text-xs text-slate-300">
      <div className="flex flex-col items-center justify-between gap-1 sm:flex-row">
        <p>
          © 2026 <span className="text-[#8EC5F5] font-semibold">Streamline Tech Erp</span>
        </p>
        <p>Pune Main • Mumbai • Bangalore</p>
      </div>
    </footer>
  );
}
