import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Icon from './Icon.jsx';
import { Avatar, useProfile } from './ProfileContext.jsx';
import {
  ERP_SYNC_EVENT,
  getNotificationsForRole,
  markAllErpNotificationsRead,
  markErpNotificationRead,
} from '../../../utils/erpSyncStore';

// White bar at the top: menu button (phone), page name, search, bell, profile.
// Styles: src/styles/layout.css
export default function Topbar({ current, onToggleMenu, onEditProfile }) {
  const navigate = useNavigate();
  const { profile } = useProfile();
  const [params] = useSearchParams();
  const [gq, setGq] = useState(params.get('q') || '');
  const searchRef = useRef(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState(() => getNotificationsForRole('Branch Owner'));

  useEffect(() => {
    const refresh = () => setNotifications(getNotificationsForRole('Branch Owner'));
    refresh();
    window.addEventListener(ERP_SYNC_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  useEffect(() => setGq(params.get('q') || ''), [params]);

  // Ctrl+K / Cmd+K focuses the search box.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Enter filters the current module's table; from the dashboard it opens Students.
  const onSearchKey = (e) => {
    if (e.key !== 'Enter') return;
    const target = current.path === '/' || current.path === '/reports' ? '/students' : current.path;
    navigate(`${target}?q=${encodeURIComponent(gq.trim())}`);
  };

  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" aria-label="Menu" onClick={onToggleMenu}>
        <Icon name="menu" size={22} />
      </button>
      <div className="crumbs"><span>Workspace</span><i>/</i><b>{current.name}</b></div>
      <label className="gsearch">
        <span><Icon name="search" size={18} /></span>
        <input
          ref={searchRef}
          type="search"
          placeholder="Search anything..."
          value={gq}
          onChange={(e) => setGq(e.target.value)}
          onKeyDown={onSearchKey}
        />
        <kbd>Ctrl K</kbd>
      </label>
      <div className="relative">
        <button
          className="icon-btn bell"
          aria-label="Notifications"
          aria-expanded={notifOpen}
          onClick={() => setNotifOpen((open) => !open)}
        >
          <Icon name="bell" size={22} />
          {notifications.some((notification) => !notification.read) && <i className="dot" />}
        </button>
        {notifOpen && (
          <div className="absolute right-0 top-11 z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <b className="text-sm text-[#142B4A]">Notifications</b>
              <button
                type="button"
                className="text-xs font-semibold text-[#3478C8]"
                onClick={() => markAllErpNotificationsRead('Branch Owner')}
              >
                Mark all read
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {notifications.length ? notifications.slice(0, 12).map((notification) => (
                <button
                  type="button"
                  key={notification.id}
                  className={`block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${
                    notification.read ? 'opacity-70' : 'bg-[#F3F8FD]'
                  }`}
                  onClick={() => {
                    markErpNotificationRead(notification.id);
                    setNotifOpen(false);
                    const type = String(notification.type || '').toLowerCase();
                    if (type === 'syllabus' || type === 'course') {
                      navigate('/courses');
                    } else if (type === 'transfer') {
                      navigate('/students?tab=Transfer%20Requests');
                    } else if (
                      type === 'low-attendance' ||
                      type === 'attendance' ||
                      type === 'internship' ||
                      type === 'project'
                    ) {
                      navigate('/academic');
                    } else if (type === 'query' || type === 'announcement') {
                      navigate('/communication');
                    } else if (type === 'industry' || type === 'offer') {
                      navigate('/reports');
                    }
                  }}
                >
                  <b className="block text-xs text-[#142B4A]">{notification.title}</b>
                  <span className="mt-1 block text-xs leading-5 text-slate-600">{notification.message}</span>
                  <small className="mt-1 block text-[10px] text-slate-400">{notification.time}</small>
                </button>
              )) : (
                <p className="px-4 py-6 text-center text-xs text-slate-500">No notifications yet.</p>
              )}
            </div>
          </div>
        )}
      </div>
      <button className="user" title="Edit profile" onClick={onEditProfile}>
        <Avatar profile={profile} className="av" />
        <div><b>{profile.name}</b><small>{profile.role}</small></div>
      </button>
    </header>
  );
}
