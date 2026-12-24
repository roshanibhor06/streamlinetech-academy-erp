import { useEffect, useRef, useState } from 'react';
import { Avatar, useProfile } from './ProfileContext.jsx';
import { useToast } from './Toast.jsx';
import { COLORS } from '../styles/colors.js';
import {
  loadErpSyncState,
  submitSyncedStudentQuery,
} from '../../../utils/erpSyncStore.js';

const FIELDS = [
  { key: 'name',   label: 'Full name', required: true },
  { key: 'role',   label: 'Role',      required: true },
  { key: 'branch', label: 'Branch',    required: true },
  { key: 'email',  label: 'Email',     type: 'email' },
  { key: 'phone',  label: 'Phone',     type: 'tel' }
];

// Crops the picture to a small square so it fits in browser storage.
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 160;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(0, 0, 160, 160);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 160, 160);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('bad image'));
    };
    img.src = url;
  });
}

export default function ProfileDialog({ onClose }) {
  const ref = useRef(null);
  const { profile, saveProfile } = useProfile();
  const toast = useToast();
  const [values, setValues] = useState(profile);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('profile'); // 'profile' | 'query'
  const [querySubject, setQuerySubject] = useState('');
  const [queryMessage, setQueryMessage] = useState('');
  const [myQueries, setMyQueries] = useState(() =>
    (loadErpSyncState().studentQueries || []).filter(
      (q) => q.requesterRole === 'Branch Owner',
    ),
  );

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const close = () => ref.current?.close();

  const pickPhoto = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const photo = await shrink(file);
      setValues((v) => ({ ...v, photo }));
      setError('');
    } catch {
      setError('That file is not a readable image.');
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const out = { ...values };
    FIELDS.forEach((f) => { out[f.key] = String(out[f.key]).trim(); });
    if (FIELDS.some((f) => f.required && !out[f.key])) {
      setError('Name, role and branch cannot be blank.');
      return;
    }
    const stored = saveProfile(out);
    toast(stored ? 'Profile saved' : 'Profile changed, but the browser could not store it');
    close();
  };

  const submitChangeQuery = (e) => {
    e.preventDefault();
    if (!querySubject.trim() || !queryMessage.trim()) {
      setError('Enter a subject and details of what you want Admin to update.');
      return;
    }
    submitSyncedStudentQuery({
      requesterRole: 'Branch Owner',
      requesterEmail: profile.email || '',
      studentId: profile.email || 'BO-01',
      studentName: profile.name || 'Branch Owner',
      branch: String(profile.branch || 'Pune').replace(/\s+Main$/i, ''),
      category: 'Profile Update',
      subject: querySubject.trim(),
      message: queryMessage.trim(),
    });
    setMyQueries(
      (loadErpSyncState().studentQueries || []).filter(
        (q) => q.requesterRole === 'Branch Owner',
      ),
    );
    setQuerySubject('');
    setQueryMessage('');
    setError('');
    toast('Profile change query sent to Super Admin');
  };

  return (
    <dialog ref={ref} onClose={onClose}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>
          {mode === 'profile' ? 'Branch Owner Profile' : 'Request Profile Change (Admin)'}
        </h3>
        <button
          type="button"
          className="link"
          onClick={() => {
            setError('');
            setMode((m) => (m === 'profile' ? 'query' : 'profile'));
          }}
        >
          {mode === 'profile' ? 'Request change from Admin' : 'Back to profile'}
        </button>
      </div>

      {mode === 'profile' ? (
        <form onSubmit={submit}>
          <div className="photo-row">
            <Avatar profile={values} className="av av-lg" />
            <label className="btn ghost">
              Upload photo
              <input type="file" accept="image/*" className="sr-only" onChange={pickPhoto} />
            </label>
            {values.photo && (
              <button type="button" className="link" onClick={() => setValues({ ...values, photo: '' })}>Remove</button>
            )}
          </div>
          {FIELDS.map((f) => (
            <div key={f.key}>
              <label className="f" htmlFor={`p-${f.key}`}>{f.label}</label>
              <input
                id={`p-${f.key}`}
                type={f.type || 'text'}
                required={f.required}
                value={values[f.key]}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              />
            </div>
          ))}
          {error && <p className="err" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="btn ghost" onClick={close}>Cancel</button>
            <button className="btn">Save</button>
          </div>
        </form>
      ) : (
        <form onSubmit={submitChangeQuery}>
          <p style={{ fontSize: 13, color: '#64748B', marginTop: 0 }}>
            Send a query to Super Admin to update your name, email, phone, or assigned branch.
          </p>
          <div>
            <label className="f" htmlFor="bo-q-subj">Subject</label>
            <input
              id="bo-q-subj"
              type="text"
              placeholder="e.g., Update contact phone or branch assignment"
              value={querySubject}
              onChange={(e) => setQuerySubject(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="f" htmlFor="bo-q-msg">Details for Admin</label>
            <textarea
              id="bo-q-msg"
              rows={3}
              placeholder="Mention the field and new value to update..."
              value={queryMessage}
              onChange={(e) => setQueryMessage(e.target.value)}
              required
              style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #E2E8F0' }}
            />
          </div>
          {myQueries.length > 0 && (
            <div style={{ marginTop: 10, maxHeight: 120, overflowY: 'auto', fontSize: 12 }}>
              <strong style={{ display: 'block', marginBottom: 4 }}>Sent queries:</strong>
              {myQueries.map((q) => (
                <div key={q.id} style={{ padding: '6px 8px', background: '#F3F6FB', borderRadius: 6, marginBottom: 4 }}>
                  <div><b>{q.subject}</b> · {q.status}</div>
                  {q.response && <div style={{ color: '#3478C8' }}>Admin: {q.response}</div>}
                </div>
              ))}
            </div>
          )}
          {error && <p className="err" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="btn ghost" onClick={close}>Close</button>
            <button className="btn">Send query</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
