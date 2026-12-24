import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DatePicker from '../components/DatePicker.jsx';
import { BarChart, Donut, HBars, LineChart } from '../components/Charts.jsx';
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

const PERF_CATEGORY_COLORS = {
  Excellent: COLORS.success,
  Good: COLORS.primary,
  Average: COLORS.warning,
  Poor: COLORS.danger,
};

// Each report returns { kpis, chart, cols, rows }. Examination data is READ from the Examination
// module (Academic Monitoring > Examinations); nothing is duplicated here.
const REPORTS = [
  {
    id: 'exam', name: 'Examination Reports', source: 'Examination module', dateField: 'examDate',
    build({ get, from, to, batchSet, batch }) {
      const rows = read(get, 'exams').filter((e) => batchSet.has(e.batch) && (!batch || e.batch === batch) && inRange(e.examDate, from, to));
      const done = rows.filter((e) => e.status === 'Completed');
      return {
        kpis: [['Exams held', done.length], ['Upcoming', rows.length - done.length], ['Avg. pass rate', done.length ? `${Math.round(avg(done.map((e) => e.passPct)))}%` : '-'], ['Avg. marks', done.length ? `${Math.round(avg(done.map((e) => pct(e.avgMarks, e.maxMarks))))}%` : '-']],
        chart: { type: 'bar', title: 'Average marks % per exam', labels: done.map((e) => e.title.slice(0, 14)), series: [{ name: 'Avg marks %', values: done.map((e) => pct(e.avgMarks, e.maxMarks)) }, { name: 'Pass rate %', values: done.map((e) => e.passPct), color: COLORS.ice }], format: (v) => `${Math.round(v)}%` },
        cols: [V('reference', 'Reference'), V('title', 'Exam'), V('batch', 'Batch'), V('examDate', 'Date', { type: 'date' }), V('maxMarks', 'Max marks'), V('avgMarks', 'Avg marks'), V('passPct', 'Pass rate', { suffix: '%' }), V('status', 'Status')],
        rows
      };
    }
  },
  {
    id: 'performance', name: 'Student Performance',
    build({ get, from, to, studentSet, batch }) {
      const att = Object.fromEntries(attendanceByStudent(get, from, to).map((a) => [a.studentCode, a.pct]));
      const rows = read(get, 'performance')
        .filter((p) => studentSet.has(p.studentCode) && (!batch || p.batch === batch))
        .map((p) => ({ ...p, attendance: att[p.studentCode] ?? '' }))
        .sort((a, b) => Number(b.avgScore || 0) - Number(a.avgScore || 0));
      const validScores = rows
        .map((r) => Number(r.avgScore))
        .filter((v) => Number.isFinite(v) && v >= 0);
      const overallPct = validScores.length ? Math.round(avg(validScores)) : null;
      const statusCounts = rows.reduce((acc, r) => {
        if (r.status) acc[r.status] = (acc[r.status] || 0) + 1;
        return acc;
      }, {});
      const segments = Object.entries(statusCounts).map(([label, value]) => ({
        label,
        value,
        color: PERF_CATEGORY_COLORS[label],
      }));
      return {
        kpis: [['Students tracked', rows.length], ['Overall performance', overallPct !== null ? `${overallPct}%` : '-'], ['Top performer', rows[0]?.studentName || '-'], ['Poor performers', rows.filter((r) => r.status === 'Poor').length]],
        chart: {
          type: 'donut',
          title: 'Overall student performance',
          data: segments,
          centerValue: overallPct !== null ? `${overallPct}%` : '—',
          centerLabel: 'Overall score',
          emptyText: 'Performance data not available.',
        },
        secondaryChart: rows.length
          ? {
              type: 'hbars',
              title: 'Average score by student',
              data: rows.slice(0, 12).map((r) => ({
                label: r.studentName,
                value: Number(r.avgScore) || 0,
                color: r.status === 'Poor' ? COLORS.danger : r.status === 'Average' ? COLORS.warning : COLORS.primary,
              })),
              max: 100,
              format: (v) => `${v}%`,
            }
          : null,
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
          .filter((p) => memCodes.has(p.studentCode) && Number.isFinite(Number(p.avgScore)))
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
      const studentRows = perf
        .filter((p) =>
          branchStudents.some(
            (s) => s.studentCode === p.studentCode && (!batch || p.batch === batch || s.batch === batch),
          ),
        )
        .sort((a, b) => Number(b.avgScore || 0) - Number(a.avgScore || 0));
      const batchScores = studentRows.map((p) => Number(p.avgScore)).filter((v) => Number.isFinite(v));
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
        secondaryChart: studentRows.length
          ? {
              type: 'hbars',
              title: batch ? `Student academic performance · ${batch}` : 'Student academic performance',
              data: studentRows.slice(0, 10).map((r) => ({
                label: `${r.studentName} (${r.batch})`,
                value: Number(r.avgScore) || 0,
                color: PERF_CATEGORY_COLORS[r.status] || COLORS.primary,
              })),
              max: 100,
              format: (v) => `${v}%`,
            }
          : null,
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
      const studentCodes = new Set(students.map((s) => s.studentCode));
      const plc = read(get, 'placements').filter((p) => studentCodes.has(p.studentCode) && (!course || p.course === course) && inRange(p.placementDate, from, to));
      const itv = read(get, 'interviews');
      const courses = [...new Set(students.map((s) => s.course))].sort();
      const rows = courses.map((c) => {
        const elig = students.filter((s) => s.course === c && ['Active', 'Completed'].includes(s.status));
        const mine = plc.filter((p) => p.course === c);
        const placed = mine.filter((p) => ['Placed', 'Joined'].includes(p.status));
        return { course: c, eligible: elig.length, interviews: itv.filter((i) => elig.some((e) => e.studentCode === i.studentCode)).length, offers: mine.filter((p) => p.status === 'Offered').length, placed: placed.length, avgPackage: placed.length ? Math.round(avg(placed.map((p) => p.package))) : '', rate: pct(placed.length, elig.length) };
      });
      const placed = plc.filter((p) => ['Placed', 'Joined'].includes(p.status));
      return {
        kpis: [['Placed', placed.length], ['Offers pending', plc.filter((p) => p.status === 'Offered').length], ['Avg. package', placed.length ? inr(Math.round(avg(placed.map((p) => p.package)))) : '-'], ['Highest package', placed.length ? inr(Math.max(...placed.map((p) => p.package))) : '-']],
        chart: { type: 'bar', title: 'Placement rate % by course', labels: rows.map((r) => r.course.slice(0, 16)), series: [{ name: 'Placement %', values: rows.map((r) => r.rate), color: COLORS.success }], format: (v) => `${Math.round(v)}%` },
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
  if (c.type === 'hbars') return <HBars data={c.data} max={c.max} format={c.format} />;
  if (c.type === 'line') return <LineChart labels={c.labels} series={c.series} format={c.format} />;
  return <BarChart labels={c.labels} series={c.series} format={c.format} />;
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
        <button type="button" className="btn ghost" onClick={() => navigate('/exam')} style={{ marginLeft: 'auto' }}>
          Exam Portal ↗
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

      {data.secondaryChart ? (
        <div className="grid2" style={{ marginBottom: 22 }}>
          <div className="card">
            <div className="card-h"><div><h3>{data.chart.title}</h3></div></div>
            <Chart c={data.chart} />
          </div>
          <div className="card">
            <div className="card-h"><div><h3>{data.secondaryChart.title}</h3></div></div>
            <Chart c={data.secondaryChart} />
          </div>
        </div>
      ) : (
        <div className="card" style={{ marginBottom: 22 }}>
          <div className="card-h"><div><h3>{data.chart.title}</h3></div></div>
          <Chart c={data.chart} />
        </div>
      )}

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
