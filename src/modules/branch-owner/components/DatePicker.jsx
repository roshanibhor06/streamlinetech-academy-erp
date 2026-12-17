import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { MONTHS, WEEKDAYS, fmt, parseDisplay, parseISO, toISO, todayISO } from '../utils/dates.js';

// ONE calendar date picker used by every module.
//   value / onChange use ISO 'YYYY-MM-DD' ('' = empty). The box shows DD-MM-YYYY and also accepts typing.
//   min / max (ISO) block invalid dates. clearable adds a Clear button.
const POP_W = 300;
const POP_H = 372;

export default function DatePicker({ id, value, onChange, min, max, clearable = true, disabled, invalid, placeholder = 'DD-MM-YYYY', label }) {
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(null); // text being typed; null = show the saved value
  const [view, setView] = useState(() => monthStart(parseISO(value) || parseISO(clampISO(todayISO(), min, max))));
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const box = useRef(null);
  const pop = useRef(null);
  const today = todayISO();

  const text = typing ?? fmt(value);

  const place = () => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom;
    const top = below >= POP_H + 8 || r.top < POP_H ? r.bottom + 6 : r.top - POP_H - 6;
    setPos({ top: Math.max(8, top), left: Math.max(8, Math.min(r.left, window.innerWidth - POP_W - 8)) });
  };

  useLayoutEffect(() => {
    if (!open) return undefined;
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => {
      if (!box.current?.contains(e.target) && !pop.current?.contains(e.target)) setOpen(false);
    };
    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key, true);
    };
  }, [open]);

  const allowed = (iso) => (!min || iso >= min) && (!max || iso <= max);

  const openPicker = () => {
    if (disabled) return;
    setView(monthStart(parseISO(value) || parseISO(clampISO(today, min, max))));
    setOpen(true);
  };

  const pick = (iso) => {
    if (!allowed(iso)) return;
    setTyping(null);
    onChange(iso);
    setOpen(false);
  };

  const onType = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
    let t = digits;
    if (digits.length > 4) t = `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
    else if (digits.length > 2) t = `${digits.slice(0, 2)}-${digits.slice(2)}`;
    setTyping(t);
    const iso = parseDisplay(t);
    if (iso && allowed(iso)) { onChange(iso); setView(monthStart(parseISO(iso))); setOpen(false); } // complete valid date: close the popup
  };

  const onBlur = () => {
    if (typing === '' && value) onChange(''); // box emptied by hand
    setTyping(null); // incomplete or out-of-range text snaps back to the saved date
  };

  // calendar grid: 6 weeks starting on the Sunday on/before the 1st
  const first = new Date(view.getFullYear(), view.getMonth(), 1);
  const cells = Array.from({ length: 42 }, (_, i) => new Date(view.getFullYear(), view.getMonth(), 1 - first.getDay() + i));
  const minY = min ? +min.slice(0, 4) : 1960;
  const maxY = max ? +max.slice(0, 4) : new Date().getFullYear() + 10;
  const years = [];
  for (let y = minY; y <= maxY; y += 1) years.push(y);
  if (!years.includes(view.getFullYear())) years.push(view.getFullYear());
  years.sort((a, b) => a - b);

  const go = (n) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1));
  const prevOk = !min || toISO(new Date(view.getFullYear(), view.getMonth(), 0)) >= min;
  const nextOk = !max || toISO(new Date(view.getFullYear(), view.getMonth() + 1, 1)) <= max;

  return (
    <div className={`dp ${invalid ? 'invalid' : ''} ${disabled ? 'disabled' : ''}`} ref={box}>
      <input
        id={id}
        className="dp-input"
        inputMode="numeric"
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        disabled={disabled}
        aria-label={label}
        aria-invalid={invalid ? 'true' : undefined}
        onChange={onType}
        onBlur={onBlur}
        onFocus={() => !open && openPicker()}
        onKeyDown={(e) => { if (e.key === 'ArrowDown') openPicker(); }}
      />
      <button type="button" className="dp-btn" aria-label="Open calendar" disabled={disabled} onClick={() => (open ? setOpen(false) : openPicker())}>
        <Icon name="cal" size={18} />
      </button>
      {open && (
        <div className="dp-pop" ref={pop} role="dialog" aria-label="Choose date" style={{ top: pos.top, left: pos.left }}>
          <div className="dp-head">
            <button type="button" className="dp-nav" aria-label="Previous month" disabled={!prevOk} onClick={() => go(-1)}>&lsaquo;</button>
            <select aria-label="Month" value={view.getMonth()} onChange={(e) => setView(new Date(view.getFullYear(), +e.target.value, 1))}>
              {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
            </select>
            <select aria-label="Year" value={view.getFullYear()} onChange={(e) => setView(new Date(+e.target.value, view.getMonth(), 1))}>
              {years.map((y) => <option key={y}>{y}</option>)}
            </select>
            <button type="button" className="dp-nav" aria-label="Next month" disabled={!nextOk} onClick={() => go(1)}>&rsaquo;</button>
          </div>
          <div className="dp-grid dp-week">{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
          <div className="dp-grid">
            {cells.map((d) => {
              const iso = toISO(d);
              const other = d.getMonth() !== view.getMonth();
              return (
                <button
                  type="button"
                  key={iso}
                  disabled={!allowed(iso)}
                  className={`dp-day${other ? ' other' : ''}${iso === today ? ' today' : ''}${iso === value ? ' sel' : ''}`}
                  aria-label={fmt(iso)}
                  aria-pressed={iso === value}
                  onClick={() => pick(iso)}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
          <div className="dp-foot">
            <button type="button" className="link" disabled={!allowed(today)} onClick={() => pick(today)}>Today</button>
            {clearable && value ? <button type="button" className="link" onClick={() => { setTyping(null); onChange(''); setOpen(false); }}>Clear</button> : <span />}
          </div>
        </div>
      )}
    </div>
  );
}

// 24h time field (HH:MM) styled like the date box.
export function TimeInput({ id, value, onChange, disabled, invalid, label }) {
  return (
    <input
      id={id}
      type="time"
      className={`time-input ${invalid ? 'invalid' : ''}`}
      value={value || ''}
      disabled={disabled}
      aria-label={label}
      aria-invalid={invalid ? 'true' : undefined}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function monthStart(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function clampISO(iso, min, max) {
  if (min && iso < min) return min;
  if (max && iso > max) return max;
  return iso;
}
