import React, { useState } from 'react';
import {
  Search,
  Eye,
  Pencil,
  BookOpen,
  CheckCircle2,
  Clock,
  Plus,
} from 'lucide-react';
import StatusPill from '../components/StatusPill';
import FormModal from '../components/FormModal';
import { LESSONS } from '../data/lessons';

const EMPTY_FORM = {
  title: '',
  batch: '',
  topic: '',
  progress: '0%',
  status: 'Active',
};

const STATUS_OPTIONS = ['Active', 'Pending', 'Inactive'];

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-400';

export default function Lessons() {
  const [lessons, setLessons] = useState(LESSONS);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const rows = lessons.filter((l) =>
    l.title.toLowerCase().includes(search.toLowerCase())
  );

  const summary = [
    { label: 'Total lessons', value: lessons.length, icon: BookOpen },
    {
      label: 'In progress',
      value: lessons.filter((l) => l.status === 'Active').length,
      icon: CheckCircle2,
    },
    {
      label: 'Behind schedule',
      value: lessons.filter((l) => l.status === 'Pending').length,
      icon: Clock,
    },
  ];

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setModal({ mode: 'add' });
  };

  const openEdit = (lesson) => {
    setForm({
      title: lesson.title,
      batch: lesson.batch,
      topic: lesson.topic,
      progress: lesson.progress,
      status: lesson.status,
    });
    setModal({ mode: 'edit', lesson });
  };

  const openView = (lesson) => setModal({ mode: 'view', lesson });
  const closeModal = () => setModal(null);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;

    if (modal.mode === 'add') {
      const lastNumber = lessons.reduce(
        (max, l) => Math.max(max, parseInt(l.id.replace('LS-', ''), 10) || 0),
        1000
      );
      const newLesson = {
        id: `LS-${lastNumber + 1}`,
        ...form,
        updated: 'Updated just now',
      };
      setLessons([newLesson, ...lessons]);
    } else {
      setLessons(
        lessons.map((l) =>
          l.id === modal.lesson.id
            ? { ...l, ...form, updated: 'Updated just now' }
            : l
        )
      );
    }
    closeModal();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A]">Lessons & Syllabus</h1>
          <p className="text-sm text-slate-500">
            Plan lessons and track syllabus completion for your batches.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-56 max-w-full">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lessons..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8]"
            />
          </div>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={16} />
            Add Lesson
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
                <th className="px-4 py-3">Lesson</th>
                <th className="px-4 py-3">Batch</th>
                <th className="px-4 py-3">Topic</th>
                <th className="px-4 py-3">Progress</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className="border-b border-slate-100">
                  <td className="px-4 py-4 text-slate-500">{l.id}</td>
                  <td className="px-4 py-4">
                    <p className="font-semibold text-[#142B4A]">{l.title}</p>
                    <p className="text-xs text-slate-400">{l.updated}</p>
                  </td>
                  <td className="px-4 py-4 text-slate-600">{l.batch}</td>
                  <td className="px-4 py-4 text-slate-600">{l.topic}</td>
                  <td className="px-4 py-4 text-slate-600">{l.progress}</td>
                  <td className="px-4 py-4">
                    <StatusPill status={l.status} />
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex gap-2 text-slate-500">
                      <button
                        onClick={() => openView(l)}
                        className="rounded-lg bg-slate-100 p-2 hover:bg-slate-200"
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        onClick={() => openEdit(l)}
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
          Showing {rows.length} of {lessons.length} records
        </p>
      </div>

      {modal && modal.mode === 'view' && (
        <FormModal title="Lesson details" onClose={closeModal}>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Reference</span>
              <span className="font-semibold text-[#142B4A]">{modal.lesson.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Lesson</span>
              <span className="font-semibold text-[#142B4A]">{modal.lesson.title}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Batch</span>
              <span className="text-slate-700">{modal.lesson.batch}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Topic</span>
              <span className="text-slate-700">{modal.lesson.topic}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Progress</span>
              <span className="text-slate-700">{modal.lesson.progress}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <StatusPill status={modal.lesson.status} />
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Last update</span>
              <span className="text-slate-700">{modal.lesson.updated}</span>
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
          title={modal.mode === 'add' ? 'Add Lesson' : 'Edit Lesson'}
          onClose={closeModal}
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Lesson title
              </label>
              <input
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="e.g. React Basics"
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
                  Topic
                </label>
                <input
                  name="topic"
                  value={form.topic}
                  onChange={handleChange}
                  placeholder="e.g. Module 4"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Progress
                </label>
                <input
                  name="progress"
                  value={form.progress}
                  onChange={handleChange}
                  placeholder="e.g. 50%"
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
                {modal.mode === 'add' ? 'Add Lesson' : 'Save Changes'}
              </button>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}