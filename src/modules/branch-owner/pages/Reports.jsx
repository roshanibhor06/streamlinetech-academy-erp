import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DatePicker from '../components/DatePicker.jsx';
import { BarChart, HBars, LineChart } from '../components/Charts.jsx';
import { useToast } from '../components/Toast.jsx';
import { api } from '../services/api.js';
import { pillClass } from '../config.js';
import { LOW_ATT, attendanceByStudent, overallAttendance, read, avg, sum } from '../data/analytics.js';
import { downloadCSV } from '../utils/csv.js';
import { fmt, inRange, monthKey, monthLabel, inr } from '../utils/dates.js';
import { COLORS } from '../styles/colors.js';

const V = (key, label, o = {}) => ({ key, label, ...o });
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const round1 = (n) => Math.round(n * 10) / 10;

// Each report returns { kpis, chart, cols, rows }. Examination data is READ from the Examination
// module (Academic Monitoring > Examinations); nothing is duplicated here.
const REPORTS = [
  {
    id: 'exam', name: 'Examination Reports', source: 'Examination module', dateField: 'examDate',
    build({ get, from, to, batchSet }) {
      const rows = read(get, 'exams').filter((e) => batchSet.has(e.batch) && inRange(e.examDate, from, to));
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
    build({ get, from, to, studentSet }) {
      const att = Object.fromEntries(attendanceByStudent(get, from, to).map((a) => [a.studentCode, a.pct]));
      const rows = read(get, 'performance').filter((p) => studentSet.has(p.studentCode)).map((p) => ({ ...p, attendance: att[p.studentCode] ?? '' })).sort((a, b) => b.avgScore - a.avgScore);
      return {
        kpis: [['Students tracked', rows.length], ['Average score', rows.length ? `${Math.round(avg(rows.map((r) => r.avgScore)))}%` : '-'], ['Top performer', rows[0]?.studentName || '-'], ['Poor performers', rows.filter((r) => r.status === 'Poor').length]],
        chart: { type: 'hbars', title: 'Average score by student', data: rows.map((r) => ({ label: r.studentName, value: r.avgScore, color: r.status === 'Poor' ? COLORS.danger : r.status === 'Average' ? COLORS.warning : COLORS.primary })), max: 100, format: (v) => `${v}%` },
        cols: [V('studentCode', 'Student ID'), V('studentName', 'Student'), V('batch', 'Batch'), V('avgScore', 'Avg. score', { suffix: '%' }), V('attendance', 'Attendance', { suffix: '%' }), V('grade', 'Grade'), V('status', 'Status')],
        rows
      };
    }
  },
  {
    id: 'attendance', name: 'Attendance Reports', dateField: 'date',
    build({ get, from, to, batchSet }) {
      const recs = read(get, 'attendance').filter((r) => batchSet.has(r.batch) && inRange(r.date, from, to));
      const batches = [...new Set(recs.map((r) => r.batch))].sort();
      const rows = batches.map((b) => {
        const x = recs.filter((r) => r.batch === b);
        const present = x.filter((r) => r.status === 'Present').length, late = x.filter((r) => r.status === 'Late').length, absent = x.filter((r) => r.status === 'Absent').length;
        return { batch: b, sessions: x.length, present, late, absent, pct: pct(present + late, x.length), status: pct(present + late, x.length) >= LOW_ATT ? 'Good' : 'Low Attendance' };
      });
      const low = attendanceByStudent(get, from, to).filter((a) => a.pct < LOW_ATT).length;
      return {
        kpis: [['Overall attendance', overallAttendance(get, from, to) === null ? '-' : `${overallAttendance(get, from, to)}%`], ['Attendance records', recs.length], ['Absences', recs.filter((r) => r.status === 'Absent').length], [`Students < ${LOW_ATT}%`, low]],
        chart: { type: 'bar', title: 'Attendance % by batch', labels: rows.map((r) => r.batch), series: [{ name: 'Attendance %', values: rows.map((r) => r.pct) }], format: (v) => `${Math.round(v)}%` },
        cols: [V('batch', 'Batch'), V('sessions', 'Records'), V('present', 'Present'), V('late', 'Late'), V('absent', 'Absent'), V('pct', 'Attendance', { suffix: '%' }), V('status', 'Status')],
        rows
      };
    }
  },
  {
    id: 'academic', name: 'Academic Reports', dateField: 'dueDate',
    build({ get, from, to, batchSet }) {
      const asg = read(get, 'assignments').filter((a) => batchSet.has(a.batch) && inRange(a.dueDate, from, to));
      const ass = read(get, 'assessments').filter((a) => batchSet.has(a.batch));
      const prj = read(get, 'projects').filter((p) => batchSet.has(p.batch));
      const batches = [...new Set([...asg.map((a) => a.batch), ...ass.map((a) => a.batch), ...prj.map((p) => p.batch)])].sort();
      const rows = batches.map((b) => {
        const a = asg.filter((x) => x.batch === b), s = ass.filter((x) => x.batch === b && x.avgScore !== ''), p = prj.filter((x) => x.batch === b);
        return { batch: b, assignments: a.length, submission: pct(sum(a.map((x) => x.submitted)), sum(a.map((x) => x.total))), assessments: s.length, assessScore: s.length ? Math.round(avg(s.map((x) => x.avgScore))) : '', projects: p.length, projectsDone: p.filter((x) => x.status === 'Completed').length };
      });
      return {
        kpis: [['Assignments', asg.length], ['Avg. submission', asg.length ? `${pct(sum(asg.map((x) => x.submitted)), sum(asg.map((x) => x.total)))}%` : '-'], ['Assessments done', ass.filter((x) => x.status === 'Completed').length], ['Projects completed', `${prj.filter((x) => x.status === 'Completed').length}/${prj.length}`]],
        chart: { type: 'bar', title: 'Submission % and assessment score by batch', labels: rows.map((r) => r.batch), series: [{ name: 'Assignment submission %', values: rows.map((r) => r.submission) }, { name: 'Assessment score %', values: rows.map((r) => Number(r.assessScore) || 0), color: COLORS.ice }], format: (v) => `${Math.round(v)}%` },
        cols: [V('batch', 'Batch'), V('assignments', 'Assignments'), V('submission', 'Submission', { suffix: '%' }), V('assessments', 'Assessments'), V('assessScore', 'Avg. score', { suffix: '%' }), V('projects', 'Projects'), V('projectsDone', 'Completed')],
        rows
      };
    }
  },
  {
    id: 'coursebatch', name: 'Course & Batch Performance', dateField: 'date',
    build({ get, from, to, course }) {
      const perf = read(get, 'performance'), att = attendanceByStudent(get, from, to), students = read(get, 'students');
      const rows = read(get, 'batches').filter((b) => !course || b.course === course).map((b) => {
        const mem = students.filter((s) => s.batch === b.name && s.status !== 'Dropped');
        const scores = perf.filter((p) => mem.some((m) => m.studentCode === p.studentCode)).map((p) => Number(p.avgScore));
        const a = att.filter((x) => x.batch === b.name);
        return { batch: b.name, course: b.course, trainer: b.trainer, students: mem.length, avgScore: scores.length ? Math.round(avg(scores)) : '', attendance: a.length ? Math.round(avg(a.map((x) => x.pct))) : '', status: b.status };
      });
      return {
        kpis: [['Batches', rows.length], ['Running', rows.filter((r) => r.status === 'Running').length], ['Students enrolled', sum(rows.map((r) => r.students))], ['Best batch', [...rows].filter((r) => r.avgScore !== '').sort((a, b) => b.avgScore - a.avgScore)[0]?.batch || '-']],
        chart: { type: 'bar', title: 'Average score and attendance by batch', labels: rows.map((r) => r.batch), series: [{ name: 'Avg. score %', values: rows.map((r) => Number(r.avgScore) || 0) }, { name: 'Attendance %', values: rows.map((r) => Number(r.attendance) || 0), color: COLORS.ice }], format: (v) => `${Math.round(v)}%` },
        cols: [V('batch', 'Batch'), V('course', 'Course'), V('trainer', 'Trainer'), V('students', 'Students'), V('avgScore', 'Avg. score', { suffix: '%' }), V('attendance', 'Attendance', { suffix: '%' }), V('status', 'Status')],
        rows
      };
    }
  },
  {
    id: 'placement', name: 'Placement Summary', dateField: 'placementDate',
    build({ get, from, to, course }) {
      const students = read(get, 'students').filter((s) => !course || s.course === course);
      const plc = read(get, 'placements').filter((p) => (!course || p.course === course) && inRange(p.placementDate, from, to));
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
  },
  {
    id: 'finance', name: 'Financial Summary', dateField: 'paymentDate',
    build({ get, from, to, course }) {
      const fees = read(get, 'fees').filter((f) => !course || f.course === course);
      const codes = new Set(fees.map((f) => f.studentCode));
      const pays = read(get, 'payments').filter((p) => p.status === 'Paid' && codes.has(p.studentCode) && inRange(p.paymentDate, from, to));
      const byM = {};
      pays.forEach((p) => { const m = monthKey(p.paymentDate); byM[m] = (byM[m] || 0) + Number(p.amount); });
      const months = Object.keys(byM).sort();
      const courses = [...new Set(fees.map((f) => f.course))].sort();
      const rows = courses.map((c) => {
        const mine = fees.filter((f) => f.course === c);
        const billed = sum(mine.map((f) => f.totalFee - (f.discount || 0))), coll = sum(mine.map((f) => f.paid));
        return { course: c, students: mine.length, billed, collected: coll, outstanding: billed - coll, rate: pct(coll, billed), overdue: mine.filter((f) => f.status === 'Overdue').length };
      });
      return {
        kpis: [['Billed', inr(sum(rows.map((r) => r.billed)))], ['Collected (all time)', inr(sum(rows.map((r) => r.collected)))], ['Outstanding', inr(sum(rows.map((r) => r.outstanding)))], ['Overdue accounts', sum(rows.map((r) => r.overdue))]],
        chart: { type: 'line', title: 'Fees collected per month (selected period)', labels: months.map(monthLabel), series: [{ name: 'Collected', values: months.map((m) => byM[m]), color: COLORS.success }], format: (v) => (v >= 1000 ? `₹${+(v / 1000).toFixed(1)}k` : `₹${v}`) },
        cols: [V('course', 'Course'), V('students', 'Students'), V('billed', 'Billed', { money: true }), V('collected', 'Collected', { money: true }), V('outstanding', 'Outstanding', { money: true }), V('rate', 'Collected %', { suffix: '%' }), V('overdue', 'Overdue')],
        rows
      };
    }
  }
];

function Chart({ c }) {
  if (c.type === 'hbars') return <HBars data={c.data} max={c.max} format={c.format} />;
  if (c.type === 'line') return <LineChart labels={c.labels} series={c.series} format={c.format} />;
  return <BarChart labels={c.labels} series={c.series} format={c.format} />;
}

export default function Reports() {
  const toast = useToast();
  const navigate = useNavigate();
  const [id, setId] = useState('performance');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [course, setCourse] = useState('');
  const report = REPORTS.find((r) => r.id === id);
  const courses = api.peek('courses', 'Course Management');

  const data = useMemo(() => {
    const get = api.peek;
    const students = read(get, 'students').filter((s) => !course || s.course === course);
    const batches = read(get, 'batches').filter((b) => !course || b.course === course);
    return report.build({ get, from, to, course, studentSet: new Set(students.map((s) => s.studentCode)), batchSet: new Set(batches.map((b) => b.name)) });
  }, [report, from, to, course]);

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
        <div><h1>Reports</h1><p className="sub">Branch reports and analytics. Examination figures are read from the Examination module.</p></div>
        <div className="head-actions">
          <button className="btn ghost" onClick={() => { window.print(); }}>Print / Save as PDF</button>
          <button className="btn" onClick={() => { downloadCSV(`${report.name}.csv`, data.cols, data.rows); toast('Report downloaded (CSV, opens in Excel)'); }}>Download CSV</button>
        </div>
      </div>

      <div className="tabs no-print" role="tablist">
        {REPORTS.map((r) => <button key={r.id} role="tab" aria-selected={r.id === id} className={r.id === id ? 'on' : ''} onClick={() => (r.id === 'exam' ? navigate('/exam') : setId(r.id))}>{r.name}{r.id === 'exam' ? ' ↗' : ''}</button>)}
      </div>

      <div className="card filters-card no-print">
        <label>From<DatePicker label="Report from date" placeholder="From" value={from} max={to || undefined} onChange={setFrom} /></label>
        <label>To<DatePicker label="Report to date" placeholder="To" value={to} min={from || undefined} onChange={setTo} /></label>
        <label>Course
          <select value={course} onChange={(e) => setCourse(e.target.value)} aria-label="Course filter">
            <option value="">All courses</option>
            {courses.map((c) => <option key={c.id}>{c.name}</option>)}
          </select>
        </label>
        {(from || to || course) && <button className="btn ghost" onClick={() => { setFrom(''); setTo(''); setCourse(''); }}>Clear filters</button>}
        <span className="sub filt-note">{report.dateField ? 'Date filter applies to ' + report.dateField.replace(/([A-Z])/g, ' $1').toLowerCase() + '.' : 'Date filter does not apply to this report.'}</span>
      </div>

      <div className="print-title"><h2>{report.name} - {api.peek('students', 'Registration & Records').length ? 'Pune Main' : 'Branch'}</h2><p>{from || to ? `Period: ${from ? fmt(from) : 'start'} to ${to ? fmt(to) : 'today'}` : 'All dates'}{course ? ` · ${course}` : ''}</p></div>

      {report.source && <div className="note">Source: <b>{report.source}</b> - read-only data, maintained outside the Branch Owner module.</div>}

      <div className="cards">
        {data.kpis.map(([l, v]) => (
          <div className="card stat" key={l}><div><small>{l}</small><b style={{ fontSize: 24 }}>{v}</b></div></div>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 22 }}>
        <div className="card-h"><div><h3>{data.chart.title}</h3></div></div>
        <Chart c={data.chart} />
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
