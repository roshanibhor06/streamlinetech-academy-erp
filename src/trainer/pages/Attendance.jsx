import React, { useState } from 'react';
import {
  Search,
  Eye,
  Pencil,
  CheckCircle2,
  Clock,
  UserX,
  CalendarCheck,
} from 'lucide-react';
import StatusPill from '../components/StatusPill';
import FormModal from '../components/FormModal';
import { ATTENDANCE } from '../data/attendance';

const ATTENDANCE_OPTIONS = [
  { label: 'Present', status: 'Active' },
  { label: 'Late', status: 'Pending' },
  { label: 'Absent', status: 'Inactive' },
];

const NOTE_BY_STATUS = {
  Active: 'Present',
  Pending: 'Late entry',
  Inactive: 'Absent',
};

const EMPTY_FORM = {
  name: '',
  batch: '',
  attendance: 'Present',
  note: '',
};

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-400';

const todayLabel = () =>
  new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

export default function Attendance() {
  const [records, setRecords] = useState(ATTENDANCE);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const rows = records.filter((a) =>
    a.name.toLowerCase().includes(search.toLowerCase())
  );

  const summary = [
    {
      label: 'Present today',
      value: records.filter((a) => a.status === 'Active').length,
      icon: CheckCircle2,
    },
    {
      label: 'Late entries',
      value: records.filter((a) => a.status === 'Pending').length,
      icon: Clock,
    },
    {
      label: 'Absent',
      value: records.filter((a) => a.status === 'Inactive').length,
      icon: UserX,
    },
  ];

  const labelFromStatus = (status) =>
    ATTENDANCE_OPTIONS.find((o) => o.status === status)?.label || 'Present';

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setModal({ mode: 'add' });
  };

  const openEdit = (record) => {
    setForm({
      name: record.name,
      batch: record.batch,
      attendance: labelFromStatus(record.status),
      note: record.note,
    });
    setModal({ mode: 'edit', record });
  };

  const openView = (record) => setModal({ mode: 'view', record });
  const closeModal = () => setModal(null);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    const status = ATTENDANCE_OPTIONS.find(
      (o) => o.label === form.attendance
    ).status;
    const note = form.note.trim() || NOTE_BY_STATUS[status];

    if (modal.mode === 'add') {
      const lastNumber = records.reduce(
        (max, a) => Math.max(max, parseInt(a.id.replace('AT-', ''), 10) || 0),
        24000
      );
      const newRecord = {
        id: `AT-${lastNumber + 1}`,
        name: form.name,
        batch: form.batch,
        date: todayLabel(),
        status,
        note,
      };
      setRecords([newRecord, ...records]);
    } else {
      setRecords(
        records.map((a) =>
          a.id === modal.record.id
            ? { ...a, name: form.name, batch: form.batch, status, note }
            : a
        )
      );
    }
    closeModal();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A]">Attendance & Leave</h1>
          <p className="text-sm text-slate-500">
            Mark daily attendance and verify leave requests for your batches.
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <CalendarCheck size={18} />
          Mark Attendance
        </button>
      </div>

      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {summary.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4">
            <s.icon size={20} className="text-blue-600" />
            <span className="text-xl font-bold text-[#142B4A]">{s.value}</span>
            <span className="text-xs text-slate-500">{s.label}</span>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="p-4">
          <div className="relative max-w-sm">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search students..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-400"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-y border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Batch</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Note</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-b border-slate-100">
                  <td className="px-4 py-4 text-slate-500">{a.id}</td>
                  <td className="px-4 py-4 font-semibold text-[#142B4A]">{a.name}</td>
                  <td className="px-4 py-4 text-slate-600">{a.batch}</td>
                  <td className="px-4 py-4 text-slate-600">{a.date}</td>
                  <td className="px-4 py-4">
                    <StatusPill status={a.status} />
                  </td>
                  <td className="px-4 py-4 text-slate-600">{a.note}</td>
                  <td className="px-4 py-4">
                    <div className="flex gap-2 text-slate-500">
                      <button
                        onClick={() => openView(a)}
                        className="rounded-lg bg-slate-100 p-2 hover:bg-slate-200"
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        onClick={() => openEdit(a)}
                        className="rounded-lg bg-slate-100 p-2 hover:bg-slate-200"
                      >
                        <Pencil size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="p-4 text-xs text-slate-400">
          Showing {rows.length} of {records.length} records
        </p>
      </div>

      {modal && modal.mode === 'view' && (
        <FormModal title="Attendance details" onClose={closeModal}>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Reference</span>
              <span className="font-semibold text-[#142B4A]">{modal.record.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Student</span>
              <span className="font-semibold text-[#142B4A]">{modal.record.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Batch</span>
              <span className="text-slate-700">{modal.record.batch}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Date</span>
              <span className="text-slate-700">{modal.record.date}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <StatusPill status={modal.record.status} />
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Note</span>
              <span className="text-slate-700">{modal.record.note}</span>
            </div>
          </div>
          <div className="mt-6 flex justify-end">
            <button
              onClick={closeModal}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </FormModal>
      )}

      {modal && modal.mode !== 'view' && (
        <FormModal
          title={modal.mode === 'add' ? 'Mark Attendance' : 'Edit Attendance'}
          onClose={closeModal}
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Student name
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="e.g. Ananya Sharma"
                className={INPUT_CLASS}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Batch
              </label>
              <input
                name="batch"
                value={form.batch}
                onChange={handleChange}
                placeholder="e.g. Full Stack Batch FS-24"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Attendance
              </label>
              <select
                name="attendance"
                value={form.attendance}
                onChange={handleChange}
                className={INPUT_CLASS}
              >
                {ATTENDANCE_OPTIONS.map((o) => (
                  <option key={o.label} value={o.label}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Note (optional)
              </label>
              <input
                name="note"
                value={form.note}
                onChange={handleChange}
                placeholder="e.g. Medical leave"
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {modal.mode === 'add' ? 'Mark Attendance' : 'Save Changes'}
              </button>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}