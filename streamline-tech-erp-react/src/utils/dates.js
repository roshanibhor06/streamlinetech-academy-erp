// Date helpers. UI shows DD-MM-YYYY; storage/API use ISO date-only strings (YYYY-MM-DD).
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));
export const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => toISO(new Date());

export function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? d : null;
}

// '2026-12-09' -> '09-12-2026'
export function fmt(s) {
  const d = parseISO(s);
  return d ? `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}` : s || '';
}

// '09-12-2026' -> '2026-12-09' (null when not a real date)
export function parseDisplay(txt) {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec((txt || '').trim());
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  return parseISO(iso) ? iso : null;
}

export const addDays = (iso, n) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const monthKey = (iso) => (iso || '').slice(0, 7); // '2026-12'
export const monthLabel = (key) => {
  const [y, m] = key.split('-');
  return `${MONTHS_SHORT[+m - 1]} ${String(y).slice(2)}`;
};
export const inRange = (iso, from, to) => !!iso && (!from || iso >= from) && (!to || iso <= to);

export const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
