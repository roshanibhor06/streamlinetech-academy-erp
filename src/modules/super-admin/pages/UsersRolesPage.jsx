import { useEffect, useMemo, useState } from 'react';
import { Search, Plus, Pencil, Power, X, Eye, EyeOff, KeyRound, Copy, Check } from 'lucide-react';
import { ROLES } from '../data/usersMock';
import {
  getUsers,
  getBranches,
  createUser,
  updateUser,
  setUserStatus,
} from '../api/superAdminApi';

const EMPTY_FORM = {
  name: '',
  username: '',
  email: '',
  password: '',
  role: 'Trainer / Mentor',
  branch_id: null,
  status: 'Active',
  twoFactorEnabled: false,
};

function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#';
  let out = 'St!';
  for (let i = 0; i < 7; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

const ROLE_STYLES = {
  'Super Admin': 'bg-[#142B4A] text-white',
  'Branch Owner': 'bg-[#3478C8]/15 text-[#3478C8]',
  Accountant: 'bg-amber-100 text-amber-700',
  'Trainer / Mentor': 'bg-violet-100 text-violet-700',
  Student: 'bg-emerald-100 text-emerald-700',
  'Industry / Company': 'bg-rose-100 text-rose-700',
};

const inputClass =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]';

export default function UsersRolesPage({ branchId }) {
  const [users, setUsers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modal, setModal] = useState(null); // null | { mode: 'add' | 'edit', form }
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [createdBanner, setCreatedBanner] = useState(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getUsers(), getBranches()])
      .then(([u, b]) => {
        if (cancelled) return;
        setUsers(u);
        setBranches(b);
      })
      .catch((err) => !cancelled && setLoadError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const branchName = (id) =>
    id == null ? 'All Branches' : branches.find((b) => b.id === id)?.name || '-';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      const matchQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q);
      const matchRole = roleFilter === 'All' || u.role === roleFilter;
      const matchStatus = statusFilter === 'All' || u.status === statusFilter;
      const matchBranch = branchId == null || Number(u.branch_id) === Number(branchId);
      return matchQuery && matchRole && matchStatus && matchBranch;
    });
  }, [users, query, roleFilter, statusFilter, branchId]);

  const activeCount = filtered.filter((u) => u.status === 'Active').length;

  const openAdd = () => {
    setFormError('');
    setShowPassword(false);
    setModal({ mode: 'add', form: { ...EMPTY_FORM } });
  };

  const openEdit = (user) => {
    setFormError('');
    setShowPassword(false);
    setModal({ mode: 'edit', form: { ...user, username: user.username || '', password: '' } });
  };

  const closeModal = () => {
    setModal(null);
    setFormError('');
    setShowPassword(false);
  };

  const updateForm = (field, value) =>
    setModal((prev) => {
      const next = { ...prev.form, [field]: value };
      if (field === 'name' && prev.mode === 'add' && !prev.usernameEdited) {
        next.username = String(value || '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '.')
          .replace(/^\.+|\.+$/g, '');
      }
      return {
        ...prev,
        usernameEdited: field === 'username' ? true : prev.usernameEdited,
        form: next,
      };
    });

  const refresh = async () => setUsers(await getUsers());

  const handleSave = async () => {
    const { form, mode } = modal;
    const cleanUsername = String(form.username || '').trim().replace(/^@+/, '').toLowerCase();
    if (!form.name.trim()) return setFormError('Name is required.');
    if (!cleanUsername || cleanUsername.length < 3 || !/^[a-z0-9._-]+$/.test(cleanUsername)) {
      return setFormError('Username must be at least 3 characters (letters, numbers, ., _, -).');
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim()))
      return setFormError('Enter a valid email address.');
    if (mode === 'add' && (!form.password || form.password.length < 6)) {
      return setFormError('Password must be at least 6 characters.');
    }
    if (mode === 'edit' && form.password && form.password.length < 6) {
      return setFormError('New password must be at least 6 characters.');
    }

    setSaving(true);
    setFormError('');
    try {
      const payload = {
        name: form.name,
        username: cleanUsername,
        email: form.email,
        role: form.role,
        branch_id: form.branch_id,
        status: form.status,
        twoFactorEnabled: Boolean(form.twoFactorEnabled),
        ...(form.password ? { password: form.password } : {}),
      };
      if (mode === 'add') {
        const created = await createUser(payload);
        setCreatedBanner({
          title: `Account created for ${created.name}`,
          username: created.username,
          email: created.email,
          password: form.password,
          role: created.role,
        });
      } else {
        const updated = await updateUser(form.id, payload);
        if (form.password) {
          setCreatedBanner({
            title: `Password updated for ${updated.name}`,
            username: updated.username,
            email: updated.email,
            password: form.password,
            role: updated.role,
          });
        }
      }
      await refresh();
      closeModal();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const copyBannerCredentials = () => {
    if (!createdBanner) return;
    const text = `Streamline Tech ERP Login\nRole: ${createdBanner.role}\nUsername: ${createdBanner.username}\nEmail: ${createdBanner.email}\nPassword: ${createdBanner.password}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 2000);
  };

  const toggleStatus = async (user) => {
    await setUserStatus(user.id, user.status === 'Active' ? 'Inactive' : 'Active');
    await refresh();
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading users...</p>;
  }
  if (loadError) {
    return <p className="text-sm font-medium text-rose-600">{loadError}</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <p className="text-sm font-medium text-slate-500">{filtered.length} users · {activeCount} active</p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-60 max-w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, username, email"
              className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-8 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8]"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#142B4A] outline-none focus:border-[#3478C8]"
          >
            <option value="All">All roles</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#142B4A] outline-none focus:border-[#3478C8]"
          >
            <option value="All">All status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add user
          </button>
        </div>
      </div>

      {createdBanner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <div>
            <p className="font-bold text-emerald-950">{createdBanner.title}</p>
            <p className="mt-0.5">
              Username: <strong className="font-semibold">@{createdBanner.username}</strong> · Email:{' '}
              <strong className="font-semibold">{createdBanner.email}</strong> · Password:{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-semibold text-[#142B4A]">
                {createdBanner.password}
              </code>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copyBannerCredentials}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              {copiedCreds ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedCreds ? 'Copied' : 'Copy login details'}
            </button>
            <button
              type="button"
              onClick={() => setCreatedBanner(null)}
              className="text-emerald-700 underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-[#F3F6FB] text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">User</th>
              <th className="px-5 py-3">Role</th>
              <th className="px-5 py-3">Branch</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                  No users match your filters.
                </td>
              </tr>
            )}
            {filtered.map((u) => (
              <tr key={u.id} className="hover:bg-[#F3F6FB]/60">
                <td className="px-5 py-3">
                  <p className="font-semibold text-[#142B4A]">{u.name}</p>
                  <p className="text-xs text-slate-400">
                    {u.username ? `@${u.username} · ` : ''}{u.email}
                  </p>
                </td>
                <td className="px-5 py-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      ROLE_STYLES[u.role] || 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {u.role}
                  </span>
                </td>
                <td className="px-5 py-3 text-slate-600">{branchName(u.branch_id)}</td>
                <td className="px-5 py-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      u.status === 'Active'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {u.status}
                  </span>
                </td>
                <td className="px-5 py-3">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      className="rounded-lg border border-[#E2E8F0] p-2 text-[#142B4A] hover:bg-[#F3F6FB]"
                      aria-label={`Edit ${u.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStatus(u)}
                      className="rounded-lg border border-[#E2E8F0] p-2 text-[#142B4A] hover:bg-[#F3F6FB]"
                      aria-label={`${u.status === 'Active' ? 'Deactivate' : 'Activate'} ${u.name}`}
                      title={u.status === 'Active' ? 'Deactivate' : 'Activate'}
                    >
                      <Power className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#142B4A]">
                {modal.mode === 'add' ? 'Add user' : 'Edit user'}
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
                  Full name
                </label>
                <input
                  className={inputClass}
                  placeholder="e.g. Priya Joshi"
                  value={modal.form.name}
                  onChange={(e) => updateForm('name', e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">
                    Username
                  </label>
                  <input
                    className={inputClass}
                    placeholder="e.g. priya.joshi"
                    value={modal.form.username || ''}
                    onChange={(e) => updateForm('username', e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Email</label>
                  <input
                    type="email"
                    className={inputClass}
                    placeholder="priya@streamline.edu"
                    value={modal.form.email}
                    onChange={(e) => updateForm('email', e.target.value)}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-500">
                    {modal.mode === 'add' ? 'Password' : 'New password (optional)'}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      updateForm('password', generateTempPassword());
                      setShowPassword(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3478C8] hover:underline"
                  >
                    <KeyRound className="h-3 w-3" />
                    Generate strong password
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className={`${inputClass} pr-10`}
                    placeholder={
                      modal.mode === 'add'
                        ? 'Minimum 6 characters'
                        : 'Leave blank to keep existing password'
                    }
                    value={modal.form.password || ''}
                    onChange={(e) => updateForm('password', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#142B4A]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Role</label>
                  <select
                    className={inputClass}
                    value={modal.form.role}
                    onChange={(e) => updateForm('role', e.target.value)}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Branch</label>
                  <select
                    className={inputClass}
                    value={modal.form.branch_id ?? ''}
                    onChange={(e) =>
                      updateForm('branch_id', e.target.value === '' ? null : Number(e.target.value))
                    }
                  >
                    <option value="">All Branches</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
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
              {modal.mode === 'add' && (
                <label className="flex items-center gap-2 pt-1 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(modal.form.twoFactorEnabled)}
                    onChange={(e) => updateForm('twoFactorEnabled', e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#3478C8]"
                  />
                  Require 2-Step Verification on first sign-in
                </label>
              )}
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
                {saving ? 'Saving...' : modal.mode === 'add' ? 'Add user' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}