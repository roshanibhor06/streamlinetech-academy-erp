import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useOwner } from '../components/OwnerContext.jsx';
import { EXTERNAL } from '../config.js';

// Finance and Examination remain separate from this role shell:
//  * Finance  -> switches to existing in-app read-only Finance view (onOpenFinance).
//  * Examination -> completely separate Examination Portal (VITE_EXAM_URL / EXAM_URL).
export default function ExternalModule({ id }) {
  const { onOpenFinance } = useOwner();
  const isFinance = id === 'finance';
  const mod = isFinance ? { name: 'Finance & Fees', url: '' } : EXTERNAL[id];
  const outside = /^https?:\/\//i.test(mod?.url || '');

  const openSeparatePortal = () => {
    if (!outside) return;
    window.open(mod.url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="card ext">
      <div className="tile t1" style={{ width: 56, height: 56 }}>
        <Icon name={isFinance ? 'wallet' : 'file'} size={26} />
      </div>
      <h1 style={{ fontSize: 22 }}>{mod?.name || 'External Portal'}</h1>
      {isFinance ? (
        <>
          <p className="sub">Open the existing Academy Finance overview for your branch.</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={() => onOpenFinance?.()}>
              Open Finance Overview
            </button>
            <Link className="btn ghost" to="/">Back to dashboard</Link>
          </div>
        </>
      ) : outside ? (
        <>
          <p className="sub">
            The Examination Portal runs as a separate application at <code>{mod.url}</code>.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={openSeparatePortal}>
              Open Separate Examination Portal ↗
            </button>
            <Link className="btn ghost" to="/reports">Back to Reports</Link>
          </div>
        </>
      ) : (
        <>
          <p className="sub">
            The separate Examination Portal URL (<code>VITE_EXAM_URL</code>) is not configured yet. Once connected, you can launch it directly from here.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link className="btn ghost" to="/reports">Back to Reports</Link>
            <Link className="btn ghost" to="/">Back to dashboard</Link>
          </div>
        </>
      )}
    </div>
  );
}
