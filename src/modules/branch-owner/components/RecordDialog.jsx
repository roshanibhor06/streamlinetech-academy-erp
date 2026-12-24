import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import DatePicker, { TimeInput } from './DatePicker.jsx';
import { useProfile } from './ProfileContext.jsx';
import { api } from '../services/api.js';
import { fmt, todayISO } from '../utils/dates.js';
import { pillClass } from '../config.js';

const BRANCH_CODES = {
  pune: 'PUN',
  nashik: 'NSK',
  bangalore: 'BLR',
  mumbai: 'MUM',
  'mumbai central': 'MUM',
  nagpur: 'NGP',
  kolhapur: 'KOL',
};

function matchesRecordBranch(row, prefix, codeKey, branchName, branchCode) {
  if (!row) return false;
  const codeMatch = String(row[codeKey] || '').match(new RegExp(`^${prefix}-([A-Z0-9]+)-`, 'i'));
  if (codeMatch) return codeMatch[1].toUpperCase() === branchCode;
  const assigned = row.branch || row.branchName || row.branchCode;
  return assigned
    ? [assigned]
        .flat()
        .some(
          (v) =>
            String(v).toUpperCase() === branchCode ||
            String(v).toUpperCase() === branchName.toUpperCase(),
        )
    : false;
}

// mode: 'view' | 'add' | 'edit'. One form component for every table, driven by table.fields.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 'today' | 'YYYY-MM-DD' | { field: 'startDate' }  ->  ISO string or undefined
const bound = (spec, vals) => (spec === 'today' ? todayISO() : spec && spec.field ? vals[spec.field] || undefined : spec);

export default function RecordDialog({ mode, table, record, onSave, onClose }) {
  const ref = useRef(null);
  const { profile } = useProfile();
  const fields = useMemo(() => table.fields.filter((f) => f.form !== false), [table]);
  const [values, setValues] = useState(() => {
    const v = {};
    fields.forEach((f) => { v[f.key] = record ? record[f.key] ?? '' : f.default ?? ''; });
    if (record) table.fields.forEach((f) => { if (f.form === false && record[f.key] !== undefined) v[f.key] = record[f.key]; });
    return v;
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null); // saved record (add mode with auto ID)

  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  const close = () => ref.current?.close();

  // dropdown options: fixed list, or live records from one or more other tables (branch-scoped)
  const options = useMemo(() => {
    const branchName = String(profile?.branch || 'Pune').replace(/\s+Main$/i, '').trim() || 'Pune';
    const branchCode = BRANCH_CODES[branchName.toLowerCase()] || branchName.slice(0, 3).toUpperCase();
    const o = {};
    fields.forEach((f) => {
      if (f.options) { o[f.key] = f.options.map((x) => ({ value: x, label: x })); return; }
      if (!f.ref) return;
      const list = [].concat(f.ref).flatMap((rf) => api.peek(rf.module, rf.feature)
        .filter((r) => {
          if (rf.module === 'students') {
            return matchesRecordBranch(r, 'ST', 'studentCode', branchName, branchCode);
          }
          if (rf.module === 'trainers') {
            return matchesRecordBranch(r, 'TR', 'trainerCode', branchName, branchCode);
          }
          if (rf.module === 'courses' && rf.feature === 'Batch Management') {
            return matchesRecordBranch(r, 'BAT', 'batchCode', branchName, branchCode);
          }
          return true;
        })
        .filter((r) => !rf.where || rf.where(r))
        .map((r) => ({ value: r[rf.value], label: rf.label ? `${r[rf.value]} · ${r[rf.label]}` : r[rf.value], row: r, fill: rf.fill })));
      const seen = new Set();
      o[f.key] = [...(f.extra || []).map((x) => ({ value: x, label: x })), ...list].filter((x) => x.value && !seen.has(x.value) && seen.add(x.value));
    });
    return o;
  }, [fields, profile?.branch]);

  // extra values copied from a chosen record (e.g. student name) are saved with the record
  const fillKeys = useMemo(() => fields.flatMap((f) => [].concat(f.ref || []).flatMap((rf) => Object.keys(rf.fill || {}))), [fields]);

  const set = (f, val) => {
    setValues((prev) => {
      const next = { ...prev, [f.key]: val };
      const opt = options[f.key]?.find((x) => x.value === val);
      if (opt?.fill) Object.entries(opt.fill).forEach(([k, src]) => { next[k] = opt.row?.[src] ?? ''; });
      return next;
    });
    setErrors((e) => ({ ...e, [f.key]: undefined }));
  };

  const validate = () => {
    const e = {};
    fields.forEach((f) => {
      if (f.type === 'id') return;
      const v = String(values[f.key] ?? '').trim();
      if (!v) { if (f.req) e[f.key] = `${f.label} is required`; return; }
      if (f.type === 'email' && !EMAIL.test(v)) e[f.key] = 'Enter a valid email address';
      if (f.type === 'tel' && !/^\d{10}$/.test(v)) e[f.key] = 'Enter a 10-digit phone number';
      if (f.type === 'number') {
        const n = Number(v);
        if (Number.isNaN(n)) e[f.key] = 'Enter a number';
        else if (f.min !== undefined && n < f.min) e[f.key] = `Must be at least ${f.min}`;
        else if (f.max !== undefined && n > f.max) e[f.key] = `Must be at most ${f.max}`;
      }
      if (f.type === 'date') {
        const lo = bound(f.dmin, values), hi = bound(f.dmax, values);
        if (lo && v < lo) e[f.key] = f.dminMsg || `Date cannot be before ${fmt(lo)}`;
        else if (hi && v > hi) e[f.key] = f.dmaxMsg || `Date cannot be after ${fmt(hi)}`;
      }
      if (f.type === 'time' && f.after && values[f.after] && v <= values[f.after]) e[f.key] = 'End time must be after start time';
    });
    return { ...e, ...(table.validate ? table.validate(values, api.peek, record?.id) : {}) };
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    setFormError('');
    if (Object.values(e).some(Boolean)) {
      setFormError('Please fix the highlighted fields.');
      ref.current?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    const out = record ? { id: record.id } : {};
    fields.forEach((f) => { if (f.type !== 'id') out[f.key] = typeof values[f.key] === 'string' ? values[f.key].trim() : values[f.key]; });
    fillKeys.forEach((k) => { out[k] = values[k] ?? ''; });
    setSaving(true);
    try {
      const saved = await onSave(out);
      if (!record && table.id) setDone(saved); else close();
    } catch (err) {
      setFormError(err.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const idField = table.fields.find((f) => f.type === 'id');
  const shown = (f, r) => {
    const v = r[f.key];
    if (v === undefined || v === null || v === '') return '—';
    if (f.type === 'date') return fmt(v);
    if (f.key === (table.statusKey || 'status')) return <span className={`pill ${pillClass(v)}`}>{v}</span>;
    if (f.type === 'number' && f.money) return '₹' + Number(v).toLocaleString('en-IN');
    if (f.type === 'file') return v;
    return String(v);
  };

  let lastGroup = null;
  const groupHead = (f) => {
    if (!f.group || f.group === lastGroup) return null;
    lastGroup = f.group;
    return <h4 className="fgroup" key={`g-${f.group}`}>{f.group}</h4>;
  };

  return (
    <dialog ref={ref} onClose={onClose} className="rec">
      {done ? (
        <div className="done">
          <div className="done-ic">✓</div>
          <h3>{table.title || 'Record'} saved</h3>
          <p className="sub">Generated {idField?.label || 'ID'}</p>
          <div className="done-id">{done[table.id.key]}</div>
          <div className="actions center"><button className="btn" onClick={close}>Done</button></div>
        </div>
      ) : mode === 'view' ? (() => {
        const viewList = (table.viewFields || table.fields).filter((f) => f.type !== 'id' && f.show !== false);
        const primaryView = viewList.slice(0, 6);
        const extraView = viewList.slice(6);
        return (
        <div>
          <div className="view-h">
            <h3>{table.title || 'Details'}</h3>
            {idField && <span className="idchip">{record[idField.key]}</span>}
          </div>
          {primaryView.map((f) => (
            <div key={f.key}>
              {groupHead(f)}
              <div className="kv"><span>{f.label}</span><b>{shown(f, record)}</b></div>
            </div>
          ))}
          {extraView.length > 0 && (
            <details style={{ marginTop: 12 }}>
              <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#3478C8' }}>
                More details ({extraView.length})
              </summary>
              <div style={{ marginTop: 8 }}>
                {extraView.map((f) => (
                  <div key={f.key}>
                    {groupHead(f)}
                    <div className="kv"><span>{f.label}</span><b>{shown(f, record)}</b></div>
                  </div>
                ))}
              </div>
            </details>
          )}
          <div className="actions"><button className="btn" onClick={close}>Close</button></div>
        </div>
        );
      })() : (
        <form onSubmit={submit} noValidate>
          <h3>{mode === 'edit' ? `Edit ${table.title || 'record'}` : `Add ${table.title || 'record'}`}</h3>
          <div className="fgrid">
            {fields.map((f) => {
              const err = errors[f.key];
              const id = `f-${f.key}`;
              const common = { id, 'aria-invalid': err ? 'true' : undefined, disabled: f.readOnlyOnEdit && mode === 'edit' };
              let input;
              if (f.type === 'id') {
                input = <input id={id} value={mode === 'edit' ? record[f.key] : 'Auto-generated on save'} disabled readOnly />;
              } else if (f.type === 'select') {
                input = (
                  <select {...common} value={values[f.key]} onChange={(e) => set(f, e.target.value)}>
                    <option value="">Select…</option>
                    {[...(options[f.key] || []), ...(values[f.key] && !(options[f.key] || []).some((o) => o.value === values[f.key]) ? [{ value: values[f.key], label: values[f.key] }] : [])].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                );
              } else if (f.type === 'date') {
                input = <DatePicker id={id} invalid={!!err} clearable={!f.req} value={values[f.key]} min={bound(f.dmin, values)} max={bound(f.dmax, values)} onChange={(v) => set(f, v)} />;
              } else if (f.type === 'time') {
                input = <TimeInput id={id} invalid={!!err} value={values[f.key]} onChange={(v) => set(f, v)} />;
              } else if (f.type === 'textarea') {
                input = <textarea {...common} rows={3} value={values[f.key]} onChange={(e) => set(f, e.target.value)} />;
              } else if (f.type === 'file') {
                input = (
                  <div>
                    <input {...common} type="file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 5 * 1024 * 1024) { setErrors((x) => ({ ...x, [f.key]: 'File must be 5 MB or smaller' })); return; }
                      set(f, `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);
                    }} />
                    {values[f.key] && <small className="hint">Selected: {values[f.key]}</small>}
                  </div>
                );
              } else {
                input = (
                  <input
                    {...common}
                    type={f.type === 'number' ? 'number' : f.type === 'email' ? 'email' : 'text'}
                    inputMode={f.type === 'tel' ? 'numeric' : undefined}
                    maxLength={f.type === 'tel' ? 10 : undefined}
                    min={f.min}
                    max={f.max}
                    step={f.step}
                    value={values[f.key]}
                    onChange={(e) => set(f, f.type === 'tel' ? e.target.value.replace(/\D/g, '') : e.target.value)}
                  />
                );
              }
              return (
                <Fragment key={f.key}>
                  {f.group && f.group !== lastGroup && (lastGroup = f.group) && <h4 className="fgroup">{f.group}</h4>}
                  <div className={`fld ${f.wide || f.type === 'textarea' ? 'wide' : ''} ${err ? 'has-err' : ''}`}>
                    <label className="f" htmlFor={id}>{f.label}{f.req && <span className="req"> *</span>}</label>
                    {input}
                    {f.hint && !err && <small className="hint">{f.hint}</small>}
                    {err && <small className="ferr" role="alert">{err}</small>}
                  </div>
                </Fragment>
              );
            })}
          </div>
          {formError && <p className="err" role="alert">{formError}</p>}
          <div className="actions">
            <button type="button" className="btn ghost" onClick={close}>Cancel</button>
            <button className="btn" disabled={saving}>{saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Save'}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
