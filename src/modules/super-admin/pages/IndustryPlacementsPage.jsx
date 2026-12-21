import { useEffect, useMemo, useState } from 'react';
import { Briefcase, Building2, Globe, Mail, MapPin, Phone, Plus, Users, X } from 'lucide-react';
import {
  addSyncedIndustry,
  ERP_SYNC_EVENT,
  loadErpSyncState,
} from '../../../utils/erpSyncStore';

const EMPTY_FORM = {
  name: '',
  sector: '',
  city: 'Pune',
  website: '',
  contactPerson: '',
  contactDesignation: '',
  contactEmail: '',
  contactPhone: '',
  activeOpenings: '2',
  internshipsOffered: '4',
  avgPackage: '6.5 LPA',
  punePlaced: '0',
  nashikPlaced: '0',
  bangalorePlaced: '0',
  about: '',
};

const inputClass =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]';

export default function IndustryPlacementsPage({ branchName }) {
  const [industries, setIndustries] = useState(() => loadErpSyncState().industries);
  const [selectedIndustry, setSelectedIndustry] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const sync = () => setIndustries(loadErpSyncState().industries);
    window.addEventListener(ERP_SYNC_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const totalPlacedFor = (ind) =>
    Object.values(ind.branchPlacements || {}).reduce((s, n) => s + Number(n || 0), 0);

  const scopedPlacedFor = (ind) => {
    if (!branchName || branchName === 'All Branches') return totalPlacedFor(ind);
    return Number(ind.branchPlacements?.[branchName] || 0);
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return industries.filter((ind) => {
      const matchesQuery =
        !q ||
        ind.name.toLowerCase().includes(q) ||
        ind.sector.toLowerCase().includes(q) ||
        ind.city.toLowerCase().includes(q);
      if (!matchesQuery) return false;
      if (!branchName || branchName === 'All Branches') return true;
      return (
        ind.city.toLowerCase() === branchName.toLowerCase() ||
        Number(ind.branchPlacements?.[branchName] || 0) > 0
      );
    });
  }, [industries, query, branchName]);

  const totals = useMemo(() => {
    const placed = visible.reduce((s, ind) => s + scopedPlacedFor(ind), 0);
    const openings = visible.reduce((s, ind) => s + Number(ind.activeOpenings || 0), 0);
    const internships = visible.reduce((s, ind) => s + Number(ind.internshipsOffered || 0), 0);
    return { partners: visible.length, placed, openings, internships };
  }, [visible, branchName]);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.sector.trim()) {
      setError('Company name and industry sector are required.');
      return;
    }
    addSyncedIndustry(form);
    setIndustries(loadErpSyncState().industries);
    setForm(EMPTY_FORM);
    setError('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search industry partner, sector or city..."
            className="w-64 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]"
          />
          <span className="text-xs font-semibold text-slate-500">
            Scope: {branchName || 'All Branches'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            setError('');
            setForm({ ...EMPTY_FORM, city: branchName && branchName !== 'All Branches' ? branchName : 'Pune' });
            setShowAdd(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#142B4A]"
        >
          <Plus className="h-4 w-4" />
          Add Industry
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Industry Partners</p>
          <p className="mt-1 text-2xl font-bold text-[#142B4A]">{totals.partners}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">
            Students Placed {branchName && branchName !== 'All Branches' ? `(${branchName})` : '(Total)'}
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{totals.placed}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Active Job Openings</p>
          <p className="mt-1 text-2xl font-bold text-[#3478C8]">{totals.openings}</p>
        </div>
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Internships Offered</p>
          <p className="mt-1 text-2xl font-bold text-[#142B4A]">{totals.internships}</p>
        </div>
      </div>

      {/* Industry Partner Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((ind) => {
          const placedCount = totalPlacedFor(ind);
          const branchCount = scopedPlacedFor(ind);
          return (
            <button
              key={ind.id}
              type="button"
              onClick={() => setSelectedIndustry(ind)}
              className="group rounded-2xl border border-[#E2E8F0] bg-white p-5 text-left shadow-sm transition-all hover:border-[#3478C8] hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#8EC5F5]/30 text-[#142B4A]">
                    <Building2 className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-[#142B4A] group-hover:text-[#3478C8]">
                      {ind.name}
                    </h3>
                    <p className="text-xs text-slate-500">{ind.sector}</p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                  {ind.status}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F3F6FB] p-3 text-center">
                <div>
                  <p className="text-lg font-bold text-[#142B4A]">{placedCount}</p>
                  <p className="text-[11px] text-slate-500">Total Placed</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[#3478C8]">{ind.activeOpenings}</p>
                  <p className="text-[11px] text-slate-500">Openings</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-emerald-700">{ind.avgPackage}</p>
                  <p className="text-[11px] text-slate-500">Avg. CTC</p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#3478C8]" />
                  HQ: {ind.city}
                </span>
                {branchName && branchName !== 'All Branches' ? (
                  <span className="font-semibold text-[#142B4A]">
                    {branchName}: {branchCount} placed
                  </span>
                ) : (
                  <span className="font-medium text-[#3478C8]">Click for branch details →</span>
                )}
              </div>
            </button>
          );
        })}

        {visible.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#8EC5F5] bg-white p-8 text-center text-sm text-slate-500 sm:col-span-2 xl:col-span-3">
            No industry partners match this filter. Click &ldquo;Add Industry&rdquo; to register one.
          </div>
        )}
      </div>

      {/* Industry Detailed Profile Modal */}
      {selectedIndustry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#142B4A] text-white">
                  <Building2 className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#142B4A]">
                    {selectedIndustry.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedIndustry.sector} · Partner since {selectedIndustry.partnerSince}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIndustry(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-sm text-slate-600">{selectedIndustry.about}</p>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-[#F3F6FB] p-3">
                <p className="text-[11px] text-slate-500">Total Students Placed</p>
                <p className="text-xl font-bold text-[#142B4A]">
                  {totalPlacedFor(selectedIndustry)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F3F6FB] p-3">
                <p className="text-[11px] text-slate-500">Active Openings</p>
                <p className="text-xl font-bold text-[#3478C8]">
                  {selectedIndustry.activeOpenings}
                </p>
              </div>
              <div className="rounded-xl bg-[#F3F6FB] p-3">
                <p className="text-[11px] text-slate-500">Internships Offered</p>
                <p className="text-xl font-bold text-[#142B4A]">
                  {selectedIndustry.internshipsOffered}
                </p>
              </div>
              <div className="rounded-xl bg-[#F3F6FB] p-3">
                <p className="text-[11px] text-slate-500">Average Package</p>
                <p className="text-xl font-bold text-emerald-700">
                  {selectedIndustry.avgPackage}
                </p>
              </div>
            </div>

            {/* Branch-wise Placement Breakdown */}
            <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#3478C8]" />
                <h4 className="text-sm font-bold text-[#142B4A]">
                  Students Placed by Branch
                </h4>
              </div>
              <div className="space-y-2.5">
                {Object.entries(selectedIndustry.branchPlacements || {}).map(([branch, count]) => {
                  const total = Math.max(1, totalPlacedFor(selectedIndustry));
                  const pct = Math.round((Number(count || 0) / total) * 100);
                  return (
                    <div key={branch} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-[#142B4A]">{branch}</span>
                        <span className="text-slate-600">
                          {count} students ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F3F6FB]">
                        <div
                          className="h-2 rounded-full bg-[#3478C8]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Contact Details */}
            <div className="rounded-2xl border border-slate-200 bg-[#F3F6FB]/70 p-4 grid gap-3 sm:grid-cols-2 text-xs">
              <div>
                <p className="font-bold text-[#142B4A]">Primary Contact</p>
                <p className="mt-1 font-semibold text-slate-700">
                  {selectedIndustry.contactPerson}
                </p>
                <p className="text-slate-500">{selectedIndustry.contactDesignation}</p>
              </div>
              <div className="space-y-1.5 text-slate-600">
                <p className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#3478C8]" />
                  {selectedIndustry.contactEmail}
                </p>
                <p className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-[#3478C8]" />
                  {selectedIndustry.contactPhone}
                </p>
                <p className="flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-[#3478C8]" />
                  {selectedIndustry.website}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Industry Partner Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-[#142B4A]">
                <Briefcase className="h-4 w-4 text-[#3478C8]" />
                Add Industry Partner
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAdd} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Company Name *
                  </label>
                  <input
                    className={inputClass}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Vertex Cloud Labs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Sector / Domain *
                  </label>
                  <input
                    className={inputClass}
                    value={form.sector}
                    onChange={(e) => setForm({ ...form, sector: e.target.value })}
                    placeholder="e.g. FinTech & SaaS"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Primary Branch / City
                  </label>
                  <select
                    className={inputClass}
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  >
                    <option value="Pune">Pune</option>
                    <option value="Nashik">Nashik</option>
                    <option value="Bangalore">Bangalore</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Avg. Package (CTC)
                  </label>
                  <input
                    className={inputClass}
                    value={form.avgPackage}
                    onChange={(e) => setForm({ ...form, avgPackage: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Contact Person
                  </label>
                  <input
                    className={inputClass}
                    value={form.contactPerson}
                    onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    className={inputClass}
                    value={form.contactEmail}
                    onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Pune Placed
                  </label>
                  <input
                    type="number"
                    min="0"
                    className={inputClass}
                    value={form.punePlaced}
                    onChange={(e) => setForm({ ...form, punePlaced: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                    Nashik Placed
                  </label>
                  <input
                    type="number"
                    min="0"
                    className={inputClass}
                    value={form.nashikPlaced}
                    onChange={(e) => setForm({ ...form, nashikPlaced: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">
                  About Partner
                </label>
                <textarea
                  rows={2}
                  className={inputClass}
                  value={form.about}
                  onChange={(e) => setForm({ ...form, about: e.target.value })}
                />
              </div>
              {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#142B4A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3478C8]"
                >
                  Save Industry Partner
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
