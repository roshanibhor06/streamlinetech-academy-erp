import React, { useState } from 'react';
import {
  Search,
  Eye,
  Pencil,
  Trash2,
  ClipboardList,
  CheckCircle2,
  Clock,
  Plus,
} from 'lucide-react';
import StatusPill from '../components/StatusPill';
import FormModal from '../components/FormModal';
import { ASSIGNMENTS } from '../data/assignments';

const EMPTY_FORM = {
  title: '',
  batch: '',
  dueDate: '',
  submissions: '0 / 0',
  status: 'Active',
};

const STATUS_OPTIONS = ['Active', 'Pending', 'Inactive'];

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-400';

export default function Assignments() {
  const [items, setItems] = useState(ASSIGNMENTS);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const rows = items.filter((a) =>
    a.title.toLowerCase().includes(search.toLowerCase())
  );

  const summary = [
    { label: 'Total assignments', value: items.length, icon: ClipboardList },
    {
      label: 'Open',
      value: items.filter((a) => a.status === 'Active').length,
      icon: CheckCircle2,
    },
    {
      label: 'Under review',
      value: items.filter((a) => a.status === 'Pending').length,
      icon: Clock,
    },
  ];

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setModal({ mode: 'add' });
  };

  const openEdit = (item) => {
    setForm({
      title: item.title,
      batch: item.batch,
      dueDate: item.dueDate,
      submissions: item.submissions,
      status: item.status,
    });
    setModal({ mode: 'edit', item });
  };

  const openView = (item) => setModal({ mode: 'view', item });
  const openDelete = (item) => setModal({ mode: 'delete', item });
  const closeModal = () => setModal(null);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;

    if (modal.mode === 'add') {
      const lastNumber = items.reduce(
        (max, a) => Math.max(max, parseInt(a.id.replace('AS-', ''), 10) || 0),
        2000
      );
      const newItem = {
        id: `AS-${lastNumber + 1}`,
        ...form,
        updated: 'Updated just now',
      };
      setItems([newItem, ...items]);
    } else {
      setItems(
        items.map((a) =>
          a.id === modal.item.id
            ? { ...a, ...form, updated: 'Updated just now' }
            : a
        )
      );
    }
    closeModal();
  };

  const handleDelete = () => {
    setItems(items.filter((a) => a.id !== modal.item.id));
    closeModal();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A]">
            Assignments & Assessments
          </h1>
          <p className="text-sm text-slate-500">
            Create assignments, track submissions and evaluate your batches.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-56 max-w-full">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search assignments..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8]"
            />
          </div>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={16} />
            Add Assignment
          </button>
        </div>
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

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-y border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Assignment</th>
                <th className="px-4 py-3">Batch</th>
                <th className="px-4 py-3">Due date</th>
                <th className="px-4 py-3">Submissions</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-b border-slate-100">
                  <td className="px-4 py-4 text-slate-500">{a.id}</td>
                  <td className="px-4 py-4">
                    <p className="font-semibold text-[#142B4A]">{a.title}</p>
                    <p className="text-xs text-slate-400">{a.updated}</p>
                  </td>
                  <td className="px-4 py-4 text-slate-600">{a.batch}</td>
                  <td className="px-4 py-4 text-slate-600">{a.dueDate}</td>
                  <td className="px-4 py-4 text-slate-600">{a.submissions}</td>
                  <td className="px-4 py-4">
                    <StatusPill status={a.status} />
                  </td>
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
                      <button
                        onClick={() => openDelete(a)}
                        className="rounded-lg bg-slate-100 p-2 hover:bg-rose-100 hover:text-rose-600"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="p-4 text-xs text-slate-400">
          Showing {rows.length} of {items.length} records
        </p>
      </div>

      {modal && modal.mode === 'view' && (
        <FormModal title="Assignment details" onClose={closeModal}>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Reference</span>
              <span className="font-semibold text-[#142B4A]">{modal.item.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Assignment</span>
              <span className="font-semibold text-[#142B4A]">{modal.item.title}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Batch</span>
              <span className="text-slate-700">{modal.item.batch}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Due date</span>
              <span className="text-slate-700">{modal.item.dueDate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Submissions</span>
              <span className="text-slate-700">{modal.item.submissions}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <StatusPill status={modal.item.status} />
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Last update</span>
              <span className="text-slate-700">{modal.item.updated}</span>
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

      {modal && modal.mode === 'delete' && (
        <FormModal title="Delete assignment" onClose={closeModal}>
          <p className="text-sm text-slate-600">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-[#142B4A]">{modal.item.title}</span>{' '}
            ({modal.item.id})? This cannot be undone.
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <button
              onClick={closeModal}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              className="rounded-lg bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Delete
            </button>
          </div>
        </FormModal>
      )}

      {modal && (modal.mode === 'add' || modal.mode === 'edit') && (
        <FormModal
          title={modal.mode === 'add' ? 'Add Assignment' : 'Edit Assignment'}
          onClose={closeModal}
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Assignment title
              </label>
              <input
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="e.g. Build a Login Page"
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
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Due date
                </label>
                <input
                  name="dueDate"
                  value={form.dueDate}
                  onChange={handleChange}
                  placeholder="e.g. 30 Dec 2026"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Submissions
                </label>
                <input
                  name="submissions"
                  value={form.submissions}
                  onChange={handleChange}
                  placeholder="e.g. 10 / 30"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Status
              </label>
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
                className={INPUT_CLASS}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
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
                {modal.mode === 'add' ? 'Add Assignment' : 'Save Changes'}
              </button>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}