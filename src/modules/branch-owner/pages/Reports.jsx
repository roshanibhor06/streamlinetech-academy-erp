import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DatePicker from '../components/DatePicker.jsx';
import { BarChart, Donut, LineChart } from '../components/Charts.jsx';
import { useToast } from '../components/Toast.jsx';
import { useOwner } from '../components/OwnerContext.jsx';
import { useProfile } from '../components/ProfileContext.jsx';
import { api } from '../services/api.js';
import { pillClass } from '../config.js';
import { attendanceByStudent, read, avg, sum } from '../data/analytics.js';
import { downloadCSV } from '../utils/csv.js';
import { fmt, inRange, inr } from '../utils/dates.js';
import { COLORS } from '../styles/colors.js';
import Icon from '../components/Icon.jsx';
import { tabIcon } from '../utils/tabIcons.js';

const V = (key, label, o = {}) => ({ key, label, ...o });
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

const BRANCH_CODE_MAP = {
  pune: 'PUN',
  nashik: 'NSK',
  bangalore: 'BLR',
  mumbai: 'MUM',
  'mumbai central': 'MUM',
  nagpur: 'NGP',
  kolhapur: 'KOL',
};

function getAssignedBranchMeta(profileBranch) {
  const branchName = String(profileBranch || 'Pune').replace(/\s+Main$/i, '').trim() || 'Pune';
  const branchCode =
    BRANCH_CODE_MAP[branchName.toLowerCase()] || branchName.slice(0, 3).toUpperCase();
  return { branchName, branchCode };
}

function belongsToAssignedBranch(row, prefix, codeKey, branchName, branchCode) {
  if (!row) return false;
  const codeMatch = String(row[codeKey] || '').match(new RegExp(`^${prefix}-([A-Z0-9]+)-`, 'i'));
  if (codeMatch) return codeMatch[1].toUpperCase() === branchCode;
  const assigned = row.branch || row.branchName || row.branchCode;
  return assigned
    ? [assigned]
        .flat()
        .some(
          (value) =>
            String(value).toUpperCase() === branchCode ||
            String(value).toUpperCase() === branchName.toUpperCase(),
        )
    : false;
}

const PERF_CATEGORY_ORDER = ['Excellent', 'Good', 'Average', 'Poor'];

const PERF_CATEGORY_COLORS = {
  Excellent: COLORS.success,
  Good: COLORS.primary,
  Average: COLORS.warning,
  Poor: COLORS.danger,
};

function hasValidScore(raw) {
  if (raw === '' || raw === null || raw === undefined) return false;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n <= 100;
}

function rankTopPerformers(rows, limit = 5) {
  const valid = [];
  const seen = new Set();
  for (const r of rows) {
    if (!hasValidScore(r.avgScore) || seen.has(r.studentCode)) continue;
    seen.add(r.studentCode);
    valid.push({
      studentCode: r.studentCode,
      studentName: r.studentName,
      score: Number(r.avgScore),
    });
  }
  valid.sort((a, b) => b.score - a.score || String(a.studentName).localeCompare(String(b.studentName)));

  let currentRank = 0;
  let prevScore = null;
  const ranked = valid.map((item, idx) => {
    if (prevScore === null || item.score !== prevScore) {
      currentRank = idx + 1;
      prevScore = item.score;
    }
    return { ...item, rank: currentRank };
  });
  return ranked.slice(0, limit);
}

// Each report returns { kpis, chart, cols, rows }. Examination data is READ from the Examination
// module (Academic Monitoring > Examinations); nothing is duplicated here.
const REPORTS = [
  {
    id: 'performance', name: 'Student Performance',
    build({ get, from, to, studentSet, batch }) {
      const att = Object.fromEntries(attendanceByStudent(get, from, to).map((a) => [a.studentCode, a.pct]));
      const rows = read(get, 'performance')
        .filter((p) => studentSet.has(p.studentCode) && (!batch || p.batch === batch))
        .map((p) => ({ ...p, attendance: att[p.studentCode] ?? '' }))
        .sort((a, b) => {
          const sa = hasValidScore(a.avgScore) ? Number(a.avgScore) : -1;
          const sb = hasValidScore(b.avgScore) ? Number(b.avgScore) : -1;
          return sb - sa;
        });
      const validScores = rows.filter((r) => hasValidScore(r.avgScore)).map((r) => Number(r.avgScore));
      const overallPct = validScores.length ? Math.round(avg(validScores)) : null;
      const statusCounts = rows.reduce((acc, r) => {
        if (r.status) acc[r.status] = (acc[r.status] || 0) + 1;
        return acc;
      }, {});
      const orderedKeys = [
        ...PERF_CATEGORY_ORDER.filter((k) => statusCounts[k] > 0),
        ...Object.keys(statusCounts).filter((k) => !PERF_CATEGORY_ORDER.includes(k) && statusCounts[k] > 0),
      ];
      const segments = orderedKeys.map((label) => ({
        label,
        value: statusCounts[label],
        color: PERF_CATEGORY_COLORS[label],
      }));
      const topPerformers = rankTopPerformers(rows);
      return {
        kpis: [
          ['Students tracked', rows.length],
          ['Overall performance', overallPct !== null ? `${overallPct}%` : '-'],
          ['Top performer', topPerformers[0]?.studentName || '-'],
          ['Poor performers', rows.filter((r) => r.status === 'Poor').length],
        ],
        chart: {
          type: 'donut',
          title: 'Overall student performance',
          data: segments,
          centerValue: overallPct !== null ? `${overallPct}%` : '—',
          centerLabel: 'Overall score',
          emptyText: 'Performance data not available.',
        },
        topPerformers: {
          title: 'Top Performers',
          items: topPerformers,
        },
        cols: [V('studentCode', 'Student ID'), V('studentName', 'Student'), V('batch', 'Batch'), V('avgScore', 'Avg. score', { suffix: '%' }), V('attendance', 'Attendance', { suffix: '%' }), V('grade', 'Grade'), V('status', 'Status')],
        rows
      };
    }
  },
  {
    id: 'academic', name: 'Academic Reports', dateField: 'dueDate',
    build({ get, from, to, batchSet, batch, branchBatches, branchStudents, course }) {
      const targetBatches = branchBatches.filter((b) => (!course || b.course === course) && (!batch || b.name === batch));
      const asg = read(get, 'assignments').filter((a) => batchSet.has(a.batch) && (!batch || a.batch === batch) && inRange(a.dueDate, from, to));
      const prj = read(get, 'projects').filter((p) => batchSet.has(p.batch) && (!batch || p.batch === batch));
      const perf = read(get, 'performance');
      const rows = targetBatches.map((b) => {
        const mem = branchStudents.filter((s) => s.batch === b.name && s.status !== 'Dropped');
        const memCodes = new Set(mem.map((m) => m.studentCode));
        const bPerf = perf
          .filter((p) => memCodes.has(p.studentCode) && hasValidScore(p.avgScore))
          .map((p) => Number(p.avgScore));
        const a = asg.filter((x) => x.batch === b.name);
        const p = prj.filter((x) => x.batch === b.name);
        return {
          batch: b.name,
          course: b.course,
          trainer: b.trainer || '-',
          students: mem.length,
          avgScore: bPerf.length ? Math.round(avg(bPerf)) : '',
          assignments: a.length,
          submission: a.length ? pct(sum(a.map((x) => x.submitted)), sum(a.map((x) => x.total))) : '',
          projects: p.length,
          projectsDone: p.filter((x) => x.status === 'Completed').length,
        };
      });
      const targetCodes = new Set(
        branchStudents
          .filter((s) => targetBatches.some((b) => b.name === s.batch) && s.status !== 'Dropped')
          .map((s) => s.studentCode),
      );
      const batchScores = perf
        .filter((p) => targetCodes.has(p.studentCode) && hasValidScore(p.avgScore))
        .map((p) => Number(p.avgScore));
      return {
        kpis: [
          [batch ? 'Enrolled students' : 'Batches', batch ? sum(rows.map((r) => r.students)) : rows.length],
          ['Batch avg. score', batchScores.length ? `${Math.round(avg(batchScores))}%` : '-'],
          ['Assignments', asg.length],
          ['Avg. submission', asg.length ? `${pct(sum(asg.map((x) => x.submitted)), sum(asg.map((x) => x.total)))}%` : '-'],
        ],
        chart: {
          type: 'bar',
          title: batch ? `Academic summary · ${batch}` : 'Batch-wise score & assignment submission %',
          labels: rows.map((r) => r.batch),
          series: [
            { name: 'Avg. score %', values: rows.map((r) => Number(r.avgScore) || 0) },
            { name: 'Assignment submission %', values: rows.map((r) => Number(r.submission) || 0), color: COLORS.ice },
          ],
          format: (v) => `${Math.round(v)}%`,
        },
        batchSummary: {
          title: batch ? `Batch delivery · ${batch}` : 'Batch progress summary',
          items: rows.map((r) => ({
            batch: r.batch,
            course: r.course,
            submission: r.submission === '' ? null : Number(r.submission),
            assignments: r.assignments,
            projectsDone: r.projectsDone,
            projects: r.projects,
          })),
        },
        cols: [
          V('batch', 'Batch'),
          V('course', 'Course'),
          V('trainer', 'Trainer'),
          V('students', 'Students'),
          V('avgScore', 'Avg. score', { suffix: '%' }),
          V('assignments', 'Assignments'),
          V('submission', 'Submission', { suffix: '%' }),
          V('projects', 'Projects'),
          V('projectsDone', 'Completed'),
        ],
        rows
      };
    }
  },
  {
    id: 'placement', name: 'Placement Summary', dateField: 'placementDate',
    build({ get, from, to, course, branchStudents }) {
      const students = branchStudents.filter((s) => !course || s.course === course);
      const eligMap = new Map();
      for (const s of students) {
        if (['Active', 'Completed'].includes(s.status) && s.studentCode && !eligMap.has(s.studentCode)) {
          eligMap.set(s.studentCode, s);
        }
      }
      const eligStudents = Array.from(eligMap.values());
      const eligCodes = new Set(eligStudents.map((s) => s.studentCode));

      const plc = read(get, 'placements').filter(
        (p) => eligCodes.has(p.studentCode) && (!course || p.course === course) && inRange(p.placementDate, from, to),
      );
      const itv = read(get, 'interviews').filter(
        (i) => eligCodes.has(i.studentCode) && (!from && !to || inRange(i.interviewDate, from, to)),
      );
      const recs = (get('development', 'Candidate Recommendation') || []).filter(
        (r) => eligCodes.has(r.studentCode) && (!from && !to || inRange(r.recommendedOn, from, to)),
      );

      const placedCodes = new Set(
        plc.filter((p) => ['Placed', 'Joined'].includes(p.status)).map((p) => p.studentCode),
      );
      const offeredCodes = new Set(
        plc.filter((p) => p.status === 'Offered').map((p) => p.studentCode),
      );
      const interviewCodes = new Set(
        itv.filter((i) => ['Scheduled', 'Cleared'].includes(i.status)).map((i) => i.studentCode),
      );
      const recCodes = new Set(
        recs.filter((r) => ['Recommended', 'Shortlisted'].includes(r.status)).map((r) => r.studentCode),
      );

      let placedCount = 0;
      let inProgressCount = 0;
      let notPlacedCount = 0;
      for (const code of eligCodes) {
        if (placedCodes.has(code)) {
          placedCount += 1;
        } else if (offeredCodes.has(code) || interviewCodes.has(code) || recCodes.has(code)) {
          inProgressCount += 1;
        } else {
          notPlacedCount += 1;
        }
      }

      const placementSegments = [
        { label: 'Placed', value: placedCount, color: COLORS.success },
        { label: 'In Progress', value: inProgressCount, color: COLORS.primary },
        { label: 'Not Placed', value: notPlacedCount, color: COLORS.ice },
      ].filter((seg) => seg.value > 0);

      const courses = [...new Set(eligStudents.map((s) => s.course))].sort();
      const rows = courses.map((c) => {
        const elig = eligStudents.filter((s) => s.course === c);
        const cCodes = new Set(elig.map((e) => e.studentCode));
        const mine = plc.filter((p) => p.course === c);
        const cPlacedRecords = mine.filter((p) => ['Placed', 'Joined'].includes(p.status));
        const cPlacedStudents = new Set(cPlacedRecords.map((p) => p.studentCode));
        const cOfferedStudents = new Set(
          mine.filter((p) => p.status === 'Offered' && !cPlacedStudents.has(p.studentCode)).map((p) => p.studentCode),
        );
        return {
          course: c,
          eligible: elig.length,
          interviews: itv.filter((i) => cCodes.has(i.studentCode)).length,
          offers: cOfferedStudents.size,
          placed: cPlacedStudents.size,
          avgPackage: cPlacedRecords.length ? Math.round(avg(cPlacedRecords.map((p) => Number(p.package)))) : '',
          rate: pct(cPlacedStudents.size, elig.length),
        };
      });
      const placedRecords = plc.filter((p) => ['Placed', 'Joined'].includes(p.status));
      return {
        kpis: [
          ['Placed students', placedCount],
          ['In progress', inProgressCount],
          ['Avg. package', placedRecords.length ? inr(Math.round(avg(placedRecords.map((p) => Number(p.package))))) : '-'],
          ['Highest package', placedRecords.length ? inr(Math.max(...placedRecords.map((p) => Number(p.package)))) : '-'],
        ],
        chart: {
          type: 'donut',
          title: 'Placement summary',
          data: placementSegments,
          centerValue: eligStudents.length,
          centerLabel: 'Eligible students',
          emptyText: 'Placement data not available.',
        },
        placementSummary: {
          title: 'Course-wise placement',
          items: rows.map((r) => ({
            course: r.course,
            placed: r.placed,
            eligible: r.eligible,
            offers: r.offers,
            rate: Number(r.rate) || 0,
          })),
        },
        cols: [V('course', 'Course'), V('eligible', 'Eligible'), V('interviews', 'Interviews'), V('offers', 'Offers'), V('placed', 'Placed'), V('avgPackage', 'Avg. package', { money: true }), V('rate', 'Placement rate', { suffix: '%' })],
        rows
      };
    }
  }
];

function Chart({ c }) {
  if (c.type === 'donut') {
    return (
      <Donut
        data={c.data}
        centerValue={c.centerValue}
        centerLabel={c.centerLabel}
        emptyText={c.emptyText}
      />
    );
  }
  if (c.type === 'line') return <LineChart labels={c.labels} series={c.series} format={c.format} />;
  return <BarChart labels={c.labels} series={c.series} height={c.height} format={c.format} />;
}

function TopPerformersCard({ title, items }) {
  return (
    <div className="card">
      <div className="card-h">
        <div><h3>{title}</h3></div>
      </div>
      {items?.length ? (
        <ul className="top-performers">
          {items.map((item) => (
            <li key={item.studentCode} className={`tp-row ${item.rank === 1 ? 'is-top' : ''}`}>
              <span className="tp-rank">{item.rank}</span>
              <span className="tp-name">{item.studentName}</span>
              <span className="tp-score">{item.score}%</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="sub chart-empty">Top performers data not available.</p>
      )}
    </div>
  );
}

function BatchSummaryCard({ title, items }) {
  return (
    <div className="card">
      <div className="card-h">
        <div><h3>{title}</h3></div>
      </div>
      {items?.length ? (
        <ul className="batch-summary-list">
          {items.map((item) => (
            <li key={item.batch} className="bs-item">
              <div className="bs-head">
                <b>{item.batch}</b>
                <span className="tp-score">
                  {item.submission !== null ? `${item.submission}% submitted` : 'No assignments'}
                </span>
              </div>
              <div className="bs-bar">
                <span style={{ width: `${Math.min(100, item.submission ?? 0)}%` }} />
              </div>
              <div className="bs-meta">
                {item.course} · {item.assignments} assignment{item.assignments === 1 ? '' : 's'} · {item.projectsDone}/{item.projects} projects done
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="sub chart-empty">No batch progress data available.</p>
      )}
    </div>
  );
}

function PlacementBreakdownCard({ title, items }) {
  return (
    <div className="card">
      <div className="card-h">
        <div><h3>{title}</h3></div>
      </div>
      {items?.length ? (
        <ul className="batch-summary-list">
          {items.map((item) => (
            <li key={item.course} className="bs-item">
              <div className="bs-head">
                <b>{item.course}</b>
                <span className="tp-score">{item.placed}/{item.eligible} placed ({item.rate}%)</span>
              </div>
              <div className="bs-bar">
                <span style={{ width: `${Math.min(100, item.rate)}%`, backgroundColor: COLORS.success }} />
              </div>
              <div className="bs-meta">
                {item.offers ? `${item.offers} pending offer${item.offers === 1 ? '' : 's'}` : 'No pending offers'}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="sub chart-empty">No course placement data available.</p>
      )}
    </div>
  );
}

export default function Reports() {
  const toast = useToast();
  const navigate = useNavigate();
  const { profile } = useProfile();
  const { selectedCourse, setSelectedCourse } = useOwner();
  const [id, setId] = useState('performance');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [batch, setBatch] = useState('');
  const course = selectedCourse || '';
  const setCourse = (val) => (setSelectedCourse ? setSelectedCourse(val) : null);
  const report = REPORTS.find((r) => r.id === id);
  const courses = api.peek('courses', 'Course Management');

  const { branchBatches, data } = useMemo(() => {
    const get = api.peek;
    const { branchName, branchCode } = getAssignedBranchMeta(profile?.branch);
    const branchStudentsAll = read(get, 'students').filter((s) =>
      belongsToAssignedBranch(s, 'ST', 'studentCode', branchName, branchCode),
    );
    const branchBatchesAll = read(get, 'batches').filter((b) =>
      belongsToAssignedBranch(b, 'BAT', 'batchCode', branchName, branchCode),
    );
    const visibleBatches = branchBatchesAll.filter((b) => !course || b.course === course);
    const activeBatch = visibleBatches.some((b) => b.name === batch) ? batch : '';
    const students = branchStudentsAll.filter((s) => (!course || s.course === course) && (!activeBatch || s.batch === activeBatch));
    return {
      branchBatches: visibleBatches,
      data: report.build({
        get,
        from,
        to,
        course,
        batch: activeBatch,
        branchBatches: branchBatchesAll,
        branchStudents: branchStudentsAll,
        studentSet: new Set(students.map((s) => s.studentCode)),
        batchSet: new Set(visibleBatches.map((b) => b.name)),
      }),
    };
  }, [report, from, to, course, batch, profile?.branch]);

  const cell = (c, r) => {
    const v = r[c.key];
    if (c.key === 'status') return <span className={`pill ${pillClass(v)}`}>{v}</span>;
    if (v === '' || v === undefined) return <span className="muted">—</span>;
    if (c.type === 'date') return fmt(v);
    if (c.money) return inr(v);
    if (c.suffix) return `${v}${c.suffix}`;
    return v;
  };

  return (
    <>
      <div className="head no-print">
        <div><h1>Reports</h1></div>
        <div className="head-actions">
          <button className="btn ghost" onClick={() => { window.print(); }}>Print / PDF</button>
          <button className="btn" onClick={() => { downloadCSV(`${report.name}.csv`, data.cols, data.rows); toast('CSV exported'); }}>Export CSV</button>
        </div>
      </div>

      <div className="tabs tabs-no-scrollbar no-print" role="tablist">
        {REPORTS.map((r) => (
          <button key={r.id} role="tab" aria-selected={r.id === id} className={r.id === id ? 'on' : ''} onClick={() => setId(r.id)}>
            <Icon name={tabIcon(r.name)} size={16} />
            <span>{r.name}</span>
          </button>
        ))}
        <button type="button" onClick={() => navigate('/exam')}>
          <Icon name={tabIcon('Examination Reports')} size={16} />
          <span>Examination Reports</span>
        </button>
      </div>

      <div className="card filters-card no-print">
        <label>From<DatePicker label="Report from date" placeholder="From" value={from} max={to || undefined} onChange={setFrom} /></label>
        <label>To<DatePicker label="Report to date" placeholder="To" value={to} min={from || undefined} onChange={setTo} /></label>
        <label>Course
          <select value={course} onChange={(e) => { setCourse(e.target.value); setBatch(''); }} aria-label="Course filter">
            <option value="">All courses</option>
            {courses.map((c) => <option key={c.id}>{c.name}</option>)}
          </select>
        </label>
        {report.id !== 'placement' && (
          <label>Batch
            <select value={batch} onChange={(e) => setBatch(e.target.value)} aria-label="Batch filter">
              <option value="">All branch batches</option>
              {branchBatches.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
            </select>
          </label>
        )}
        {(from || to || course || batch) && <button className="btn ghost" onClick={() => { setFrom(''); setTo(''); setCourse(''); setBatch(''); }}>Clear</button>}
      </div>

      <div className="print-title"><h2>{report.name} - {profile?.branch || 'Branch'}</h2><p>{from || to ? `Period: ${from ? fmt(from) : 'start'} to ${to ? fmt(to) : 'today'}` : 'All dates'}{course ? ` · ${course}` : ''}{batch ? ` · ${batch}` : ''}</p></div>

      {report.source && <div className="note">Read-only summary from {report.source}.</div>}

      <div className="cards">
        {data.kpis.map(([l, v]) => (
          <div className="card stat" key={l}><div><small>{l}</small><b style={{ fontSize: 24 }}>{v}</b></div></div>
        ))}
      </div>

      <div className="report-grid2">
        <div className="card report-chart-card">
          <div className="card-h"><div><h3>{data.chart.title}</h3></div></div>
          <Chart c={data.chart} />
        </div>
        {data.topPerformers && (
          <TopPerformersCard title={data.topPerformers.title} items={data.topPerformers.items} />
        )}
        {data.batchSummary && (
          <BatchSummaryCard title={data.batchSummary.title} items={data.batchSummary.items} />
        )}
        {data.placementSummary && (
          <PlacementBreakdownCard title={data.placementSummary.title} items={data.placementSummary.items} />
        )}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="tw">
          <table>
            <thead><tr>{data.cols.map((c) => <th key={c.key}>{c.label.toUpperCase()}</th>)}</tr></thead>
            <tbody>
              {data.rows.length ? data.rows.map((r, i) => (
                <tr key={i}>{data.cols.map((c, j) => <td key={c.key} className={j === 0 ? 'ref' : j === 1 ? 'nm' : ''}>{j === 1 ? <b>{cell(c, r)}</b> : cell(c, r)}</td>)}</tr>
              )) : <tr><td className="empty" colSpan={data.cols.length}>No data for the selected filters.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="foot"><span>{data.rows.length} row{data.rows.length === 1 ? '' : 's'}</span></div>
      </div>
    </>
  );
}
