import { NavLink } from 'react-router-dom';
import Icon from './Icon.jsx';
import { useToast } from './Toast.jsx';
import { Avatar, useProfile } from './ProfileContext.jsx';
import { NAV, EXTERNAL } from '../config.js';

// Left dark menu. To add/remove a menu item, edit NAV in src/config.js.
// Colors and sizes: src/styles/theme.css   Styles: src/styles/layout.css
export default function Sidebar({ onEditProfile }) {
  const toast = useToast();
  const { profile } = useProfile();
  const accountUrl = EXTERNAL.account.url;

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
        {/* Opens the teammate's Account app (address: ACCOUNT_URL in src/config.js) */}
        {accountUrl
          ? <a href={accountUrl}><Icon name="gear" />Account settings</a>
          : <button onClick={() => toast('Account module link is not set yet. Add it in src/config.js (ACCOUNT_URL).')}><Icon name="gear" />Account settings</button>}
      </div>
    </aside>
  );
}
