import { Building2, LogOut, X } from 'lucide-react';
import { SUPER_ADMIN_NAV } from '../superAdminNav';

export default function SuperAdminSidebar({
  activeModule, onSelectModule, user, onLogout, mobileOpen, onCloseMobile,
}) {
  return (
    <>
      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-[#142B4A]/50 lg:hidden" onClick={onCloseMobile} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-72 shrink-0 flex-col bg-[#142B4A] text-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3478C8] text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wide">Streamline Tech Erp</h1>
              <p className="text-[11px] uppercase tracking-widest text-[#8EC5F5]">Academy ERP</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1 text-slate-300 hover:bg-white/10 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-3 mt-4 flex shrink-0 items-center gap-3 rounded-xl bg-white/5 px-3 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3478C8] text-xs font-bold">
            SA
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">Super Admin</p>
            <p className="text-[11px] text-[#8EC5F5]">All branches</p>
          </div>
        </div>

        <nav className="no-scrollbar mt-3 flex-1 min-h-0 space-y-1 overflow-y-auto px-3 pb-4">
          {SUPER_ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectModule(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#3478C8] font-semibold text-white'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-[#8EC5F5]'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 space-y-2 border-t border-white/10 p-4">
          <p className="truncate px-1 text-xs text-[#8EC5F5]">{user?.email}</p>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-rose-500/20 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Log out
          </button>
        </div>
      </aside>
    </>
  );
}