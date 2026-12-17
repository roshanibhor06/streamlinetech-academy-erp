import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import ProfileDialog from './ProfileDialog.jsx';
import { NAV } from '../config.js';

// The frame around every page: Sidebar + Topbar. The current page shows in <Outlet />.
export default function Layout() {
  const { pathname } = useLocation();
  const [navOpen, setNavOpen] = useState(false);         // sidebar open on phones
  const [editingProfile, setEditingProfile] = useState(false);
  const current = NAV.find((n) => n.path === pathname) || NAV[0];

  useEffect(() => setNavOpen(false), [pathname]);

  return (
    <div className={`app ${navOpen ? 'nav-open' : ''}`}>
      <Sidebar onEditProfile={() => setEditingProfile(true)} />
      <div className="scrim" onClick={() => setNavOpen(false)} />

      <div className="right">
        <Topbar
          current={current}
          onToggleMenu={() => setNavOpen((o) => !o)}
          onEditProfile={() => setEditingProfile(true)}
        />
        <main className="content"><Outlet /></main>
      </div>

      {editingProfile && <ProfileDialog onClose={() => setEditingProfile(false)} />}
    </div>
  );
}
