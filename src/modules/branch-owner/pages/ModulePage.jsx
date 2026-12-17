import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import RecordDialog from '../components/RecordDialog.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import DatePicker from '../components/DatePicker.jsx';
import { useToast } from '../components/Toast.jsx';
import { MODULES } from '../data/modules.js';
import { api } from '../services/api.js';
import { pillClass } from '../config.js';
import { fmt, inRange } from '../utils/dates.js';
import { downloadCSV } from '../utils/csv.js';

// One shared page for every module: tabs, search, filters, sorting, paging and add/view/edit/delete.
export default function ModulePage() {
  const { moduleId } = useParams();
  const cfg = MODULES[moduleId];
  if (!cfg || !cfg.features.length) return <Navigate to="/" replace />;
  return <ModuleView key={moduleId} cfg={cfg} />; // key resets state when the module changes
}

const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');

function Cell({ col, row, table }) {
  const v = row[col.key];
  if (col.key === (table.statusKey || 'status')) return <span className={`pill ${pillClass(v)}`}>{v}</span>;
  if (v === undefined || v === null || v === '') return <span className="muted">—</span>;
  if (col.type === 'date') return fmt(v);
  if (col.money) return inr(v);
  if (col.suffix) return `${v}${col.suffix}`;
  return String(v);
}

function ModuleView({ cfg }) {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const urlQ = params.get('q') || '';
  const tab = params.get('tab');
  const feature = cfg.features.includes(tab) ? tab : cfg.features[0];
  const table = cfg.tables[feature];
  const columns = table.columns;
  const dateCol = columns.find((c) => c.type === 'date');
  const hasStatus = columns.some((c) => c.key === (table.statusKey || 'status'));
  const canWrite = !table.readOnly;

  const [search, setSearch] = useState(urlQ);
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState({ key: 'id', dir: 'desc' });
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [dialog, setDialog] = useState(null); // { mode, record }
  const [confirm, setConfirm] = useState(null); // record to delete

  // top-bar search (?q=) filters this table
  useEffect(() => { setSearch(urlQ); setPage(1); }, [urlQ]);

  // switching tab resets filters
  useEffect(() => {
    setStatus(params.get('status') || ''); setFrom(''); setTo(''); setPage(1); setSort({ key: 'id', dir: 'desc' });
  }, [feature]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let live = true;
    setRows(null);
    setError('');
    api.list(cfg.id, feature, table)
      .then((r) => live && setRows(r))
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [cfg.id, feature, table, reload]);

  const { list, view, pages, totals } = useMemo(() => {
    const all = rows || [];
    const q = search.trim().toLowerCase();
    const keys = table.fields.map((c) => c.key); // search covers every field, e.g. Student ID
    const filtered = all
      .filter((r) => (!q || keys.some((k) => String(r[k] ?? '').toLowerCase().includes(q)))
        && (!status || r.status === status)
        && (!dateCol || (!from && !to) || inRange(r[dateCol.key], from, to)))
      .sort((a, b) => {
        const x = a[sort.key] ?? '', y = b[sort.key] ?? '';
        const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
        return sort.dir === 'asc' ? c : -c;
      });
    const count = Math.max(1, Math.ceil(filtered.length / pageSize));
    const cur = Math.min(page, count);
    return {
      list: filtered,
      view: filtered.slice((cur - 1) * pageSize, cur * pageSize),
      pages: count,
      totals: {
        pending: all.filter((r) => pillClass(r.status) === 'warn').length,
        active: all.filter((r) => pillClass(r.status) === 'ok').length
      }
    };
  }, [rows, table, search, status, from, to, dateCol, sort, pageSize, page]);

  const current = Math.min(page, pages);
  const statuses = hasStatus ? [...new Set((rows || []).map((r) => r.status).filter(Boolean))] : [];
  const filtersOn = !!(search || status || from || to);

  const changeTab = (f) => { setSearch(''); setParams(f === cfg.features[0] ? {} : { tab: f }); };
  const sortBy = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));

  const save = async (rec) => {
    try {
      const saved = await api.save(cfg.id, feature, table, rec);
      toast(rec.id ? 'Changes saved' : table.id ? `${table.title} created: ${saved[table.id.key]}` : 'Record added');
      setReload((n) => n + 1);
      return saved;
    } catch (err) {
      toast('Could not save: ' + err.message);
      throw err;
    }
  };

  const patch = async (rec, p) => {
    try {
      await api.save(cfg.id, feature, table, { id: rec.id, ...p });
      toast('Updated');
      setReload((n) => n + 1);
    } catch (err) { toast('Could not update: ' + err.message); }
  };

  const doDelete = async () => {
    const rec = confirm;
    setConfirm(null);
    try {
      await api.remove(cfg.id, feature, table, rec.id);
      toast('Deleted');
      setReload((n) => n + 1);
    } catch (err) { toast('Could not delete: ' + err.message); }
  };

  const exportCsv = () => {
    downloadCSV(`${cfg.name}-${feature}.csv`, columns, list);
    toast(`Exported ${list.length} rows`);
  };

  const clearFilters = () => { setSearch(''); setStatus(''); setFrom(''); setTo(''); setPage(1); if (urlQ) setParams(tab ? { tab } : {}); };

  return (
    <>
      <div className="head">
        <div><h1>{cfg.name}</h1><p className="sub">{cfg.sub}</p></div>
        {table.canAdd !== false && canWrite && (
          <button className="btn" onClick={() => setDialog({ mode: 'add', record: null })}>
            <Icon name="plus" size={18} />{table.id && table.title === 'Student' ? 'Register student' : `Add ${table.title?.toLowerCase() || 'new'}`}
          </button>
        )}
      </div>

      <div className="tabs" role="tablist">
        {cfg.features.map((f) => (
          <button key={f} role="tab" aria-selected={f === feature} className={f === feature ? 'on' : ''} onClick={() => changeTab(f)}>{f}</button>
        ))}
      </div>

      {table.note && <div className="note"><Icon name="file" size={16} />{table.note}{table.source && <Link className="src" to="/exam">Open {table.source} ↗</Link>}</div>}

      {error ? (
        <div className="card empty">Could not load data.<br />{error}<br /><button className="btn" style={{ marginTop: 12 }} onClick={() => setReload((n) => n + 1)}>Retry</button></div>
      ) : rows === null ? (
        <div className="card empty"><span className="spin" />Loading…</div>
      ) : (
        <>
          <div className="card mini">
            <div><span className="ico"><Icon name="check" size={22} /></span><div><b>{rows.length}</b><br /><small>Total records</small></div></div>
            <div><span className="ico"><Icon name="clock" size={22} /></span><div><b>{hasStatus ? totals.pending : '-'}</b><br /><small>Pending / in progress</small></div></div>
            <div><span className="ico"><Icon name="trend" size={22} /></span><div><b>{hasStatus ? totals.active : '-'}</b><br /><small>Active / completed</small></div></div>
          </div>

          <div className="card" style={{ padding: 0 }}>
            <div className="toolbar">
              <label className="search">
                <Icon name="search" size={18} />
                <input
                  placeholder={`Search ${feature.toLowerCase()}${table.fields.some((f) => f.key === 'studentCode') ? ' or Student ID' : ''}…`}
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  aria-label="Search records"
                />
              </label>
              {hasStatus && (
                <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
                  <option value="">All status</option>
                  {statuses.map((s) => <option key={s}>{s}</option>)}
                </select>
              )}
              {dateCol && (
                <div className="range" title={`Filter by ${dateCol.label}`}>
                  <DatePicker label={`${dateCol.label} from`} placeholder="From" value={from} max={to || undefined} onChange={(v) => { setFrom(v); setPage(1); }} />
                  <span>to</span>
                  <DatePicker label={`${dateCol.label} to`} placeholder="To" value={to} min={from || undefined} onChange={(v) => { setTo(v); setPage(1); }} />
                </div>
              )}
              <select aria-label="Sort" value={sort.key === 'id' ? sort.dir : ''} onChange={(e) => setSort({ key: 'id', dir: e.target.value || 'desc' })}>
                <option value="desc">Newest first</option>
                <option value="asc">Oldest first</option>
                {sort.key !== 'id' && <option value="">Sorted by column</option>}
              </select>
              {filtersOn && <button className="btn ghost" onClick={clearFilters}>Clear filters</button>}
              <button className="btn ghost" onClick={exportCsv} title="Download the filtered rows as CSV">Export CSV</button>
            </div>

            <div className="tw">
              <table>
                <thead>
                  <tr>
                    {columns.map((c) => (
                      <th key={c.key} aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                        <button className="th-btn" onClick={() => sortBy(c.key)}>{c.label.toUpperCase()}<i>{sort.key === c.key ? (sort.dir === 'asc' ? '▲' : '▼') : ''}</i></button>
                      </th>
                    ))}
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {view.length ? view.map((r) => (
                    <tr key={r.id}>
                      {columns.map((c, i) => (
                        <td key={c.key} className={c.key === table.nameKey ? 'nm' : i === 0 ? 'ref' : ''}>
                          {c.key === table.nameKey ? <b><Cell col={c} row={r} table={table} /></b> : <Cell col={c} row={r} table={table} />}
                        </td>
                      ))}
                      <td>
                        <div className="acts">
                          {(table.actions || []).filter((a) => a.when(r)).map((a) => (
                            <button key={a.label} className={`act-btn ${a.tone || ''}`} onClick={() => patch(r, a.patch)}>{a.label}</button>
                          ))}
                          <button aria-label="View" title="View" onClick={() => setDialog({ mode: 'view', record: r })}><Icon name="eye" size={16} /></button>
                          {canWrite && <button aria-label="Edit" title="Edit" onClick={() => setDialog({ mode: 'edit', record: r })}><Icon name="edit" size={16} /></button>}
                          {canWrite && <button className="del" aria-label="Delete" title="Delete" onClick={() => setConfirm(r)}><Icon name="trash" size={16} /></button>}
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr><td className="empty" colSpan={columns.length + 1}>
                      {rows.length && filtersOn ? 'No records match your filters.' : `No ${feature.toLowerCase()} yet.`}
                      {rows.length === 0 && table.canAdd !== false && canWrite && <div><button className="btn" style={{ marginTop: 12 }} onClick={() => setDialog({ mode: 'add', record: null })}>Add the first one</button></div>}
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="foot">
              <span>Showing {view.length} of {list.length} records</span>
              <div className="foot-r">
                <label className="psz">Rows
                  <select aria-label="Rows per page" value={pageSize} onChange={(e) => { setPageSize(+e.target.value); setPage(1); }}>
                    {[5, 10, 25, 50].map((n) => <option key={n}>{n}</option>)}
                  </select>
                </label>
                <div className="pager">
                  <button disabled={current === 1} onClick={() => setPage(current - 1)} aria-label="Previous page">&lsaquo;</button>
                  {Array.from({ length: pages }, (_, i) => i + 1)
                    .filter((n) => n === 1 || n === pages || Math.abs(n - current) <= 1)
                    .map((n, i, arr) => (
                      <span key={n} style={{ display: 'contents' }}>
                        {i > 0 && n - arr[i - 1] > 1 && <span className="gap">…</span>}
                        <button className={n === current ? 'on' : ''} onClick={() => setPage(n)}>{n}</button>
                      </span>
                    ))}
                  <button disabled={current === pages} onClick={() => setPage(current + 1)} aria-label="Next page">&rsaquo;</button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {dialog && (
        <RecordDialog
          key={`${feature}-${dialog.mode}-${dialog.record?.id ?? 'new'}`}
          mode={dialog.mode}
          table={table}
          record={dialog.record}
          onSave={save}
          onClose={() => setDialog(null)}
        />
      )}
      {confirm && (
        <ConfirmDialog
          message={`This will permanently delete ${table.id ? confirm[table.id.key] : confirm[table.nameKey] || 'this record'}.${table.id ? ' Its ID will not be reused.' : ''}`}
          onConfirm={doDelete}
          onCancel={() => setConfirm(null)}
        />
      )}
    </>
  );
}
