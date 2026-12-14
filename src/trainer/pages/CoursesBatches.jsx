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
import { COURSES } from '../data/courses';

const SUMMARY = [
  { label: 'Total records', value: '78', icon: CheckCircle2 },
  { label: 'Pending review', value: '12', icon: Clock },
  { label: 'Growth this month', value: '8.4%', icon: TrendingUp },
];

export default function CoursesBatches() {
  const [search, setSearch] = useState('');

  const rows = COURSES.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A]">Courses & Batches</h1>
          <p className="text-sm text-slate-500">
            View and manage courses & batches within your authorized scope.
          </p>
        </div>
        <button className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">
          <Plus size={18} />
          Add Courses & Batches
        </button>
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
        {SUMMARY.map((s) => (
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
              placeholder="Search courses & batches..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-400"
            />
          </div>
        </div>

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
                      <button className="rounded-lg bg-slate-100 p-2 hover:bg-slate-200"><Eye size={15} /></button>
                      <button className="rounded-lg bg-slate-100 p-2 hover:bg-slate-200"><Pencil size={15} /></button>
                      <button className="rounded-lg bg-slate-100 p-2 hover:bg-slate-200"><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="p-4 text-xs text-slate-400">
          Showing {rows.length} of {COURSES.length} records
        </p>
      </div>
    </div>
  );
}