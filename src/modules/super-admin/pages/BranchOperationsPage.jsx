import { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Power, X, MapPin, Phone } from 'lucide-react';
import {
  getBranchDetails,
  createBranch,
  updateBranch,
  setBranchStatus,
} from '../api/superAdminApi';

const EMPTY_FORM = {
  name: '',
  city: '',
  manager: '',
  phone: '',
  address: '',
  status: 'Active',
};

const inputClass =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]';

const lakh = (n) => '₹' + (n / 100000).toFixed(1) + 'L';

export default function BranchOperationsPage({ branchId }) {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [modal, setModal] = useState(null); // null | { mode: 'add' | 'edit', form }
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getBranchDetails()
      .then((b) => !cancelled && setBranches(b))
      .catch((e) => !cancelled && setLoadError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleBranches = useMemo(
    () => branches.filter((branch) => branchId == null || Number(branch.id) === Number(branchId)),
    [branches, branchId],
  );

  const totals = useMemo(
    () => ({
      count: visibleBranches.length,
      active: visibleBranches.filter((b) => b.status === 'Active').length,
      students: visibleBranches.reduce((s, b) => s + b.students, 0),
      revenue: visibleBranches.reduce((s, b) => s + b.revenue, 0),
    }),
    [visibleBranches]
  );

  const openAdd = () => {
    setFormError('');
    setModal({ mode: 'add', form: { ...EMPTY_FORM } });
  };

  const openEdit = (b) => {
    setFormError('');
    setModal({ mode: 'edit', form: { ...b } });
  };

  const closeModal = () => {
    setModal(null);
    setFormError('');
  };

  const updateForm = (field, value) =>
    setModal((prev) => ({ ...prev, form: { ...prev.form, [field]: value } }));

  const handleSave = async () => {
    const { form, mode } = modal;
    if (!form.name.trim()) return setFormError('Branch name is required.');
    if (!form.city.trim()) return setFormError('City is required.');
    if (!form.manager.trim()) return setFormError('Manager name is required.');

    setSaving(true);
    setFormError('');
    try {
      const payload = {
        name: form.name,
        city: form.city.trim(),
        manager: form.manager.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        status: form.status,
      };
      const savedBranch = mode === 'add'
        ? await createBranch(payload)
        : await updateBranch(form.id, payload);
      setBranches((current) => mode === 'add'
        ? [...current, savedBranch]
        : current.map((branch) => branch.id === savedBranch.id ? savedBranch : branch));
      closeModal();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (b) => {
    const updatedBranch = await setBranchStatus(b.id, b.status === 'Active' ? 'Inactive' : 'Active');
    setBranches((current) => current.map((branch) => branch.id === updatedBranch.id ? updatedBranch : branch));
  };

  if (loading) return <p className="text-sm text-slate-500">Loading branches...</p>;
  if (loadError) return <p className="text-sm font-medium text-rose-600">{loadError}</p>;

  const summary = [
    { label: 'Total Branches', value: totals.count },
    { label: 'Active Branches', value: totals.active },
    { label: 'Total Students', value: totals.students.toLocaleString('en-IN') },
    { label: 'Total Revenue', value: lakh(totals.revenue) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Monitor and manage all training center branches.</p>
        </div>
        {branchId == null && (
          <button
            type="button"
            onClick={openAdd}
            className="flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#2b66ad]"
          >
            <Plus className="h-4 w-4" />
            Add branch
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summary.map((s) => (
          <div key={s.label} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{s.label}</p>
            <p className="mt-1 text-3xl font-bold text-[#142B4A]">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {visibleBranches.map((b) => {
          const share = totals.revenue ? Math.round((b.revenue / totals.revenue) * 100) : 0;
          return (
            <div
              key={b.id}
              className={`rounded-2xl border bg-white p-5 shadow-sm ${
                b.status === 'Active' ? 'border-[#E2E8F0]' : 'border-[#E2E8F0] opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-[#142B4A]">{b.name}</h3>
                  <p className="text-sm text-slate-500">Manager: {b.manager}</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    b.status === 'Active'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {b.status}
                </span>
              </div>

              <div className="mt-3 space-y-1 text-xs text-slate-500">
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" /> {b.address ? `${b.address}, ` : ''}
                  {b.city}
                </p>
                {b.phone && (
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" /> {b.phone}
                  </p>
                )}
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2">
                {[
                  ['Students', b.students.toLocaleString('en-IN')],
                  ['Courses', b.courses],
                  ['Trainers', b.trainers],
                  ['Revenue', lakh(b.revenue)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-[#F3F6FB] p-2.5 text-center">
                    <p className="text-[11px] text-slate-500">{label}</p>
                    <p className="text-sm font-bold text-[#142B4A]">{value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4">
                <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                  <span>Revenue share</span>
                  <span>{share}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#F3F6FB]">
                  <div className="h-2 rounded-full bg-[#3478C8]" style={{ width: `${share}%` }} />
                </div>
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(b)}
                  className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm font-semibold text-[#142B4A] hover:bg-[#F3F6FB]"
                >
                  <Pencil className="h-4 w-4" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => toggleStatus(b)}
                  className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm font-semibold text-[#142B4A] hover:bg-[#F3F6FB]"
                >
                  <Power className="h-4 w-4" />
                  {b.status === 'Active' ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#142B4A]">
                {modal.mode === 'add' ? 'Add branch' : 'Edit branch'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-[#F3F6FB]"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Branch name
                </label>
                <input
                  className={inputClass}
                  value={modal.form.name}
                  onChange={(e) => updateForm('name', e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">City</label>
                  <input
                    className={inputClass}
                    value={modal.form.city}
                    onChange={(e) => updateForm('city', e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Manager</label>
                  <input
                    className={inputClass}
                    value={modal.form.manager}
                    onChange={(e) => updateForm('manager', e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Phone</label>
                <input
                  className={inputClass}
                  value={modal.form.phone}
                  onChange={(e) => updateForm('phone', e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Address</label>
                <input
                  className={inputClass}
                  value={modal.form.address}
                  onChange={(e) => updateForm('address', e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">Status</label>
                <select
                  className={inputClass}
                  value={modal.form.status}
                  onChange={(e) => updateForm('status', e.target.value)}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            {formError && <p className="mt-3 text-sm font-medium text-rose-600">{formError}</p>}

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
                onClick={handleSave}
                disabled={saving}
                className="rounded-xl bg-[#3478C8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2b66ad] disabled:opacity-60"
              >
                {saving ? 'Saving...' : modal.mode === 'add' ? 'Add branch' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}