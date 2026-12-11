import { NavLink } from 'react-router-dom';
import Icon from './Icon.jsx';
import { useToast } from './Toast.jsx';
import { Avatar, useProfile } from './ProfileContext.jsx';
import { useOwner } from './OwnerContext.jsx';
import { NAV } from '../config.js';

// Left dark menu. To add/remove a menu item, edit NAV in src/config.js.
// Colors and sizes: styles/theme.css   Styles: styles/layout.css (inside this branch-owner folder)
export default function Sidebar({ onEditProfile }) {
  const toast = useToast();
  const { profile } = useProfile();
  const { onOpenAccounts, onLogout } = useOwner();

  return (
    <aside className="sidebar">
      <div className="logo">
        <div className="logo-mark">S</div>
        <div><b>Streamline Tech</b><small>ACADEMY ERP</small></div>
      </div>

      <button className="profile-card" title="Edit profile" onClick={onEditProfile}>
        <Avatar profile={profile} className="pc-av" />
        <span><b>{profile.role}</b><small>{profile.branch}</small></span>
      </button>

      <nav>
        {NAV.map((n) => (
          <NavLink key={n.id} to={n.path} end={n.path === '/'} className={({ isActive }) => (isActive ? 'on' : '')}>
            <Icon name={n.icon} />{n.name}
          </NavLink>
        ))}
      </nav>

      <div className="side-foot">
        {/* Opens your teammate's Accounts screens (wired in BranchOwnerApp.jsx) */}
        <button onClick={() => (onOpenAccounts ? onOpenAccounts() : toast('Accounts module is not connected.'))}>
          <Icon name="gear" />Accounts
        </button>
        {onLogout && <button onClick={onLogout}><Icon name="out" />Log out</button>}
      </div>
    </aside>
  );
}
