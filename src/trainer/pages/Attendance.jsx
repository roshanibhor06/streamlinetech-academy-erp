import { useState } from 'react';
import { CalendarCheck, CheckCircle2 } from 'lucide-react';
import { ATTENDANCE as INITIAL_ATTENDANCE } from '../data/attendance';
import { COURSES } from '../data/courses';
import StatusPill from '../components/StatusPill';

const STATUS_TO_PILL = {
  Present: 'Active',
  Late: 'Pending',
  Absent: 'Inactive',
};

const PILL_TO_LABEL = {
  Active: 'Present',
  Pending: 'Late',
  Inactive: 'Absent',
};

const SEED_RECORDS = [
  {
    id: 'AT-24090',
    name: 'Rohan Deshmukh',
    batch: 'Full Stack Batch FS-24',
    date: '19 Dec 2026',
    status: 'Active',
    note: 'Present',
  },
  ...INITIAL_ATTENDANCE,
];

export default function Attendance() {
  const [records, setRecords] = useState(SEED_RECORDS);
  const [selectedBatch, setSelectedBatch] = useState(COURSES[0].name);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [toast, setToast] = useState('');

  const batchRecords = records.filter((r) => r.batch === selectedBatch);
  const presentCount = batchRecords.filter((r) => r.status === 'Active').length;
  const lateCount = batchRecords.filter((r) => r.status === 'Pending').length;
  const absentCount = batchRecords.filter((r) => r.status === 'Inactive').length;
  const attendancePct = batchRecords.length
    ? Math.round(((presentCount + lateCount) / batchRecords.length) * 100)
    : 0;

  const markStatus = (recordId, attendanceLabel) => {
    setRecords((prev) =>
      prev.map((r) =>
        r.id === recordId
          ? {
              ...r,
              date: selectedDate,
              status: STATUS_TO_PILL[attendanceLabel],
              note: attendanceLabel,
            }
          : r,
      ),
    );
    setToast(`Updated attendance to ${attendanceLabel}.`);
  };

  const updateNote = (recordId, note) => {
    setRecords((prev) => prev.map((r) => (r.id === recordId ? { ...r, note } : r)));
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Batch Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8EC5F5]/30 text-[#142B4A]">
            <CalendarCheck className="h-4 w-4" />
          </span>
          <div>
            <label
              htmlFor="trainer-attendance-batch"
              className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500"
            >
              Select Batch
            </label>
            <select
              id="trainer-attendance-batch"
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
              className="mt-0.5 rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-1.5 text-sm font-bold text-[#142B4A]"
            >
              {COURSES.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.course})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="trainer-attendance-date"
            className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500"
          >
            Session Date
          </label>
          <input
            id="trainer-attendance-date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="mt-0.5 rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-1.5 text-xs font-semibold text-[#142B4A]"
          />
        </div>
      </div>

      {/* Batch Attendance Summary */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Batch Attendance %</p>
          <p className="mt-1 text-2xl font-bold text-[#3478C8]">{attendancePct}%</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Present</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{presentCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Late</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{lateCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Absent</p>
          <p className="mt-1 text-2xl font-bold text-rose-600">{absentCount}</p>
        </div>
      </div>

      {/* Batch Attendance Marking & Records Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-sm font-bold text-[#142B4A]">
            {selectedBatch} — Student Attendance Roster ({batchRecords.length})
          </h3>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Live Batch Sync
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F3F6FB] text-xs font-semibold uppercase text-[#142B4A]">
                <th className="px-4 py-3">Ref ID</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Current Status</th>
                <th className="px-4 py-3">Mark Attendance</th>
                <th className="px-4 py-3">Remark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batchRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                    No attendance roster records found for {selectedBatch}.
                  </td>
                </tr>
              ) : (
                batchRecords.map((r) => {
                  const currentLabel = PILL_TO_LABEL[r.status] || 'Present';
                  return (
                    <tr key={r.id} className="hover:bg-[#8EC5F5]/10">
                      <td className="px-4 py-3 text-xs font-semibold text-slate-500">{r.id}</td>
                      <td className="px-4 py-3 font-semibold text-[#142B4A]">{r.name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{r.date}</td>
                      <td className="px-4 py-3">
                        <StatusPill status={r.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {['Present', 'Late', 'Absent'].map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => markStatus(r.id, opt)}
                              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                currentLabel === opt
                                  ? opt === 'Present'
                                    ? 'bg-emerald-600 text-white'
                                    : opt === 'Late'
                                      ? 'bg-amber-500 text-white'
                                      : 'bg-rose-600 text-white'
                                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={r.note}
                          onChange={(e) => updateNote(r.id, e.target.value)}
                          className="w-40 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-[#142B4A]"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
