import React, { useState } from 'react';
import { Search, Eye, Pencil, Trash2, Plus, CheckCircle2 } from 'lucide-react';
import StatusPill from './StatusPill';
import FormModal from './FormModal';

const STATUS_OPTIONS = ['Active', 'Pending', 'Inactive'];

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-blue-400';

export default function ModulePage({ config }) {
  const {
    title,
    subtitle,
    addLabel,
    idPrefix,
    startNumber,
    searchKey,
    columns = [],
    fields = [],
    summary = [],
    data = [],
  } = config;

  const emptyForm = () => {
    const f = {};
    fields.forEach((x) => {
      f[x.name] = x.type === 'status' ? 'Active' : '';
    });
    return f;
  };

  const [items, setItems] = useState(data);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm());

  const rows = items.filter((i) =>
    String(i[searchKey] || '')
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const countFor = (s) => {
    if (typeof s.compute === 'function') return s.compute(items);
    return s.field ? items.filter((i) => i[s.field] === s.value).length : items.length;
  };

  const openAdd = () => {
    setForm(emptyForm());
    setModal({ mode: 'add' });
  };

  const openEdit = (item) => {
    const f = {};
    fields.forEach((x) => {
      f[x.name] = item[x.name];
    });
    setForm(f);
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
    if (!String(form[fields[0].name] || '').trim()) return;

    if (modal.mode === 'add') {
      const last = items.reduce(
        (max, i) =>
          Math.max(max, parseInt(String(i.id).replace(idPrefix, ''), 10) || 0),
        startNumber
      );
      setItems([
        { id: `${idPrefix}${last + 1}`, ...form, updated: 'Updated just now' },
        ...items,
      ]);
    } else {
      setItems(
        items.map((i) =>
          i.id === modal.item.id
            ? { ...i, ...form, updated: 'Updated just now' }
            : i
        )
      );
    }
    closeModal();
  };

  const handleDelete = () => {
    setItems(items.filter((i) => i.id !== modal.item.id));
    closeModal();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A]">{title}</h1>
          <p className="text-sm text-slate-500">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-56 max-w-full">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8]"
            />
          </div>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={16} />
            {addLabel}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {summary.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4">
            <CheckCircle2 size={20} className="text-blue-600" />
            <span className="text-xl font-bold text-[#142B4A]">{countFor(s)}</span>
            <span className="text-xs text-slate-500">{s.label}</span>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-y border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} className="px-4 py-3">
                    {c.label}
                  </th>
                ))}
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-slate-100">
                  {columns.map((c) => (
                    <td key={c.key} className="px-4 py-4 text-slate-600">
                      {c.type === 'status' ? (
                        <StatusPill status={r[c.key]} />
                      ) : c.sub ? (
                        <>
                          <p className="font-semibold text-[#142B4A]">{r[c.key]}</p>
                          <p className="text-xs text-slate-400">{r.updated}</p>
                        </>
                      ) : (
                        r[c.key]
                      )}
                    </td>
                  ))}
                  <td className="px-4 py-4">
                    <div className="flex gap-2 text-slate-500">
                      <button
                        onClick={() => openView(r)}
                        className="rounded-lg bg-slate-100 p-2 hover:bg-slate-200"
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        onClick={() => openEdit(r)}
                        className="rounded-lg bg-slate-100 p-2 hover:bg-slate-200"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => openDelete(r)}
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
        <FormModal title={`${title} details`} onClose={closeModal}>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Reference</span>
              <span className="font-semibold text-[#142B4A]">{modal.item.id}</span>
            </div>
            {fields.map((f) => (
              <div key={f.name} className="flex items-center justify-between">
                <span className="text-slate-500">{f.label}</span>
                {f.type === 'status' ? (
                  <StatusPill status={modal.item[f.name]} />
                ) : (
                  <span className="text-slate-700">{modal.item[f.name]}</span>
                )}
              </div>
            ))}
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
        <FormModal title="Delete record" onClose={closeModal}>
          <p className="text-sm text-slate-600">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-[#142B4A]">
              {modal.item[searchKey]}
            </span>{' '}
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
          title={modal.mode === 'add' ? addLabel : `Edit ${title}`}
          onClose={closeModal}
        >
          <form onSubmit={handleSave} className="space-y-4">
            {fields.map((f, index) => (
              <div key={f.name}>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  {f.label}
                </label>
                {f.type === 'status' ? (
                  <select
                    name={f.name}
                    value={form[f.name]}
                    onChange={handleChange}
                    className={INPUT_CLASS}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    name={f.name}
                    value={form[f.name]}
                    onChange={handleChange}
                    placeholder={f.placeholder}
                    className={INPUT_CLASS}
                    required={index === 0}
                  />
                )}
              </div>
            ))}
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
                {modal.mode === 'add' ? addLabel : 'Save Changes'}
              </button>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}