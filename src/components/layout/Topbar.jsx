import React, { useState, useEffect, useMemo, useRef } from 'react';
import QRCode from 'qrcode';
import { Bell, Calendar, CheckCheck, Menu, Search, ShieldCheck } from 'lucide-react';
import Modal from '../common/Modal';
import {
  getOrCreateTotpSecret,
  buildOtpAuthUri,
  resetTotpSetup,
} from '../../utils/twoFactor';
import {
  ERP_SYNC_EVENT,
  getNotificationsForRole,
  markAllErpNotificationsRead,
  markErpNotificationRead,
} from '../../utils/erpSyncStore';
import {
  buildGlobalSearchResults,
  buildUnifiedCalendarEvents,
} from '../../utils/erpAggregators';

export default function Topbar({
  pageTitle,
  currentRole,
  loggedInUser,
  onUpdateTwoFactor,
  onOpenMobileSidebar,
  rightSlot = null,
  onNotificationClick = null,
  onNavigateTarget = null,
}) {
  const isAccountant = currentRole === 'Accountant';
  const [show2FAModal, setShow2FAModal] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifCategory, setNotifCategory] = useState('All');
  const [showAllNotifHistory, setShowAllNotifHistory] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const [notifications, setNotifications] = useState(() =>
    getNotificationsForRole(currentRole),
  );
  const bellRef = useRef(null);
  const searchRef = useRef(null);
  const calRef = useRef(null);

  useEffect(() => {
    const refresh = () => setNotifications(getNotificationsForRole(currentRole));
    refresh();
    window.addEventListener(ERP_SYNC_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [currentRole]);

  useEffect(() => {
    if (!notifOpen && !searchOpen && !calOpen) return undefined;
    const onDocClick = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
      if (calRef.current && !calRef.current.contains(e.target)) {
        setCalOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [notifOpen, searchOpen, calOpen]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredNotifications = useMemo(() => {
    if (isAccountant) return notifications;
    return notifications.filter((n) => {
      if (notifCategory === 'All') return true;
      if (notifCategory === 'Unread') return !n.read;
      return String(n.category || 'Approvals').toLowerCase() === notifCategory.toLowerCase();
    });
  }, [isAccountant, notifications, notifCategory]);

  const searchResults = useMemo(() => {
    if (isAccountant || !searchQuery.trim()) return [];
    return buildGlobalSearchResults({
      query: searchQuery,
      role: currentRole,
      branch: loggedInUser?.branch || 'All Branches',
    });
  }, [isAccountant, searchQuery, currentRole, loggedInUser?.branch]);

  const calendarEvents = useMemo(() => {
    if (isAccountant || !calOpen) return [];
    return buildUnifiedCalendarEvents({
      role: currentRole,
      studentName: loggedInUser?.name || '',
    });
  }, [isAccountant, calOpen, currentRole, loggedInUser?.name]);

  const twoFactorEnabled = loggedInUser?.twoFactorEnabled !== false;
  const twoFactorMethod = loggedInUser?.twoFactorMethod || 'Authenticator App';

  useEffect(() => {
    if (!show2FAModal || !loggedInUser?.email || twoFactorMethod !== 'Authenticator App') {
      return;
    }
    const secret = getOrCreateTotpSecret(loggedInUser.email);
    setTotpSecret(secret);
    QRCode.toDataURL(buildOtpAuthUri(loggedInUser.email, secret), {
      width: 150,
      margin: 1,
      color: { dark: '#142B4A', light: '#FFFFFF' },
    }).then(setQrUrl);
  }, [show2FAModal, loggedInUser?.email, twoFactorMethod]);

  const handleToggle2FA = () => {
    onUpdateTwoFactor({
      twoFactorEnabled: !twoFactorEnabled,
      twoFactorMethod,
    });
  };

  return (
    <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="rounded-lg border border-slate-200 p-2 text-[#142B4A] hover:bg-[#8EC5F5]/20 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h2 className="text-lg font-bold text-[#142B4A] sm:text-xl">
            {pageTitle}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {rightSlot}

          {/* Role-Scoped Global Search & Unified Calendar (Hidden from Accountant) */}
          {!isAccountant && onNavigateTarget && (
            <>
              <div className="relative hidden md:block" ref={searchRef}>
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder="Quick search..."
                  aria-label="Global search"
                  className="w-44 lg:w-56 rounded-xl border border-slate-200 bg-[#F3F6FB] pl-8 pr-2.5 py-1.5 text-xs text-[#142B4A] outline-none focus:border-[#3478C8] focus:bg-white"
                />
                {searchOpen && searchQuery.trim() && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
                    <div className="border-b border-slate-100 px-3 py-2 text-[11px] font-bold text-slate-500">
                      Matching Records ({searchResults.length})
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {searchResults.length === 0 ? (
                        <p className="px-4 py-4 text-xs text-slate-500">No matching items for your role.</p>
                      ) : (
                        searchResults.map((res) => (
                          <button
                            key={res.id}
                            type="button"
                            onClick={() => {
                              onNavigateTarget(res.target);
                              setSearchOpen(false);
                              setSearchQuery('');
                            }}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-[#F3F6FB] cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#142B4A] truncate">{res.title}</span>
                              <span className="rounded-full bg-[#F3F6FB] px-2 py-0.5 text-[10px] font-semibold text-[#3478C8]">
                                {res.category}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-500 truncate">{res.subtitle}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative" ref={calRef}>
                <button
                  type="button"
                  onClick={() => setCalOpen((prev) => !prev)}
                  aria-label="Upcoming schedule & deadlines"
                  title="Upcoming Schedule & Deadlines"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-[#F3F6FB] p-2 text-[#142B4A] hover:bg-[#8EC5F5]/25 transition-colors cursor-pointer"
                >
                  <Calendar className="h-4 w-4" />
                </button>
                {calOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
                    <div className="border-b border-slate-100 px-4 py-3">
                      <p className="text-xs font-bold text-[#142B4A]">Upcoming Deadlines &amp; Schedule</p>
                      <p className="text-[11px] text-slate-500">Assignments, interviews &amp; available exam dates</p>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {calendarEvents.length === 0 ? (
                        <p className="px-4 py-5 text-center text-xs text-slate-500">No upcoming events scheduled.</p>
                      ) : (
                        calendarEvents.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => {
                              onNavigateTarget(ev.target);
                              setCalOpen(false);
                            }}
                            className="w-full px-4 py-2.5 text-left hover:bg-[#F3F6FB] cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#142B4A]">{ev.title}</span>
                              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-[#3478C8]">
                                {ev.date}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {ev.type} • {ev.detail}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Common Role-Based Notification Bell */}
          <div className="relative" ref={bellRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Notifications"
              className="relative inline-flex items-center justify-center rounded-xl border border-slate-200 bg-[#F3F6FB] p-2 text-[#142B4A] hover:bg-[#8EC5F5]/25 transition-colors"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <div>
                    <p className="text-xs font-bold text-[#142B4A]">
                      Updates
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                    </p>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => markAllErpNotificationsRead(currentRole)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#3478C8] hover:underline"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>

                {!isAccountant && (
                  <div className="flex flex-wrap gap-1 border-b border-slate-100 bg-[#F3F6FB]/70 px-3 py-2">
                    {['All', 'Unread', 'Academics', 'Career', 'Messages'].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setNotifCategory(cat)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                          notifCategory === cat
                            ? 'bg-[#142B4A] text-white'
                            : 'bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {filteredNotifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-slate-500">
                      You are all caught up — no new updates.
                    </p>
                  ) : (
                    filteredNotifications
                      .slice(0, !isAccountant && showAllNotifHistory ? 50 : 12)
                      .map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markErpNotificationRead(n.id);
                          if (!isAccountant && onNotificationClick) {
                            onNotificationClick(n);
                            setNotifOpen(false);
                          }
                        }}
                        className={`w-full px-4 py-3 text-left transition-colors hover:bg-[#F3F6FB] ${
                          n.read ? 'bg-white' : 'bg-[#8EC5F5]/12'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-[#142B4A]">
                            {n.title}
                          </p>
                          {!n.read && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#3478C8]" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {n.message}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400">
                          <span>{n.time}</span>
                          {!isAccountant && n.category && <span>• {n.category}</span>}
                          {n.branch && <span>• {n.branch}</span>}
                        </div>
                      </button>
                    ))
                  )}
                </div>
                {!isAccountant && filteredNotifications.length > 12 && (
                  <div className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => setShowAllNotifHistory((v) => !v)}
                      className="text-[11px] font-semibold text-[#3478C8] hover:underline cursor-pointer"
                    >
                      {showAllNotifHistory
                        ? 'Show recent updates only'
                        : `View full history (${filteredNotifications.length})`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2FA Security Settings Trigger */}
          <button
            type="button"
            onClick={() => setShow2FAModal(true)}
            title="Two-Factor Authentication Settings"
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              twoFactorEnabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : 'border-slate-200 bg-[#F3F6FB] text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{twoFactorEnabled ? '2FA On' : '2FA Off'}</span>
          </button>

          {/* User Chip */}
          <div className="flex items-center gap-2 pl-1">
            {loggedInUser?.picture ? (
              <img
                src={loggedInUser.picture}
                alt={loggedInUser.name}
                className="h-7 w-7 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#8EC5F5]/40 text-xs font-bold text-[#142B4A]">
                {(loggedInUser?.name || currentRole).charAt(0)}
              </div>
            )}
            <span className="hidden md:inline text-xs font-semibold text-[#142B4A]">
              {loggedInUser?.name || currentRole}
            </span>
          </div>
        </div>
      </div>

      {/* 2FA Security Settings Modal */}
      <Modal
        isOpen={show2FAModal}
        onClose={() => setShow2FAModal(false)}
        title="Two-Factor Authentication (2FA)"
        subtitle={loggedInUser?.email || ''}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F3F6FB] p-4">
            <div>
              <p className="text-sm font-bold text-[#142B4A]">
                Require 2FA on Sign-In
              </p>
              <p className="text-xs text-slate-500">
                Adds a 6-digit OTP verification step after password or Google login
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggle2FA}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                twoFactorEnabled ? 'bg-[#3478C8]' : 'bg-slate-300'
              }`}
              aria-label="Toggle 2FA"
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  twoFactorEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {twoFactorEnabled && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1.5">
                  Preferred Verification Method
                </label>
                <select
                  value={twoFactorMethod}
                  onChange={(e) =>
                    onUpdateTwoFactor({
                      twoFactorEnabled,
                      twoFactorMethod: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-[#142B4A]"
                >
                  <option value="Authenticator App">
                    Authenticator App (Google / Microsoft)
                  </option>
                  <option value="Email OTP">6-Digit Email OTP</option>
                </select>
              </div>

              {twoFactorMethod === 'Authenticator App' && qrUrl && (
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-[#F3F6FB] p-3 text-xs">
                  <img
                    src={qrUrl}
                    alt="Authenticator App QR"
                    className="h-24 w-24 rounded-lg border border-slate-200 bg-white p-1 shrink-0"
                  />
                  <div className="space-y-1.5">
                    <p className="font-semibold text-[#142B4A]">
                      Authenticator QR Code
                    </p>
                    <p className="text-slate-600">
                      Key: <code className="font-mono font-bold">{totpSecret}</code>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (loggedInUser?.email) {
                          resetTotpSetup(loggedInUser.email);
                          const nextSecret = getOrCreateTotpSecret(loggedInUser.email);
                          setTotpSecret(nextSecret);
                          QRCode.toDataURL(
                            buildOtpAuthUri(loggedInUser.email, nextSecret),
                            {
                              width: 150,
                              margin: 1,
                              color: { dark: '#142B4A', light: '#FFFFFF' },
                            }
                          ).then(setQrUrl);
                        }
                      }}
                      className="font-semibold text-[#3478C8] hover:underline"
                    >
                      Rotate Secret Key
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => setShow2FAModal(false)}
              className="rounded-xl bg-[#142B4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3478C8]"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>
    </header>
  );
}
