import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Menu, MapPin, LogOut, ShieldCheck } from 'lucide-react';
import { BRANCHES, ROLES } from '../../data/mockData';
import Modal from '../common/Modal';
import {
  getOrCreateTotpSecret,
  buildOtpAuthUri,
  resetTotpSetup,
} from '../../utils/twoFactor';

export default function Topbar({
  pageTitle,
  currentRole,
  onRoleChange,
  selectedBranch,
  onBranchChange,
  loggedInUser,
  onUpdateTwoFactor,
  onLogout,
  onOpenMobileSidebar,
}) {
  const [show2FAModal, setShow2FAModal] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [totpSecret, setTotpSecret] = useState('');

  const isBranchOwner = currentRole === 'Branch Owner';
  const isStudent = currentRole === 'Student';
  const isTrainer = currentRole === 'Trainer / Mentor';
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
          {/* Branch Filter */}
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-1.5">
            <MapPin className="h-4 w-4 text-[#3478C8]" />
            {isStudent || isTrainer ? (
              <span className="text-xs font-semibold text-[#142B4A]">Pune Main</span>
            ) : (
              <select
                id="branch-filter"
                aria-label="Filter by Branch"
                value={isBranchOwner ? 'Pune Main' : selectedBranch}
                disabled={isBranchOwner}
                onChange={(e) => onBranchChange(e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#142B4A] focus:outline-none disabled:cursor-not-allowed disabled:opacity-80"
              >
                {BRANCHES.map((branch) => (
                  <option key={branch} value={branch}>
                    {branch}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Role Switcher */}
          <div className="flex items-center gap-1.5 rounded-xl bg-[#142B4A] px-3 py-1.5 text-white">
            <select
              aria-label="Switch User Role"
              value={currentRole}
              onChange={(e) => onRoleChange(e.target.value)}
              className="bg-[#142B4A] text-xs font-semibold text-white focus:outline-none cursor-pointer"
            >
              {ROLES.map((role) => (
                <option key={role} value={role} className="bg-[#142B4A] text-white">
                  {role}
                </option>
              ))}
            </select>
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

          {/* User Chip + Sign Out */}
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
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Sign Out"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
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
