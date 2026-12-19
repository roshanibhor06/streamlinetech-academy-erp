import { useEffect, useMemo, useState } from 'react';
import { Check, X, Search } from 'lucide-react';
import { APPROVAL_TYPES } from '../data/approvalsMock';
import { getApprovals, getBranches, decideApproval } from '../api/superAdminApi';

const TABS = ['Pending', 'Approved', 'Rejected', 'All'];

const TYPE_STYLES = {
  'New CA Details': 'bg-indigo-100 text-indigo-700',
  'Branch Access Request': 'bg-sky-100 text-sky-700',
  'Branch Expense': 'bg-[#3478C8]/15 text-[#3478C8]',
  'Trainer Claim': 'bg-violet-100 text-violet-700',
  Leave: 'bg-emerald-100 text-emerald-700',
};

const STATUS_STYLES = {
  Pending: 'bg-amber-100 text-amber-700',
  Approved: 'bg-emerald-100 text-emerald-700',
  Rejected: 'bg-rose-100 text-rose-700',
};

const inputClass =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]';

const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');

export default function ApprovalsPage({ branchId }) {
  const [items, setItems] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [tab, setTab] = useState('Pending');
  const [typeFilter, setTypeFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [query, setQuery] = useState('');

  const [modal, setModal] = useState(null); // null | { item, decision }
  const [remarks, setRemarks] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getApprovals(), getBranches()])
      .then(([a, b]) => {
        if (cancelled) return;
        setItems(a);
        setBranches(b);
      })
      .catch((e) => !cancelled && setLoadError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const branchName = (id) =>
    id == null ? 'All Branches' : branches.find((b) => b.id === id)?.name || '-';

  const branchItems = useMemo(
    () => items.filter((item) => branchId == null || Number(item.branch_id) === Number(branchId)),
    [items, branchId],
  );

  const counts = useMemo(() => {
    const c = { Pending: 0, Approved: 0, Rejected: 0, All: branchItems.length };
    branchItems.forEach((i) => {
      c[i.status] += 1;
    });
    return c;
  }, [branchItems]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return branchItems.filter((i) => {
      const matchTab = tab === 'All' || i.status === tab;
      const matchType = typeFilter === 'All' || i.type === typeFilter;
      const createdDate = String(i.created_at || '').slice(0, 10);
      const matchFrom = !dateFrom || (createdDate && createdDate >= dateFrom);
      const matchTo = !dateTo || (createdDate && createdDate <= dateTo);
      const matchQuery =
        !q ||
        i.title.toLowerCase().includes(q) ||
        String(i.requested_by || '').toLowerCase().includes(q) ||
        String(i.details || '').toLowerCase().includes(q);
      return matchTab && matchType && matchFrom && matchTo && matchQuery;
    });
  }, [branchItems, tab, typeFilter, dateFrom, dateTo, query]);

  const openDecision = (item, decision) => {
    setRemarks('');
    setFormError('');
    setModal({ item, decision });
  };

  const closeModal = () => {
    setModal(null);
    setFormError('');
  };

  const confirmDecision = async () => {
    const { item, decision } = modal;
    setSaving(true);
    try {
      await decideApproval(item.id, decision, remarks.trim());
      setItems(await getApprovals());
      closeModal();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading approvals...</p>;
  if (loadError) return <p className="text-sm font-medium text-rose-600">{loadError}</p>;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-slate-500">
          Review requests from branches, trainers and finance.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              tab === t
                ? 'bg-[#142B4A] text-white'
                : 'border border-[#E2E8F0] bg-white text-[#142B4A] hover:bg-[#F3F6FB]'
            }`}
          >
            {t} <span className="ml-1 opacity-70">({counts[t]})</span>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex w-fit max-w-full flex-wrap items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-sm">
        <div className="relative w-[260px] max-w-full flex-none">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title or requester"
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="w-[190px] max-w-full flex-none rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]"
        >
          <option value="All">All types</option>
          {APPROVAL_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="From date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="w-[145px] max-w-full flex-none rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]"
        />
        <input
          type="date"
          aria-label="To date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="w-[145px] max-w-full flex-none rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]"
        />
      </div>

      {/* List */}
      <div className="space-y-3">
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#8EC5F5] bg-white p-10 text-center text-sm text-slate-400">
            No requests in this view.
          </div>
        )}

        {filtered.map((i) => (
          <div key={i.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      TYPE_STYLES[i.type] || 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {i.type}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[i.status]}`}
                  >
                    {i.status}
                  </span>
                </div>
                <h3 className="mt-2 text-base font-bold text-[#142B4A]">{i.title}</h3>
                <p className="mt-1 text-sm text-slate-500">{i.details}</p>
                <p className="mt-2 text-xs text-slate-400">
                  Requested by {i.requested_by} • {branchName(i.branch_id)} • {i.created_at}
                </p>
                {i.remarks && (
                  <p className="mt-2 rounded-lg bg-[#F3F6FB] px-3 py-2 text-xs text-slate-600">
                    <span className="font-semibold">Remarks:</span> {i.remarks}
                  </p>
                )}
              </div>

              <div className="flex flex-col items-end gap-3">
                {i.amount != null && (
                  <p className="text-xl font-bold text-[#142B4A]">{inr(i.amount)}</p>
                )}
                {i.status === 'Pending' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openDecision(i, 'Rejected')}
                      className="flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <X className="h-4 w-4" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => openDecision(i, 'Approved')}
                      className="flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3 py-2 text-sm font-semibold text-white hover:bg-[#2b66ad]"
                    >
                      <Check className="h-4 w-4" />
                      Approve
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Decision modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#142B4A]">
              {modal.decision === 'Approved' ? 'Approve request' : 'Reject request'}
            </h3>
            <p className="mt-1 text-sm text-slate-500">{modal.item.title}</p>

            <label className="mb-1 mt-4 block text-xs font-semibold text-slate-500">
              Remarks (optional)
            </label>
            <textarea
              rows={3}
              className={inputClass}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />

            {formError && <p className="mt-2 text-sm font-medium text-rose-600">{formError}</p>}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#142B4A] hover:bg-[#F3F6FB]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDecision}
                disabled={saving}
                className={`rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                  modal.decision === 'Approved'
                    ? 'bg-[#3478C8] hover:bg-[#2b66ad]'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {saving ? 'Saving...' : modal.decision === 'Approved' ? 'Approve' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}