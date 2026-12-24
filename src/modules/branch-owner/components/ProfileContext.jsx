import { createContext, useContext, useEffect, useState } from 'react';
import { PROFILE } from '../config.js';
import { ERP_SYNC_EVENT, loadErpSyncState } from '../../../utils/erpSyncStore.js';

const KEY = 'erp:profile';
const DEFAULTS = { email: '', phone: '', photo: '', ...PROFILE };

const ProfileContext = createContext(null);
export const useProfile = () => useContext(ProfileContext);

export const initialsOf = (name) =>
  String(name || 'BO').trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function findAdminOverride(seed, stored) {
  const list = loadErpSyncState().branchOwnerProfiles || [];
  const targetEmail = String(seed?.email || stored?.email || '').trim().toLowerCase();
  const targetName = String(seed?.name || stored?.name || '').trim().toLowerCase();
  return (
    list.find((b) => targetEmail && b.email?.toLowerCase() === targetEmail) ||
    list.find((b) => targetName && b.name?.toLowerCase() === targetName) ||
    null
  );
}

// `seed` = who just logged in (name, branch, email). Admin updates in erpSyncStore stay synchronized.
function load(seed) {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(KEY));
  } catch {
    stored = null;
  }
  const start = { ...DEFAULTS, ...seed, ...(stored || {}) };
  const adminMatch = findAdminOverride(seed, stored);
  return adminMatch
    ? {
        ...start,
        name: adminMatch.name || start.name,
        email: adminMatch.email || start.email,
        phone: adminMatch.phone || start.phone,
        branch: adminMatch.branch || start.branch,
        role: adminMatch.role || start.role,
        photo: adminMatch.photo || start.photo || '',
      }
    : start;
}

export function ProfileProvider({ children, seed }) {
  const [profile, setProfile] = useState(() => load(seed));

  useEffect(() => {
    const syncFromAdmin = () => setProfile(load(seed));
    window.addEventListener(ERP_SYNC_EVENT, syncFromAdmin);
    window.addEventListener('storage', syncFromAdmin);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, syncFromAdmin);
      window.removeEventListener('storage', syncFromAdmin);
    };
  }, [seed]);

  // Returns false when the browser could not store the change.
  const saveProfile = (next) => {
    setProfile(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  };

  return <ProfileContext.Provider value={{ profile, saveProfile }}>{children}</ProfileContext.Provider>;
}

export function Avatar({ profile, className }) {
  return (
    <span className={className}>
      {profile.photo ? <img src={profile.photo} alt="" /> : initialsOf(profile.name)}
    </span>
  );
}
