import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import DatePicker from '../components/DatePicker.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { BarChart, LineChart, Donut, HBars } from '../components/Charts.jsx';
import { useProfile } from '../components/ProfileContext.jsx';
import { useOwner } from '../components/OwnerContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { api } from '../services/api.js';
import { NAV } from '../config.js';
import { LOW_ATT, attendanceByStudent, overallAttendance, read, avg, sum, countBy } from '../data/analytics.js';
import { addDays, fmt, inRange, monthKey, monthLabel, todayISO, inr } from '../utils/dates.js';
import { COLORS } from '../styles/colors.js';
import { getBranchHealthMetrics } from '../../../utils/erpAggregators.js';
import TaskApprovalQueue from '../../../components/common/TaskApprovalQueue.jsx';

const PRESETS = [
  ['year', 'This year'], ['3m', 'Last 90 days'], ['month', 'This month'], ['all', 'All time'], ['custom', 'Custom range']
];

function presetRange(p) {
  const t = todayISO();
  if (p === 'year') return [`${t.slice(0, 4)}-01-01`, t];
  if (p === '3m') return [addDays(t, -90), t];
  if (p === 'month') return [`${t.slice(0, 7)}-01`, t];
  return ['', ''];
}

// every month key between two ISO dates
function monthsBetween(from, to) {
  const out = [];
  let [y, m] = from.slice(0, 7).split('-').map(Number);
  const [ey, em] = to.slice(0, 7).split('-').map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out.slice(-12);
}

const k = (v) => (v >= 100000 ? `${+(v / 100000).toFixed(1)}L` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(v));

export default function Dashboard() {
  const { profile } = useProfile();
  const { selectedCourse } = useOwner();
  const navigate = useNavigate();
  const toast = useToast();
  const [preset, setPreset] = useState('year');
  const [[from, to], setRange] = useState(presetRange('year'));
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [askReset, setAskReset] = useState(false);
  const [tick, setTick] = useState(0);
  const [showMoreStats, setShowMoreStats] = useState(false);
  const [showAllCharts, setShowAllCharts] = useState(false);
  const [now] = useState(() => new Date());

  useEffect(() => {
    api.preload().then(() => setReady(true)).catch((e) => setError(e.message));
  }, [tick]);

  const choose = (p) => { setPreset(p); if (p !== 'custom') setRange(presetRange(p)); };

  const d = useMemo(() => {
    if (!ready) return null;
    const get = api.peek;
    const allStudents = read(get, 'students');
    const students = selectedCourse
      ? allStudents.filter((s) => s.course === selectedCourse)
      : allStudents;
    const studentCodes = new Set(students.map((s) => s.studentCode));
    const batchesList = selectedCourse
      ? read(get, 'batches').filter((b) => b.course === selectedCourse)
      : read(get, 'batches');
    const batchNames = new Set(batchesList.map((b) => b.name));

    const payments = read(get, 'payments').filter(
      (p) => p.status === 'Paid' && (!selectedCourse || studentCodes.has(p.studentCode)),
    );
    const fees = read(get, 'fees').filter(
      (f) => !selectedCourse || f.course === selectedCourse,
    );
    const perf = read(get, 'performance').filter(
      (p) => !selectedCourse || studentCodes.has(p.studentCode),
    );
    const plc = read(get, 'placements').filter(
      (p) => !selectedCourse || p.course === selectedCourse,
    );
    const t = todayISO();

    // monthly series
    const start = from || [...students.map((s) => s.registrationDate), ...payments.map((p) => p.paymentDate)].sort()[0] || t;
    const months = monthsBetween(start, to || t);
    const regByM = countBy(students.filter((s) => inRange(s.registrationDate, from, to)).map((s) => ({ m: monthKey(s.registrationDate) })), 'm');
    const colByM = {};
    payments.filter((p) => inRange(p.paymentDate, from, to)).forEach((p) => { const m = monthKey(p.paymentDate); colByM[m] = (colByM[m] || 0) + Number(p.amount); });

    // attendance trend: per day, or per month for long ranges
    const att = read(get, 'attendance').filter(
      (r) => inRange(r.date, from, to) && (!selectedCourse || batchNames.has(r.batch)),
    );
    const days = [...new Set(att.map((r) => r.date))].sort();
    const byMonth = days.length > 31;
    const keys = byMonth ? [...new Set(days.map(monthKey))] : days;
    const attSeries = keys.map((key) => {
      const rows = att.filter((r) => (byMonth ? monthKey(r.date) === key : r.date === key));
      return Math.round((rows.filter((r) => r.status !== 'Absent').length / rows.length) * 100);
    });

    const lowAtt = attendanceByStudent(get).filter(
      (a) => a.pct < LOW_ATT && (!selectedCourse || studentCodes.has(a.studentCode)),
    );
    const placed = plc.filter((p) => ['Placed', 'Joined'].includes(p.status)).length;
    const eligible = students.filter((s) => ['Active', 'Completed'].includes(s.status)).length;
    const pending = sum(fees.map((f) => f.balance));
    const overdue = fees.filter((f) => f.status === 'Overdue');
    const byCourse = countBy(students.filter((s) => s.status !== 'Dropped'), 'course');

    const notices = [
      [overdue.length, `${overdue.length} overdue fee account${overdue.length > 1 ? 's' : ''} (${inr(sum(overdue.map((f) => f.balance)))})`, '/finance?tab=Pending Fees', 'bad'],
      [lowAtt.length, `${lowAtt.length} student${lowAtt.length > 1 ? 's' : ''} below ${LOW_ATT}% attendance`, '/academic?tab=Low Attendance', 'bad'],
      [read(get, 'grievances').filter((g) => g.status !== 'Resolved').length, `${read(get, 'grievances').filter((g) => g.status !== 'Resolved').length} unresolved grievance(s)`, '/communication?tab=Grievances', 'warn'],
      [read(get, 'support').filter((g) => g.status === 'Pending').length, `${read(get, 'support').filter((g) => g.status === 'Pending').length} student queries awaiting a reply`, '/communication?tab=Support%20Requests', 'warn'],
      [get('students', 'Transfer Requests').filter((r) => r.status === 'Pending').length, `${get('students', 'Transfer Requests').filter((r) => r.status === 'Pending').length} transfer request(s) awaiting Admin decision`, '/students?tab=Transfer%20Requests', 'warn'],
      [read(get, 'audits').filter((a) => a.status !== 'Completed').length, `${read(get, 'audits').filter((a) => a.status !== 'Completed').length} audit / inspection item(s) open`, '/operations?tab=Audit%20%26%20Inspection', 'warn'],
      ...read(get, 'announcements').filter((a) => a.status === 'Active').map((a) => [1, `Announcement: ${a.title}`, '/communication?tab=Announcements', ''])
    ].filter((n) => n[0] > 0);

    const coursesActive = read(get, 'courses').filter(
      (c) => c.status === 'Active' && (!selectedCourse || c.name === selectedCourse),
    );
    const attRates = att.length
      ? Math.round((att.filter((r) => r.status !== 'Absent').length / att.length) * 100)
      : overallAttendance(get, from, to);

    return {
      total: students.length,
      active: students.filter((s) => s.status === 'Active').length,
      inactive: students.filter((s) => ['Inactive', 'Dropped'].includes(s.status)).length,
      newInPeriod: students.filter((s) => inRange(s.registrationDate, from, to)).length,
      trainers: read(get, 'trainers').length,
      courses: coursesActive.length,
      batches: batchesList.filter((b) => b.status === 'Running').length,
      attendance: attRates,
      avgScore: perf.length ? Math.round(avg(perf.map((p) => Number(p.avgScore)))) : null,
      placementPct: eligible ? Math.round((placed / eligible) * 100) : 0,
      placed, pending, collected: sum(payments.filter((p) => inRange(p.paymentDate, from, to)).map((p) => p.amount)),
      months: months.map(monthLabel),
      regs: months.map((m) => regByM[m] || 0),
      cols: months.map((m) => colByM[m] || 0),
      attLabels: byMonth ? keys.map(monthLabel) : keys.map((x) => fmt(x).slice(0, 5)),
      attSeries,
      courseData: Object.entries(byCourse).map(([label, value]) => ({ label, value })),
      perfData: ['Excellent', 'Good', 'Average', 'Poor'].map((label, i) => ({ label, value: perf.filter((p) => p.status === label).length, color: [COLORS.success, COLORS.primary, COLORS.warning, COLORS.danger][i] })),
      plcData: [
        { label: 'Placed / Joined', value: placed, color: COLORS.success },
        { label: 'Offers pending', value: plc.filter((p) => p.status === 'Offered').length, color: COLORS.warning },
        { label: 'Interviews scheduled', value: read(get, 'interviews').filter((r) => r.status === 'Scheduled').length, color: COLORS.primary },
        { label: 'Open positions', value: sum(read(get, 'jobs').filter((j) => j.status === 'Open').map((j) => j.openings)), color: COLORS.ice }
      ],
      notices
    };
  }, [ready, from, to, tick, selectedCourse]);

  const hour = now.getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const activity = ready ? api.activity(6) : [];

  if (error) return <div className="card empty">Could not load the dashboard.<br />{error}</div>;
  if (!d) return <div className="card empty"><span className="spin" />Loading…</div>;

  const primaryCards = [
    ['Total Students', d.total, `${d.newInPeriod} joined recently`, 'cap', 't1', '/students'],
    ['Running Batches', d.batches, `${d.trainers} trainers · ${d.courses} courses`, 'cal', 't3', '/courses?tab=Batch%20Management'],
    ['Attendance', d.attendance === null ? '-' : `${d.attendance}%`, 'Selected period', 'check', 't3', '/academic'],
    ['Pending Fees', inr(d.pending), `${inr(d.collected)} collected`, 'wallet', 't4', '/finance?tab=Pending%20Fees']
  ];

  const extraCards = [
    ['Active Students', d.active, 'Currently attending', 'users', 't3', '/students?status=Active'],
    ['Inactive Students', d.inactive, 'Inactive or dropped', 'users', 't4', '/students?status=Inactive'],
    ['Total Trainers', d.trainers, 'On the branch roll', 'userplus', 't2', '/trainers'],
    ['Active Courses', d.courses, 'Open for admission', 'book', 't1', '/courses'],
    ['Avg. Score', d.avgScore === null ? '-' : `${d.avgScore}%`, 'All tracked students', 'trend', 't2', '/academic?tab=Performance%20Tracking'],
    ['Placement Rate', `${d.placementPct}%`, `${d.placed} placed`, 'brief', 't1', '/reports']
  ];

  const visibleCards = showMoreStats ? [...primaryCards, ...extraCards] : primaryCards;

  return (
    <>
      <div className="head">
        <div>
          <div className="hello">{hello}, {profile.name}</div>
          <h1>{profile.branch || 'Branch'} Home</h1>
          <p className="sub">Today&apos;s summary for your branch. Tap any item to open it.</p>
        </div>
        <div className="filters" aria-label="Date filter">
          <select aria-label="Period" value={preset} onChange={(e) => choose(e.target.value)}>
            {PRESETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <DatePicker label="From date" placeholder="From" value={from} max={to || todayISO()} onChange={(v) => { setPreset('custom'); setRange([v, to]); }} />
          <span className="sub">to</span>
          <DatePicker label="To date" placeholder="To" value={to} min={from || undefined} max={todayISO()} onChange={(v) => { setPreset('custom'); setRange([from, v]); }} />
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
        <button type="button" className="link" onClick={() => setShowMoreStats((v) => !v)}>
          {showMoreStats ? 'Show fewer stats' : `Show all stats (${extraCards.length} more)`}
        </button>
      </div>

      <div className="cards">
        {visibleCards.map(([label, value, note, icon, tone, to2]) => (
          <Link key={label} to={to2} className="card stat clickable">
            <div className={`tile ${tone}`}><Icon name={icon} size={22} /></div>
            <div><small>{label}</small><b>{value}</b><em>{note}</em></div>
          </Link>
        ))}
      </div>

      {(() => {
        const health = getBranchHealthMetrics(profile.branch || 'All Branches');
        return (
          <div className="card" style={{ marginBottom: 14 }}>
            <div className="card-h">
              <div>
                <h3>Branch Health Overview</h3>
                <p>Live syllabus progress, trainer ratio &amp; pending evaluations</p>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              <div className="rounded-xl bg-[#F3F6FB] p-3">
                <small className="text-slate-500">Syllabus Completion</small>
                <div className="text-lg font-bold text-[#142B4A]">{health.courseCompletionPct}%</div>
              </div>
              <div className="rounded-xl bg-[#F3F6FB] p-3">
                <small className="text-slate-500">Pending Reviews</small>
                <div className="text-lg font-bold text-amber-700">{health.pendingEvaluations}</div>
              </div>
              <div className="rounded-xl bg-[#F3F6FB] p-3">
                <small className="text-slate-500">Trainer Workload</small>
                <div className="text-lg font-bold text-[#3478C8]">{health.studentsPerTrainer}:1 ratio</div>
              </div>
              <div className="rounded-xl bg-[#F3F6FB] p-3">
                <small className="text-slate-500">Low Attendance Alerts</small>
                <div className="text-lg font-bold text-rose-700">{health.lowAttendanceAlerts}</div>
              </div>
            </div>
          </div>
        );
      })()}

      <div style={{ marginBottom: 14 }}>
        <TaskApprovalQueue
          role="Branch Owner"
          branch={profile.branch || 'All Branches'}
          title="Branch Action & Escalation Queue"
          onNavigate={(path) => navigate(path)}
          maxItems={4}
        />
      </div>

      <div className="grid2">
        <div className="card">
          <div className="card-h"><div><h3>Needs your attention</h3><p>Action items for this branch</p></div></div>
          {d.notices.length ? d.notices.map(([, text, to2, tone], i) => (
            <Link key={i} to={to2} className="act note-row">
              <span className={`dotc ${tone}`} /><b style={{ fontSize: 14, fontWeight: 500 }}>{text}</b>
              <span><Icon name="arrow" size={16} /></span>
            </Link>
          )) : <p className="sub">All caught up — nothing needs attention right now.</p>}
        </div>

        <div className="card">
          <div className="card-h"><div><h3>Recent updates</h3><p>Latest changes in this branch</p></div></div>
          {activity.length ? activity.map((a, i) => {
            const nav = NAV.find((n) => n.id === a.module);
            return (
              <div className="act" key={i}>
                <div className="tile t1" style={{ width: 36, height: 36 }}><Icon name={nav?.icon || 'file'} size={16} /></div>
                <div><b style={{ fontSize: 13 }}>{a.text}</b><small>{nav?.name || 'Branch'}</small></div>
                <span>{fmt(a.at)}</span>
              </div>
            );
          }) : <p className="sub">No recent activity recorded yet.</p>}
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <div className="card-h"><div><h3>Attendance trend</h3><p>Students present or late</p></div><Link className="link" to="/academic">Attendance</Link></div>
          <LineChart labels={d.attLabels} series={[{ name: 'Attendance %', values: d.attSeries }]} max={100} format={(v) => `${Math.round(v)}%`} />
        </div>
        <div className="card">
          <div className="card-h"><div><h3>Fees collected</h3><p>{inr(d.collected)} in this period</p></div><Link className="link" to="/finance">Finance</Link></div>
          <BarChart width={380} labels={d.months} series={[{ name: 'Collected', values: d.cols, color: COLORS.success }]} format={(v) => (typeof v === 'number' && v >= 1000 ? `₹${k(v)}` : `₹${v}`)} />
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', margin: '12px 0' }}>
        <button type="button" className="btn btn-soft" onClick={() => setShowAllCharts((v) => !v)}>
          {showAllCharts ? 'Hide detailed charts' : 'View detailed charts (registrations, courses & placements)'}
        </button>
      </div>

      {showAllCharts && (
        <>
          <div className="grid2">
            <div className="card">
              <div className="card-h"><div><h3>New registrations</h3><p>Students registered per month</p></div><Link className="link" to="/students">Students</Link></div>
              <BarChart labels={d.months} series={[{ name: 'Registrations', values: d.regs }]} format={(v) => Math.round(v * 100) / 100} />
            </div>
            <div className="card">
              <div className="card-h"><div><h3>Students by course</h3><p>Excluding dropped students</p></div></div>
              <Donut data={d.courseData} centerLabel="students" />
            </div>
          </div>

          <div className="grid2">
            <div className="card">
              <div className="card-h"><div><h3>Academic performance</h3><p>Students by performance level</p></div></div>
              <HBars data={d.perfData} />
            </div>
            <div className="card">
              <div className="card-h"><div><h3>Placement overview</h3><p>Current pipeline</p></div></div>
              <HBars data={d.plcData} />
            </div>
          </div>
        </>
      )}

      <p className="sub" style={{ marginTop: 28, fontSize: 12 }}>
        Demo data is stored in this browser only. <button className="link" onClick={() => setAskReset(true)}>Reset demo data</button>
      </p>
      {askReset && (
        <ConfirmDialog
          title="Reset demo data?"
          confirmLabel="Reset"
          message="This removes every change you made in this browser and restores the original sample records."
          onCancel={() => setAskReset(false)}
          onConfirm={() => { api.reset(); setAskReset(false); setTick((n) => n + 1); toast('Demo data restored'); }}
        />
      )}
    </>
  );
}
