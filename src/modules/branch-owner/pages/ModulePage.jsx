import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import RecordDialog from '../components/RecordDialog.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import DatePicker from '../components/DatePicker.jsx';
import { useToast } from '../components/Toast.jsx';
import { useOwner } from '../components/OwnerContext.jsx';
import { useProfile } from '../components/ProfileContext.jsx';
import { MODULES } from '../data/modules.js';
import { api } from '../services/api.js';
import { pillClass } from '../config.js';
import { fmt, inRange } from '../utils/dates.js';
import { downloadCSV } from '../utils/csv.js';
import { tabIcon } from '../utils/tabIcons.js';
import { loadErpSyncState, publishSyncedAnnouncement, pushErpNotification, submitTransferRequest, syncLowAttendanceWarnings } from '../../../utils/erpSyncStore.js';

export default function ModulePage() {
  const { moduleId } = useParams();
  const cfg = MODULES[moduleId];
  if (!cfg || !cfg.features.length) return <Navigate to="/" replace />;
  return <ModuleView key={moduleId} cfg={cfg} />;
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
  const { selectedCourse } = useOwner();
  const { profile } = useProfile();
  const [params, setParams] = useSearchParams();
  const urlQ = params.get('q') || '';
  const tab = params.get('tab');
  const feature = cfg.features.includes(tab) ? tab : cfg.features[0];
  const table = cfg.tables[feature];
  const columns = table.columns;
  const dateCol = columns.find((c) => c.type === 'date');
  const hasStatus = columns.some((c) => c.key === (table.statusKey || 'status'));
  const canWrite = !table.readOnly;

  const isTrainerCardView = cfg.id === 'trainers' && feature === 'Trainer Records';
  const isBatchCardView = cfg.id === 'courses' && feature === 'Batch Management';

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
  const [dialog, setDialog] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [selectedTrainer, setSelectedTrainer] = useState(null);
  const [selectedBatch, setSelectedBatch] = useState(null);

  useEffect(() => { setSearch(urlQ); setPage(1); }, [urlQ]);

  useEffect(() => {
    setStatus(params.get('status') || '');
    setFrom('');
    setTo('');
    setPage(1);
    setSort({ key: 'id', dir: 'desc' });
  }, [feature]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let live = true;
    setRows(null);
    setError('');
    Promise.all([api.preload(), api.list(cfg.id, feature, table)])
      .then(([, r]) => {
        if (!live) return;
        if (cfg.id === 'students' && feature === 'Transfer Requests') {
          const syncTransfers = loadErpSyncState().transferRequests || [];
          const syncedRows = r.map((row) => {
            const matched = syncTransfers.find((t) => t.reference === row.reference);
            return matched ? { ...row, status: matched.status } : row;
          });
          setRows(syncedRows);
        } else {
          setRows(r);
        }
      })
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [cfg.id, feature, table, reload]);

  useEffect(() => {
    if (cfg.id !== 'academic') return undefined;
    let live = true;
    api.preload().then(() => {
      if (!live) return;
      const branch = String(profile?.branch || 'Pune').replace(/\s+Main$/i, '');
      const lowAttendanceRows = (api.peek('academic', 'Low Attendance') || [])
        .map((row) => ({ ...row, branch }));
      syncLowAttendanceWarnings(lowAttendanceRows);
    }).catch(() => {});
    return () => { live = false; };
  }, [cfg.id, reload, profile?.branch]);

  const courseScopedRows = useMemo(() => {
    const all = rows || [];
    if (!selectedCourse) return all;

    const allStudents = api.peek('students', 'Registration & Records') || [];
    const courseStudentCodes = new Set(
      allStudents.filter((s) => s.course === selectedCourse).map((s) => s.studentCode),
    );
    const allBatches = api.peek('courses', 'Batch Management') || [];
    const courseBatchNames = new Set(
      allBatches.filter((b) => b.course === selectedCourse).map((b) => b.name),
    );
    const allocations = api.peek('trainers', 'Batch Allocation') || [];
    const courseTrainerNames = new Set([
      ...allBatches.filter((b) => b.course === selectedCourse).map((b) => b.trainer),
      ...allocations.filter((a) => courseBatchNames.has(a.batch)).map((a) => a.trainer),
    ]);

    return all.filter((r) => {
      if (r.course) return r.course === selectedCourse;
      if (r.name && cfg.id === 'courses' && feature === 'Course Management') return r.name === selectedCourse;
      if (r.name && cfg.id === 'courses' && feature === 'Course Description') return r.name === selectedCourse;
      if (r.name && cfg.id === 'courses' && feature === 'Course Completion') return r.name === selectedCourse;
      if (r.batch) return courseBatchNames.has(r.batch);
      if (r.studentCode) return courseStudentCodes.has(r.studentCode);
      if (cfg.id === 'trainers') {
        const tName = r.trainer || r.name;
        return tName ? courseTrainerNames.has(tName) : true;
      }
      return true;
    });
  }, [rows, selectedCourse, cfg.id, feature]);

  const { list, view, pages, totals } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const keys = table.fields.map((c) => c.key);
    const filtered = courseScopedRows
      .filter((r) => (!q || keys.some((k) => String(r[k] ?? '').toLowerCase().includes(q)))
        && (!status || r.status === status)
        && (!dateCol || (!from && !to) || inRange(r[dateCol.key], from, to)))
      .sort((a, b) => {
        const x = a[sort.key] ?? '', y = b[sort.key] ?? '';
        const c = typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), undefined, { numeric: true });
        return sort.dir === 'asc' ? c : -c;
      });
    const count = Math.max(1, Math.ceil(filtered.length / pageSize));
    const cur = Math.min(page, count);
    return {
      list: filtered,
      view: filtered.slice((cur - 1) * pageSize, cur * pageSize),
      pages: count,
      totals: {
        pending: courseScopedRows.filter((r) => pillClass(r.status) === 'warn').length,
        active: courseScopedRows.filter((r) => pillClass(r.status) === 'ok').length,
      },
    };
  }, [courseScopedRows, table, search, status, from, to, dateCol, sort, pageSize, page]);

  const current = Math.min(page, pages);
  const statuses = hasStatus ? [...new Set(courseScopedRows.map((r) => r.status).filter(Boolean))] : [];
  const filtersOn = !!(search || status || from || to);

  const changeTab = (f) => { setSearch(''); setParams(f === cfg.features[0] ? {} : { tab: f }); };
  const sortBy = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));

  const save = async (rec) => {
    try {
      const saved = await api.save(cfg.id, feature, table, rec);
      if (cfg.id === 'communication' && !rec.id) {
        const branch = String(profile?.branch || 'Pune').replace(/\s+Main$/i, '');
        if (feature === 'Announcements' && !['Scheduled', 'Expired'].includes(saved.status)) {
          publishSyncedAnnouncement({
            title: saved.title,
            message: saved.message,
            audience: saved.audience,
            branch,
            postedBy: 'Branch Owner',
          });
        } else if (feature === 'Student Notifications' && saved.status !== 'Scheduled') {
          pushErpNotification({
            roles: ['Student'],
            branch,
            type: 'notification',
            title: saved.title,
            message: saved.message,
          });
        } else if (feature === 'Trainer Notifications' && saved.status !== 'Scheduled') {
          pushErpNotification({
            roles: ['Trainer / Mentor'],
            branch,
            type: 'notification',
            title: saved.title,
            message: saved.message,
          });
        }
      }
      if (cfg.id === 'students' && feature === 'Transfer Requests' && !rec.id) {
        submitTransferRequest({
          studentCode: saved.studentCode,
          studentName: saved.studentName,
          fromBranch: 'Pune',
          toBranch: saved.toBranch,
          requestedOn: saved.requestedOn,
          reason: saved.reason,
          requestedBy: 'Branch Owner',
        });
      }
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

  // Enrichment helpers for Trainer & Batch detail modals
  const allAllocations = api.peek('trainers', 'Batch Allocation') || [];
  const allPerf = api.peek('trainers', 'Performance Monitoring') || [];
  const allStudents = api.peek('students', 'Registration & Records') || [];
  const allCourses = api.peek('courses', 'Course Management') || [];

  return (
    <>
      <div className="head">
        <div><h1>{cfg.name}</h1><p className="sub">{cfg.sub}</p></div>
        <div className="head-actions">
          {table.canAdd !== false && canWrite && (
            <button className="btn" onClick={() => setDialog({ mode: 'add', record: null })}>
              <Icon name="plus" size={18} />
              {table.id && table.title === 'Student' ? 'Register student' : `Add ${table.title?.toLowerCase() || 'new'}`}
            </button>
          )}
          <label className="search module-header-search">
            <Icon name="search" size={16} />
            <input
              placeholder={`Search ${feature.toLowerCase()}${table.fields.some((f) => f.key === 'studentCode') ? ' or Student ID' : ''}…`}
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              aria-label="Search records"
            />
          </label>
        </div>
      </div>

      <div className={`tabs-row tabs-no-scrollbar${['students', 'courses', 'academic'].includes(cfg.id) ? ' wrapping-tabs-row' : ''}`}>
        <div className={`tabs${['students', 'courses', 'academic'].includes(cfg.id) ? ' wrapping-tabs' : ''}${cfg.id === 'courses' ? ' courses-tabs-grid' : ''}${cfg.id === 'academic' ? ' academic-tabs-grid' : ''}`} role="tablist">
          {cfg.features.map((f) => (
            <button key={f} role="tab" aria-selected={f === feature} className={f === feature ? 'on' : ''} onClick={() => changeTab(f)}>
              <Icon name={tabIcon(f)} size={16} />
              <span>{f}</span>
            </button>
          ))}
        </div>
      </div>

      {table.note && (
        <div className="note">
          <Icon name="file" size={16} />
          {table.note}
          {table.source && <Link className="src" to="/exam">Open {table.source} ↗</Link>}
        </div>
      )}

      {error ? (
        <div className="card empty">Could not load data.<br />{error}<br /><button className="btn" style={{ marginTop: 12 }} onClick={() => setReload((n) => n + 1)}>Retry</button></div>
      ) : rows === null ? (
        <div className="card empty"><span className="spin" />Loading…</div>
      ) : (
        <>
          <div className="card mini">
            <div><span className="ico"><Icon name="check" size={22} /></span><div><b>{courseScopedRows.length}</b><br /><small>Total records</small></div></div>
            <div><span className="ico"><Icon name="clock" size={22} /></span><div><b>{hasStatus ? totals.pending : '-'}</b><br /><small>Pending / in progress</small></div></div>
            <div><span className="ico"><Icon name="trend" size={22} /></span><div><b>{hasStatus ? totals.active : '-'}</b><br /><small>Active / completed</small></div></div>
          </div>

          <div className="card" style={{ padding: 0 }}>
            <div className="toolbar">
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

            {isTrainerCardView ? (
              <div className="p-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {view.length === 0 ? (
                  <p className="col-span-full py-8 text-center text-sm text-slate-500">
                    No trainers match your filters.
                  </p>
                ) : (
                  view.map((t) => {
                    const alloc = allAllocations.filter((a) => a.trainer === t.name && a.status === 'Active');
                    const perf = allPerf.find((p) => p.trainer === t.name);
                    return (
                      <div
                        key={t.id}
                        onClick={() => setSelectedTrainer(t)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => e.key === 'Enter' && setSelectedTrainer(t)}
                        className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-[#3478C8] hover:shadow-md space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#142B4A] text-xs font-bold text-white">
                              {String(t.name || 'TR').split(' ').map((p) => p[0]).join('').slice(0, 2)}
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-[#142B4A]">{t.name}</h4>
                              <p className="text-xs text-slate-500">{t.trainerCode} · {t.employmentType}</p>
                            </div>
                          </div>
                          <span className={`pill ${pillClass(t.status)}`}>{t.status}</span>
                        </div>
                        <div className="text-xs text-slate-600 space-y-1">
                          <p><strong>Expertise:</strong> {t.expertise}</p>
                          <p><strong>Experience:</strong> {t.experience} yrs · <strong>Qualification:</strong> {t.qualification || '—'}</p>
                        </div>
                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F3F6FB] p-2.5 text-center text-xs">
                          <div>
                            <b className="text-[#142B4A]">{alloc.length}</b>
                            <div className="text-[10px] text-slate-500">Batches</div>
                          </div>
                          <div>
                            <b className="text-[#3478C8]">{perf ? `${perf.rating}/5` : '4.6/5'}</b>
                            <div className="text-[10px] text-slate-500">Rating</div>
                          </div>
                          <div>
                            <b className="text-emerald-700">{perf ? `${perf.passRate}%` : '92%'}</b>
                            <div className="text-[10px] text-slate-500">Pass Rate</div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : isBatchCardView ? (
              <div className="p-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {view.length === 0 ? (
                  <p className="col-span-full py-8 text-center text-sm text-slate-500">
                    No batches match your filters.
                  </p>
                ) : (
                  view.map((b) => {
                    const enrolled = allStudents.filter((s) => s.batch === b.name && s.status !== 'Dropped');
                    return (
                      <div
                        key={b.id}
                        onClick={() => setSelectedBatch(b)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => e.key === 'Enter' && setSelectedBatch(b)}
                        className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-[#3478C8] hover:shadow-md space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-semibold text-[#3478C8]">{b.batchCode}</span>
                            <h4 className="text-base font-bold text-[#142B4A]">{b.name}</h4>
                            <p className="text-xs text-slate-500">{b.course}</p>
                          </div>
                          <span className={`pill ${pillClass(b.status)}`}>{b.status}</span>
                        </div>
                        <div className="text-xs text-slate-600 space-y-1">
                          <p><strong>Lead Trainer:</strong> {b.trainer || 'Unassigned'}</p>
                          <p><strong>Schedule:</strong> {b.startTime || '10:00'} – {b.endTime || '12:00'}</p>
                          <p><strong>Dates:</strong> {fmt(b.startDate)} → {fmt(b.endDate)}</p>
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-[#F3F6FB] px-3 py-2 text-xs">
                          <span className="font-semibold text-[#142B4A]">
                            Enrolled: {enrolled.length} / {b.capacity}
                          </span>
                          <span className="font-semibold text-[#3478C8]">View details →</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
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
                        {courseScopedRows.length && filtersOn ? 'No records match your filters.' : `No ${feature.toLowerCase()} yet.`}
                        {courseScopedRows.length === 0 && table.canAdd !== false && canWrite && <div><button className="btn" style={{ marginTop: 12 }} onClick={() => setDialog({ mode: 'add', record: null })}>Add the first one</button></div>}
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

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

      {/* Trainer Profile Detail Modal (3.6) */}
      {selectedTrainer && (() => {
        const allocs = allAllocations.filter((a) => a.trainer === selectedTrainer.name);
        const perf = allPerf.find((p) => p.trainer === selectedTrainer.name);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
            <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl space-y-4">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-[#142B4A]">{selectedTrainer.name}</h3>
                  <p className="text-xs text-slate-500">
                    {selectedTrainer.trainerCode} · {selectedTrainer.expertise} · {selectedTrainer.employmentType}
                  </p>
                </div>
                <span className={`pill ${pillClass(selectedTrainer.status)}`}>{selectedTrainer.status}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Academic Qualification</p>
                  <p className="mt-0.5 font-bold text-[#142B4A]">{selectedTrainer.qualification || 'M.Tech / B.E.'}</p>
                </div>
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Experience &amp; Joining</p>
                  <p className="mt-0.5 font-bold text-[#142B4A]">
                    {selectedTrainer.experience} yrs · {fmt(selectedTrainer.joiningDate)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Contact</p>
                  <p className="mt-0.5 font-semibold text-[#142B4A]">{selectedTrainer.phone}</p>
                  <p className="text-slate-500">{selectedTrainer.email}</p>
                </div>
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Performance Review</p>
                  <p className="mt-0.5 font-bold text-emerald-700">
                    Rating {perf ? perf.rating : 4.6}/5 · Pass Rate {perf ? perf.passRate : 92}%
                  </p>
                  <p className="text-slate-500">Feedback {perf ? perf.feedbackScore : 90}%</p>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-bold uppercase text-slate-500">Assigned Batches ({allocs.length})</p>
                {allocs.length === 0 ? (
                  <p className="text-xs text-slate-500">No batches currently allocated.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {allocs.map((a) => (
                      <span key={a.id} className="rounded-lg border border-slate-200 bg-[#F3F6FB] px-2.5 py-1 text-xs font-semibold text-[#142B4A]">
                        {a.batch} ({a.hoursPerWeek} hrs/wk · {a.status})
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                {canWrite && (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => {
                      const rec = selectedTrainer;
                      setSelectedTrainer(null);
                      setDialog({ mode: 'edit', record: rec });
                    }}
                  >
                    Edit Trainer
                  </button>
                )}
                <button type="button" className="btn" onClick={() => setSelectedTrainer(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Batch Management Detail Modal (3.7) */}
      {selectedBatch && (() => {
        const courseInfo = allCourses.find((c) => c.name === selectedBatch.course);
        const enrolled = allStudents.filter((s) => s.batch === selectedBatch.name && s.status !== 'Dropped');
        const allocs = allAllocations.filter((a) => a.batch === selectedBatch.name);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-[#142B4A]">
                    Batch {selectedBatch.name} ({selectedBatch.batchCode})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Course: {selectedBatch.course}
                    {courseInfo ? ` · ${courseInfo.duration} · Fee ${inr(courseInfo.fee)}` : ''}
                  </p>
                </div>
                <span className={`pill ${pillClass(selectedBatch.status)}`}>{selectedBatch.status}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Assigned Trainers</p>
                  <p className="mt-0.5 font-bold text-[#142B4A]">
                    {selectedBatch.trainer || 'Unassigned'}
                  </p>
                  {allocs.map((a) => (
                    <p key={a.id} className="text-[11px] text-slate-500">
                      {a.trainer} ({a.hoursPerWeek} hrs/wk)
                    </p>
                  ))}
                </div>
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Schedule &amp; Dates</p>
                  <p className="mt-0.5 font-bold text-[#142B4A]">
                    {selectedBatch.startTime || '10:00'} – {selectedBatch.endTime || '12:00'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {fmt(selectedBatch.startDate)} → {fmt(selectedBatch.endDate)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Strength</p>
                  <p className="mt-0.5 text-lg font-bold text-[#3478C8]">
                    {enrolled.length} / {selectedBatch.capacity}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold uppercase text-slate-500">
                  Enrolled Students ({enrolled.length})
                </p>
                {enrolled.length === 0 ? (
                  <p className="text-xs text-slate-500">No students enrolled in this batch yet.</p>
                ) : (
                  <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                    {enrolled.map((s) => (
                      <div key={s.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <div>
                          <span className="font-semibold text-[#142B4A]">{s.name}</span>
                          <span className="ml-2 text-slate-500">{s.studentCode}</span>
                        </div>
                        <span className={`pill ${pillClass(s.status)}`}>{s.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                {canWrite && (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => {
                      const rec = selectedBatch;
                      setSelectedBatch(null);
                      setDialog({ mode: 'edit', record: rec });
                    }}
                  >
                    Edit Batch
                  </button>
                )}
                <button type="button" className="btn" onClick={() => setSelectedBatch(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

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
