import { useEffect, useRef } from 'react';

// Confirmation before a destructive action (native <dialog>).
export default function ConfirmDialog({ title = 'Delete record?', message, confirmLabel = 'Delete', onConfirm, onCancel }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onCancel} className="confirm">
      <h3>{title}</h3>
      <p className="sub" style={{ marginTop: 8 }}>{message}</p>
      <div className="actions">
        <button className="btn ghost" onClick={() => ref.current?.close()}>Cancel</button>
        <button className="btn danger" onClick={onConfirm} autoFocus>{confirmLabel}</button>
      </div>
    </dialog>
  );
}
