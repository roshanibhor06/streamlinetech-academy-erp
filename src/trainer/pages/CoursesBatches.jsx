import React, { useState } from 'react';
import {
  Search,
  Eye,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock,
  TrendingUp,
  Plus,
  FileText,
} from 'lucide-react';
import StatusPill from '../components/StatusPill';
import FormModal from '../components/FormModal';
import { COURSES } from '../data/courses';

const EMPTY_FORM = {
  name: '',
  course: '',
  branch: '',
  status: 'Active',
};

const STATUS_OPTIONS = ['Active', 'Pending', 'Inactive'];

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-400';

export default function CoursesBatches() {
  const [courses, setCourses] = useState(COURSES);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const rows = courses.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  const summary = [
    { label: 'Total records', value: courses.length, icon: CheckCircle2 },
    {
      label: 'Pending review',
      value: courses.filter((c) => c.status === 'Pending').length,
      icon: Clock,
    },
    { label: 'Growth this month', value: '8.4%', icon: TrendingUp },
  ];

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setModal({ mode: 'add' });
  };

  const openEdit = (item) => {
    setForm({
      name: item.name,
      course: item.course,
      branch: item.branch,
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
    if (!form.name.trim()) return;

    if (modal.mode === 'add') {
      const newItem = {
        id: `BT-NEW-${String(courses.length + 1).padStart(2, '0')}`,
        ...form,
        updated: 'Updated just now',
      };
      setCourses([newItem, ...courses]);
    } else {
      setCourses(
        courses.map((c) =>
          c.id === modal.item.id
            ? { ...c, ...form, updated: 'Updated just now' }
            : c
        )
      );
    }
    closeModal();
  };

  const handleDelete = () => {
    setCourses(courses.filter((c) => c.id !== modal.item.id));
    closeModal();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A]">Courses & Batches</h1>
          <p className="text-sm text-slate-500">
            View and manage courses & batches within your authorized scope.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-56 max-w-full">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses & batches..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8]"
            />
          </div>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={16} />
            Add Courses & Batches
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <FileText size={18} className="text-slate-400" />
        <div>
          <p className="text-sm font-semibold text-[#142B4A]">Trainer / Mentor access</p>
          <p className="text-xs text-slate-500">
            Assigned batches and students only • Academic updates are audit logged
          </p>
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
                <th className="px-4 py-3">Name / Title</th>
                <th className="px-4 py-3">Course / Category</th>
                <th className="px-4 py-3">Branch / Scope</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-b border-slate-100">
                  <td className="px-4 py-4 text-slate-500">{c.id}</td>
                  <td className="px-4 py-4">
                    <p className="font-semibold text-[#142B4A]">{c.name}</p>
                    <p className="text-xs text-slate-400">{c.updated}</p>
                  </td>
                  <td className="px-4 py-4 text-slate-600">{c.course}</td>
                  <td className="px-4 py-4 text-slate-600">{c.branch}</td>
                  <td className="px-4 py-4">
                    <StatusPill status={c.status} />
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex gap-2 text-slate-500">
                      <button
                        onClick={() => openView(c)}
                        className="rounded-lg bg-slate-100 p-2 hover:bg-slate-200"
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        onClick={() => openEdit(c)}
                        className="rounded-lg bg-slate-100 p-2 hover:bg-slate-200"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => openDelete(c)}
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
          Showing {rows.length} of {courses.length} records
        </p>
      </div>

      {modal && modal.mode === 'view' && (
        <FormModal title="Course / batch details" onClose={closeModal}>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Reference</span>
              <span className="font-semibold text-[#142B4A]">{modal.item.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Name</span>
              <span className="font-semibold text-[#142B4A]">{modal.item.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Course</span>
              <span className="text-slate-700">{modal.item.course}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Branch</span>
              <span className="text-slate-700">{modal.item.branch}</span>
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
        <FormModal title="Delete course / batch" onClose={closeModal}>
          <p className="text-sm text-slate-600">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-[#142B4A]">{modal.item.name}</span>{' '}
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
          title={modal.mode === 'add' ? 'Add Course / Batch' : 'Edit Course / Batch'}
          onClose={closeModal}
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Batch name
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="e.g. Full Stack Batch FS-25"
                className={INPUT_CLASS}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Course
              </label>
              <input
                name="course"
                value={form.course}
                onChange={handleChange}
                placeholder="e.g. Full Stack Development"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Branch
              </label>
              <input
                name="branch"
                value={form.branch}
                onChange={handleChange}
                placeholder="e.g. Pune Hinjawadi"
                className={INPUT_CLASS}
              />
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
                {modal.mode === 'add' ? 'Add Batch' : 'Save Changes'}
              </button>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}