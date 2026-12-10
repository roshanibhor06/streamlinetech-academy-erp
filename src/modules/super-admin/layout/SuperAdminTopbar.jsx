import { Bell, Menu } from 'lucide-react';

export default function SuperAdminTopbar({ pageTitle, user, onOpenMobileSidebar }) {
  const initials = (user?.name || 'SA')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="rounded-lg p-2 text-[#142B4A] hover:bg-[#F3F6FB] lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>
        <p className="text-sm text-slate-400">
          Workspace <span className="mx-1">/</span>
          <span className="font-semibold text-[#142B4A]">{pageTitle}</span>
        </p>
      </div>

      <div className="flex items-center gap-4">
        <button type="button" className="relative rounded-lg p-2 text-[#142B4A] hover:bg-[#F3F6FB]" aria-label="Notifications">
          <Bell className="h-5 w-5" />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500" />
        </button>
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#8EC5F5]/40 text-xs font-bold text-[#3478C8]">
            {initials}
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold leading-tight text-[#142B4A]">{user?.name || 'Super Admin'}</p>
            <p className="text-[11px] text-slate-400">Super Admin</p>
          </div>
        </div>
      </div>
    </header>
  );
}