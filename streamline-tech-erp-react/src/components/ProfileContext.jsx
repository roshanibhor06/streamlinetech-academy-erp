import { createContext, useContext, useState } from 'react';
import { PROFILE } from '../config.js';

const KEY = 'erp:profile';
const DEFAULTS = { email: '', phone: '', photo: '', ...PROFILE };

const ProfileContext = createContext(null);
export const useProfile = () => useContext(ProfileContext);

export const initialsOf = (name) =>
  name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function load() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return DEFAULTS;
  }
}

export function ProfileProvider({ children }) {
  const [profile, setProfile] = useState(load);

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
