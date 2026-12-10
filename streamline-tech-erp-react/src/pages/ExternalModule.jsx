import { useEffect } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { EXTERNAL } from '../config.js';

// Finance and Examination are built by other team members (separate apps).
// Address set in config.js:  'http://...' or 'https://...' -> the browser goes there,  '/some/route' -> a page inside this app.
// Not set yet -> shows a simple "coming soon" page (the sidebar stays visible).
export default function ExternalModule({ id }) {
  const mod = EXTERNAL[id];
  const { pathname } = useLocation();
  const inApp = mod.url.startsWith('/') && mod.url !== pathname;
  const outside = /^https?:\/\//i.test(mod.url);

  useEffect(() => {
    if (outside) window.location.replace(mod.url); // replace = the Back button won't bounce you forward again
  }, [outside, mod.url]);

  if (inApp) return <Navigate to={mod.url} replace />;

  return (
    <div className="card ext">
      <div className="tile t1" style={{ width: 56, height: 56 }}><Icon name={id === 'finance' ? 'wallet' : 'file'} size={26} /></div>
      <h1 style={{ fontSize: 22 }}>{mod.name}</h1>
      {outside ? (
        <>
          <p className="sub">Opening the {mod.name} module…</p>
          <a className="btn" href={mod.url}>Open now</a>
        </>
      ) : (
        <>
          <p className="sub">The {mod.name} module is being built by a teammate and will open here once it is connected.</p>
          <Link className="btn ghost" to="/">Back to dashboard</Link>
        </>
      )}
    </div>
  );
}
