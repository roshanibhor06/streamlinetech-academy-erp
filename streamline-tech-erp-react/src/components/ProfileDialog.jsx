import { useEffect, useRef, useState } from 'react';
import { Avatar, useProfile } from './ProfileContext.jsx';
import { useToast } from './Toast.jsx';
import { COLORS } from '../styles/colors.js';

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

  return (
    <dialog ref={ref} onClose={onClose}>
      <form onSubmit={submit}>
        <h3>Edit profile</h3>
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
    </dialog>
  );
}
