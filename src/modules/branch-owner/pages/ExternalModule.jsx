import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useOwner } from '../components/OwnerContext.jsx';
import { EXTERNAL } from '../config.js';

// Finance and Examination are built by other team members.
//  * Finance  -> lives in the same app: we simply switch to their screens (onOpenFinance).
//  * Examination -> separate module: address is set in config.js (EXAM_URL).
//    Not set yet -> a simple "coming soon" page is shown (the sidebar stays visible).
export default function ExternalModule({ id }) {
  const { onOpenFinance } = useOwner();
  const isFinance = id === 'finance';
  const mod = isFinance ? { name: 'Finance & Fees', url: '' } : EXTERNAL[id];
  const outside = /^https?:\/\//i.test(mod.url);

  useEffect(() => {
    if (isFinance && onOpenFinance) onOpenFinance();
    else if (outside) window.location.replace(mod.url); // replace = the Back button won't bounce you forward again
  }, [isFinance, onOpenFinance, outside, mod.url]);

  return (
    <div className="card ext">
      <div className="tile t1" style={{ width: 56, height: 56 }}><Icon name={isFinance ? 'wallet' : 'file'} size={26} /></div>
      <h1 style={{ fontSize: 22 }}>{mod.name}</h1>
      {isFinance || outside ? (
        <p className="sub">Opening the {mod.name} module…</p>
      ) : (
        <>
          <p className="sub">The {mod.name} module is being built by a teammate and will open here once it is connected.</p>
          <Link className="btn ghost" to="/">Back to dashboard</Link>
        </>
      )}
    </div>
  );
}
