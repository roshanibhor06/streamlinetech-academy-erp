import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Icon from './Icon.jsx';
import { Avatar, useProfile } from './ProfileContext.jsx';

// White bar at the top: menu button (phone), page name, search, bell, profile.
// Styles: src/styles/layout.css
export default function Topbar({ current, onToggleMenu, onEditProfile }) {
  const navigate = useNavigate();
  const { profile } = useProfile();
  const [params] = useSearchParams();
  const [gq, setGq] = useState(params.get('q') || '');
  const searchRef = useRef(null);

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
      <button className="icon-btn bell" aria-label="Notifications" onClick={() => navigate('/communication?tab=Announcements')}>
        <Icon name="bell" size={22} /><i className="dot" />
      </button>
      <button className="user" title="Edit profile" onClick={onEditProfile}>
        <Avatar profile={profile} className="av" />
        <div><b>{profile.name}</b><small>{profile.role}</small></div>
      </button>
    </header>
  );
}
