import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  GraduationCap,
  MessageSquare,
  Pencil,
  Search,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ADMISSIONS_STORAGE_KEY, INITIAL_ADMISSIONS } from './AdmissionsPage';
import { getAcademics } from '../api/academicsApi';
import { getBranches, getUsers, updateUser } from '../api/superAdminApi';
import {
  emitErpSync,
  ERP_SYNC_EVENT,
  loadErpSyncState,
  normalizeTrainerIdentity,
  pushErpNotification,
  saveSyncedBranchOwnerProfile,
  saveSyncedTrainerProfile,
} from '../../../utils/erpSyncStore';

const inputClass =
  'w-full rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#142B4A] outline-none focus:border-[#3478C8]';

function loadAdmissions() {
  try {
    const raw = localStorage.getItem(ADMISSIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to bundled admissions seed
  }
  return INITIAL_ADMISSIONS.map((a) => ({ ...a }));
}

function readPhotoDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export default function ProfilesManagementPage({
  branchId,
  branchName,
  initialTarget = null,
  onClearInitialTarget,
}) {
  const [tab, setTab] = useState(
    initialTarget?.role === 'Branch Owner'
      ? 'branch-owners'
      : initialTarget?.role === 'Trainer / Mentor'
        ? 'trainers'
        : 'students',
  );
  const [admissions, setAdmissions] = useState(loadAdmissions);
  const [users, setUsers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [courses, setCourses] = useState([]);
  const [syncState, setSyncState] = useState(() => loadErpSyncState());

  const [search, setSearch] = useState('');
  const [onlyWithQueries, setOnlyWithQueries] = useState(false);
  const [toast, setToast] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [editingStudent, setEditingStudent] = useState(null);
  const [editingOwner, setEditingOwner] = useState(null);
  const [editingTrainer, setEditingTrainer] = useState(null);

  useEffect(() => {
    Promise.all([getUsers(), getBranches(), getAcademics()])
      .then(([u, b, acad]) => {
        setUsers(u || []);
        setBranches(b || []);
        setCourses((acad.courses || []).filter((c) => c.status === 'Active'));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const refresh = () => {
      setSyncState(loadErpSyncState());
      setAdmissions(loadAdmissions());
    };
    window.addEventListener(ERP_SYNC_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const branchNameForId = useCallback(
    (bId) => branches.find((b) => Number(b.id) === Number(bId))?.name || 'Pune',
    [branches],
  );

  const queries = useMemo(
    () => syncState.studentQueries || [],
    [syncState.studentQueries],
  );

  const getStudentOpenQueries = useCallback(
    (student) =>
      queries.filter((q) => {
        if ((q.requesterRole || 'Student') !== 'Student' || q.status === 'Closed') {
          return false;
        }
        const idMatch = q.studentId && q.studentId === student.studentId;
        const nameMatch =
          q.studentName &&
          q.studentName.toLowerCase() === (student.fullName || '').toLowerCase();
        return idMatch || nameMatch;
      }),
    [queries],
  );

  const mergedBranchOwners = useMemo(() => {
    const syncedList = syncState.branchOwnerProfiles || [];
    const userOwners = users.filter((u) => u.role === 'Branch Owner');
    const byEmail = new Map();

    for (const bo of syncedList) {
      const key = (bo.email || bo.name || bo.id).toLowerCase();
      byEmail.set(key, { ...bo });
    }
    for (const u of userOwners) {
      const key = (u.email || u.name || String(u.id)).toLowerCase();
      const existing = byEmail.get(key) || {};
      byEmail.set(key, {
        ...existing,
        id: existing.id || `BO-${u.id}`,
        userId: u.id,
        name: existing.name || u.name,
        username: existing.username || u.username || '',
        email: u.email,
        branch_id: u.branch_id ?? existing.branch_id ?? 1,
        branch: branchNameForId(u.branch_id ?? existing.branch_id ?? 1),
        status: u.status || existing.status || 'Active',
        role: existing.role || 'Branch Owner',
        phone: existing.phone || '',
        photo: existing.photo || '',
      });
    }
    return Array.from(byEmail.values());
  }, [syncState.branchOwnerProfiles, users, branchNameForId]);

  const getOwnerOpenQueries = useCallback(
    (owner) =>
      queries.filter((q) => {
        if (q.requesterRole !== 'Branch Owner' || q.status === 'Closed') return false;
        const emailMatch =
          q.requesterEmail &&
          owner.email &&
          q.requesterEmail.toLowerCase() === owner.email.toLowerCase();
        const nameMatch =
          q.studentName &&
          owner.name &&
          q.studentName.toLowerCase() === owner.name.toLowerCase();
        return emailMatch || nameMatch;
      }),
    [queries],
  );

  const mergedTrainers = useMemo(() => {
    const syncedList = syncState.trainerProfiles || [];
    const userTrainers = users.filter((u) => u.role === 'Trainer / Mentor');
    const byKey = new Map();

    for (const t of syncedList) {
      const key = (t.email || normalizeTrainerIdentity(t.name) || t.id).toLowerCase();
      byKey.set(key, { ...t });
    }
    for (const u of userTrainers) {
      const uEmailKey = (u.email || '').toLowerCase();
      const uNameKey = normalizeTrainerIdentity(u.name);
      const existingEntry = Array.from(byKey.entries()).find(
        ([k, val]) =>
          k === uEmailKey ||
          normalizeTrainerIdentity(val.name) === uNameKey,
      );
      const key = existingEntry ? existingEntry[0] : (uEmailKey || uNameKey || String(u.id));
      const existing = existingEntry ? existingEntry[1] : {};
      byKey.set(key, {
        ...existing,
        id: existing.id || `TR-${u.id}`,
        userId: u.id,
        name: existing.name || u.name,
        username: existing.username || u.username || '',
        email: existing.email || u.email,
        branch_id: u.branch_id ?? existing.branch_id ?? 1,
        branch: branchNameForId(u.branch_id ?? existing.branch_id ?? 1),
        specialization: existing.specialization || 'Technical Training',
        status: u.status || existing.status || 'Active',
        role: 'Trainer / Mentor',
        phone: existing.phone || '',
        photo: existing.photo || '',
      });
    }
    return Array.from(byKey.values());
  }, [syncState.trainerProfiles, users, branchNameForId]);

  const getTrainerOpenQueries = useCallback(
    (trainer) =>
      queries.filter((q) => {
        if (q.requesterRole !== 'Trainer / Mentor' || q.status === 'Closed') return false;
        const emailMatch =
          q.requesterEmail &&
          trainer.email &&
          q.requesterEmail.toLowerCase() === trainer.email.toLowerCase();
        const nameMatch =
          q.studentName &&
          trainer.name &&
          normalizeTrainerIdentity(q.studentName) === normalizeTrainerIdentity(trainer.name);
        return emailMatch || nameMatch;
      }),
    [queries],
  );

  // Auto-open edit modal if jumped directly from Communication -> Edit Profile
  useEffect(() => {
    if (!initialTarget) return;
    const iden = String(initialTarget.identifier || '').toLowerCase();
    if (initialTarget.role === 'Branch Owner') {
      setTab('branch-owners');
      const match = mergedBranchOwners.find(
        (bo) =>
          (bo.email && bo.email.toLowerCase() === iden) ||
          (bo.name && bo.name.toLowerCase() === iden),
      );
      if (match) {
        setEditingOwner({ ...match, previousEmail: match.email });
        onClearInitialTarget?.();
      }
    } else if (initialTarget.role === 'Trainer / Mentor') {
      setTab('trainers');
      const match = mergedTrainers.find(
        (tr) =>
          (tr.email && tr.email.toLowerCase() === iden) ||
          (tr.name && normalizeTrainerIdentity(tr.name) === normalizeTrainerIdentity(iden)),
      );
      if (match) {
        setEditingTrainer({ ...match, previousEmail: match.email });
        onClearInitialTarget?.();
      }
    } else {
      setTab('students');
      const match = admissions.find(
        (s) =>
          (s.studentId && s.studentId.toLowerCase() === iden) ||
          (s.email && s.email.toLowerCase() === iden) ||
          (s.fullName && s.fullName.toLowerCase() === iden),
      );
      if (match) {
        setEditingStudent({ ...match, previousEmail: match.email });
        onClearInitialTarget?.();
      }
    }
  }, [initialTarget, mergedBranchOwners, mergedTrainers, admissions, onClearInitialTarget]);

  const visibleStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return admissions.filter((s) => {
      if (branchId != null && Number(s.branch_id) !== Number(branchId)) return false;
      const stuQueries = getStudentOpenQueries(s);
      if (onlyWithQueries && !stuQueries.some((x) => x.status === 'Open')) return false;
      if (!q) return true;
      return (
        (s.fullName || '').toLowerCase().includes(q) ||
        (s.studentId || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.course || '').toLowerCase().includes(q)
      );
    });
  }, [admissions, branchId, search, onlyWithQueries, getStudentOpenQueries]);

  const visibleOwners = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedBranchOwners.filter((bo) => {
      if (branchId != null && Number(bo.branch_id) !== Number(branchId)) return false;
      const boQueries = getOwnerOpenQueries(bo);
      if (onlyWithQueries && !boQueries.some((x) => x.status === 'Open')) return false;
      if (!q) return true;
      return (
        (bo.name || '').toLowerCase().includes(q) ||
        (bo.email || '').toLowerCase().includes(q) ||
        (bo.branch || '').toLowerCase().includes(q)
      );
    });
  }, [mergedBranchOwners, branchId, search, onlyWithQueries, getOwnerOpenQueries]);

  const openQueryStudentCount = admissions.filter((s) =>
    getStudentOpenQueries(s).some((q) => q.status === 'Open'),
  ).length;
  const openQueryOwnerCount = mergedBranchOwners.filter((bo) =>
    getOwnerOpenQueries(bo).some((q) => q.status === 'Open'),
  ).length;
  const visibleTrainers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedTrainers.filter((tr) => {
      if (branchId != null && Number(tr.branch_id) !== Number(branchId)) return false;
      const trQueries = getTrainerOpenQueries(tr);
      if (onlyWithQueries && !trQueries.some((x) => x.status === 'Open')) return false;
      if (!q) return true;
      return (
        (tr.name || '').toLowerCase().includes(q) ||
        (tr.email || '').toLowerCase().includes(q) ||
        (tr.specialization || '').toLowerCase().includes(q) ||
        (tr.branch || '').toLowerCase().includes(q)
      );
    });
  }, [mergedTrainers, branchId, search, onlyWithQueries, getTrainerOpenQueries]);
  const openQueryTrainerCount = mergedTrainers.filter((tr) =>
    getTrainerOpenQueries(tr).some((q) => q.status === 'Open'),
  ).length;

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    if (!editingStudent) return;
    const first = String(editingStudent.firstName || '').trim();
    const last = String(editingStudent.lastName || '').trim();
    const email = String(editingStudent.email || '').trim().toLowerCase();
    if (!first || !last || !email) {
      setFormError('First name, last name, and email are required.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const fullName = `${first} ${last}`.trim();
      const chosenBranchId = Number(editingStudent.branch_id) || 1;
      const chosenBranchName = branchNameForId(chosenBranchId);

      const updatedRecord = {
        ...editingStudent,
        firstName: first,
        lastName: last,
        fullName,
        email,
        branch_id: chosenBranchId,
        branchName: chosenBranchName,
        city: String(editingStudent.city || chosenBranchName).trim(),
        recordedBy: 'Admin & Admissions Office',
      };
      delete updatedRecord.previousEmail;

      const nextList = admissions.map((a) =>
        a.id === updatedRecord.id || a.studentId === updatedRecord.studentId
          ? updatedRecord
          : a,
      );
      localStorage.setItem(ADMISSIONS_STORAGE_KEY, JSON.stringify(nextList));
      setAdmissions(nextList);

      const linkedUser = users.find(
        (u) =>
          u.role === 'Student' &&
          (u.email?.toLowerCase() === (editingStudent.previousEmail || '').toLowerCase() ||
            u.email?.toLowerCase() === email),
      );
      if (linkedUser) {
        await updateUser(linkedUser.id, {
          name: fullName,
          username: linkedUser.username || editingStudent.username || email.split('@')[0],
          email,
          role: 'Student',
          branch_id: chosenBranchId,
          status: linkedUser.status || 'Active',
        });
        setUsers(await getUsers());
      }

      pushErpNotification({
        roles: ['Student'],
        branch: chosenBranchName,
        type: 'profile',
        title: 'Student Profile Updated by Admin',
        message: `Admin updated your profile details (${fullName}).`,
        recipientCodes: [updatedRecord.studentId],
        recipientNames: [fullName],
        studentCode: updatedRecord.studentId,
      });
      emitErpSync();
      setEditingStudent(null);
      setToast(`Updated profile for ${fullName}. Reflected on Student Portal.`);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOwner = async (e) => {
    e.preventDefault();
    if (!editingOwner) return;
    const cleanName = String(editingOwner.name || '').trim();
    const cleanEmail = String(editingOwner.email || '').trim().toLowerCase();
    const cleanUsername =
      String(editingOwner.username || '')
        .trim()
        .toLowerCase() || cleanEmail.split('@')[0];

    if (!cleanName || !cleanEmail) {
      setFormError('Full name and email are required.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const chosenBranchId = Number(editingOwner.branch_id) || 1;
      const chosenBranch = branchNameForId(chosenBranchId);

      saveSyncedBranchOwnerProfile(
        {
          ...editingOwner,
          name: cleanName,
          username: cleanUsername,
          email: cleanEmail,
          branch_id: chosenBranchId,
          branch: chosenBranch,
        },
        editingOwner.previousEmail,
      );

      const linkedUser = users.find(
        (u) =>
          u.role === 'Branch Owner' &&
          (u.id === editingOwner.userId ||
            u.email?.toLowerCase() === (editingOwner.previousEmail || '').toLowerCase() ||
            u.email?.toLowerCase() === cleanEmail),
      );
      if (linkedUser) {
        await updateUser(linkedUser.id, {
          name: cleanName,
          username: cleanUsername,
          email: cleanEmail,
          role: 'Branch Owner',
          branch_id: chosenBranchId,
          status: editingOwner.status || linkedUser.status || 'Active',
        });
        setUsers(await getUsers());
      }

      setSyncState(loadErpSyncState());
      setEditingOwner(null);
      setToast(`Updated Branch Owner profile for ${cleanName}. Reflected on Branch Owner Portal.`);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTrainer = async (e) => {
    e.preventDefault();
    if (!editingTrainer) return;
    const cleanName = String(editingTrainer.name || '').trim();
    const cleanEmail = String(editingTrainer.email || '').trim().toLowerCase();
    const cleanUsername =
      String(editingTrainer.username || '')
        .trim()
        .toLowerCase() || cleanEmail.split('@')[0];

    if (!cleanName || !cleanEmail) {
      setFormError('Full name and email are required.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const chosenBranchId = Number(editingTrainer.branch_id) || 1;
      const chosenBranch = branchNameForId(chosenBranchId);

      saveSyncedTrainerProfile(
        {
          ...editingTrainer,
          name: cleanName,
          username: cleanUsername,
          email: cleanEmail,
          branch_id: chosenBranchId,
          branch: chosenBranch,
        },
        editingTrainer.previousEmail,
      );

      const linkedUser = users.find(
        (u) =>
          u.role === 'Trainer / Mentor' &&
          (u.id === editingTrainer.userId ||
            u.email?.toLowerCase() === (editingTrainer.previousEmail || '').toLowerCase() ||
            u.email?.toLowerCase() === cleanEmail),
      );
      if (linkedUser) {
        await updateUser(linkedUser.id, {
          name: cleanName,
          username: cleanUsername,
          email: cleanEmail,
          role: 'Trainer / Mentor',
          branch_id: chosenBranchId,
          status: editingTrainer.status || linkedUser.status || 'Active',
        });
        setUsers(await getUsers());
      }

      setSyncState(loadErpSyncState());
      setEditingTrainer(null);
      setToast(`Updated Trainer profile for ${cleanName}. Reflected on Trainer Portal.`);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs + Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('students')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'students'
                ? 'bg-[#142B4A] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:text-[#142B4A]'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            Student Profiles ({visibleStudents.length})
            {openQueryStudentCount > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-[#142B4A]">
                {openQueryStudentCount} query
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('branch-owners')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'branch-owners'
                ? 'bg-[#142B4A] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:text-[#142B4A]'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Branch Owner Profiles ({visibleOwners.length})
            {openQueryOwnerCount > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-[#142B4A]">
                {openQueryOwnerCount} query
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('trainers')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold ${
              tab === 'trainers'
                ? 'bg-[#142B4A] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:text-[#142B4A]'
            }`}
          >
            <Users className="h-4 w-4" />
            Trainer Profiles ({visibleTrainers.length})
            {openQueryTrainerCount > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-[#142B4A]">
                {openQueryTrainerCount} query
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyWithQueries((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
              onlyWithQueries
                ? 'border-amber-400 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Only Open Queries
          </button>

          <div className="relative w-64 max-w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, email..."
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F3F6FB]/60 py-2 pl-9 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8] focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* STUDENTS TAB */}
      {tab === 'students' && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibleStudents.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No students match the selected filter ({branchName || 'All Branches'}).
            </div>
          ) : (
            visibleStudents.map((stu) => {
              const stuQueries = getStudentOpenQueries(stu);
              const openQ = stuQueries.find((q) => q.status === 'Open') || stuQueries[0];
              return (
                <article
                  key={stu.id || stu.studentId}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {stu.photoUrl ? (
                          <img
                            src={stu.photoUrl}
                            alt={stu.fullName}
                            className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#142B4A] text-xs font-bold text-white">
                            {(stu.fullName || 'ST').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-[#142B4A]">
                            {stu.fullName}
                          </h3>
                          <p className="truncate text-xs text-slate-500">
                            {stu.studentId} · {stu.branchName}
                          </p>
                        </div>
                      </div>
                      {openQ && openQ.status === 'Open' && (
                        <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Query Open
                        </span>
                      )}
                    </div>

                    <div className="mt-3 space-y-1 text-xs text-slate-600">
                      <p>
                        <strong className="text-[#142B4A]">Course:</strong> {stu.course} ({stu.batch})
                      </p>
                      <p className="truncate">
                        <strong className="text-[#142B4A]">Email:</strong> {stu.email}
                      </p>
                      <p>
                        <strong className="text-[#142B4A]">Phone:</strong> {stu.phone}
                      </p>
                    </div>

                    {openQ && (
                      <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-amber-900">
                        <p className="font-semibold">Latest Query: {openQ.subject}</p>
                        <p className="line-clamp-2 text-amber-800">{openQ.message}</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setFormError('');
                        setEditingStudent({ ...stu, previousEmail: stu.email });
                      }}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Student Profile
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* BRANCH OWNERS TAB */}
      {tab === 'branch-owners' && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibleOwners.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No branch owner profiles match the selected filter.
            </div>
          ) : (
            visibleOwners.map((bo) => {
              const boQueries = getOwnerOpenQueries(bo);
              const openQ = boQueries.find((q) => q.status === 'Open') || boQueries[0];
              return (
                <article
                  key={bo.id || bo.email}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {bo.photo ? (
                          <img
                            src={bo.photo}
                            alt={bo.name}
                            className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#3478C8] text-xs font-bold text-white">
                            {(bo.name || 'BO').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-[#142B4A]">
                            {bo.name}
                          </h3>
                          <p className="truncate text-xs text-slate-500">
                            Branch: {bo.branch || branchNameForId(bo.branch_id)}
                          </p>
                        </div>
                      </div>
                      {openQ && openQ.status === 'Open' ? (
                        <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Query Open
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          {bo.status || 'Active'}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 space-y-1 text-xs text-slate-600">
                      <p className="truncate">
                        <strong className="text-[#142B4A]">Email:</strong> {bo.email}
                      </p>
                      <p>
                        <strong className="text-[#142B4A]">Phone:</strong> {bo.phone || 'Not added'}
                      </p>
                      <p>
                        <strong className="text-[#142B4A]">Username:</strong> @{bo.username || 'branch.owner'}
                      </p>
                    </div>

                    {openQ && (
                      <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-amber-900">
                        <p className="font-semibold">Latest Query: {openQ.subject}</p>
                        <p className="line-clamp-2 text-amber-800">{openQ.message}</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setFormError('');
                        setEditingOwner({ ...bo, previousEmail: bo.email });
                      }}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Branch Owner Profile
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TRAINERS TAB */}
      {tab === 'trainers' && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibleTrainers.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No trainer profiles match the selected filter.
            </div>
          ) : (
            visibleTrainers.map((tr) => {
              const trQueries = getTrainerOpenQueries(tr);
              const openQ = trQueries.find((q) => q.status === 'Open') || trQueries[0];
              return (
                <article
                  key={tr.id || tr.email}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {tr.photo ? (
                          <img
                            src={tr.photo}
                            alt={tr.name}
                            className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#142B4A] text-xs font-bold text-white">
                            {(tr.name || 'TR').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-[#142B4A]">
                            {tr.name}
                          </h3>
                          <p className="truncate text-xs text-slate-500">
                            {tr.specialization || 'Trainer'} · {tr.branch || branchNameForId(tr.branch_id)}
                          </p>
                        </div>
                      </div>
                      {openQ && openQ.status === 'Open' ? (
                        <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Query Open
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          {tr.status || 'Active'}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 space-y-1 text-xs text-slate-600">
                      <p className="truncate">
                        <strong className="text-[#142B4A]">Email:</strong> {tr.email}
                      </p>
                      <p>
                        <strong className="text-[#142B4A]">Phone:</strong> {tr.phone || 'Not added'}
                      </p>
                      <p>
                        <strong className="text-[#142B4A]">Username:</strong> @{tr.username || 'trainer'}
                      </p>
                    </div>

                    {openQ && (
                      <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-amber-900">
                        <p className="font-semibold">Latest Query: {openQ.subject}</p>
                        <p className="line-clamp-2 text-amber-800">{openQ.message}</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setFormError('');
                        setEditingTrainer({ ...tr, previousEmail: tr.email });
                      }}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#3478C8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Trainer Profile
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* EDIT STUDENT MODAL */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#142B4A]">
                  Edit Student Profile · {editingStudent.studentId}
                </h3>
                <p className="text-xs text-slate-500">
                  Updates sync immediately to the Student Portal profile.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[#F3F6FB] p-3">
                {editingStudent.photoUrl ? (
                  <img
                    src={editingStudent.photoUrl}
                    alt={editingStudent.fullName}
                    className="h-14 w-14 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#142B4A] text-sm font-bold text-white">
                    {(editingStudent.firstName?.[0] || '') + (editingStudent.lastName?.[0] || '')}
                  </div>
                )}
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5 text-[#3478C8]" />
                  Change Photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const url = await readPhotoDataUrl(file);
                      if (url) setEditingStudent((s) => ({ ...s, photoUrl: url }));
                    }}
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">First Name *</label>
                  <input
                    className={inputClass}
                    value={editingStudent.firstName || ''}
                    onChange={(e) => setEditingStudent((s) => ({ ...s, firstName: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Last Name *</label>
                  <input
                    className={inputClass}
                    value={editingStudent.lastName || ''}
                    onChange={(e) => setEditingStudent((s) => ({ ...s, lastName: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Gender</label>
                  <select
                    className={inputClass}
                    value={editingStudent.gender || 'Male'}
                    onChange={(e) => setEditingStudent((s) => ({ ...s, gender: e.target.value }))}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Date of Birth</label>
                  <input
                    type="date"
                    className={inputClass}
                    value={editingStudent.dob || ''}
                    onChange={(e) => setEditingStudent((s) => ({ ...s, dob: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Email *</label>
                  <input
                    type="email"
                    className={inputClass}
                    value={editingStudent.email || ''}
                    onChange={(e) => setEditingStudent((s) => ({ ...s, email: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Phone</label>
                  <input
                    className={inputClass}
                    value={editingStudent.phone || ''}
                    onChange={(e) => setEditingStudent((s) => ({ ...s, phone: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Branch</label>
                  <select
                    className={inputClass}
                    value={editingStudent.branch_id ?? 1}
                    onChange={(e) =>
                      setEditingStudent((s) => ({ ...s, branch_id: Number(e.target.value) }))
                    }
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Course</label>
                  <select
                    className={inputClass}
                    value={editingStudent.course || ''}
                    onChange={(e) => setEditingStudent((s) => ({ ...s, course: e.target.value }))}
                  >
                    {!courses.some((c) => c.name === editingStudent.course) && editingStudent.course && (
                      <option value={editingStudent.course}>{editingStudent.course}</option>
                    )}
                    {courses.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Batch</label>
                  <input
                    className={inputClass}
                    value={editingStudent.batch || ''}
                    onChange={(e) => setEditingStudent((s) => ({ ...s, batch: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">City</label>
                  <input
                    className={inputClass}
                    value={editingStudent.city || ''}
                    onChange={(e) => setEditingStudent((s) => ({ ...s, city: e.target.value }))}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Address</label>
                  <input
                    className={inputClass}
                    value={editingStudent.address || ''}
                    onChange={(e) => setEditingStudent((s) => ({ ...s, address: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Guardian Name</label>
                  <input
                    className={inputClass}
                    value={editingStudent.guardianName || ''}
                    onChange={(e) => setEditingStudent((s) => ({ ...s, guardianName: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Guardian Phone</label>
                  <input
                    className={inputClass}
                    value={editingStudent.guardianPhone || ''}
                    onChange={(e) => setEditingStudent((s) => ({ ...s, guardianPhone: e.target.value }))}
                  />
                </div>
              </div>

              {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A] disabled:opacity-60"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : 'Save Student Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT BRANCH OWNER MODAL */}
      {editingOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#142B4A]">
                  Edit Branch Owner Profile
                </h3>
                <p className="text-xs text-slate-500">
                  Changes sync directly to the Branch Owner Portal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOwner(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveOwner} className="mt-4 space-y-3.5">
              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[#F3F6FB] p-3">
                {editingOwner.photo ? (
                  <img
                    src={editingOwner.photo}
                    alt={editingOwner.name}
                    className="h-14 w-14 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#3478C8] text-sm font-bold text-white">
                    {(editingOwner.name || 'BO').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5 text-[#3478C8]" />
                  Change Photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const url = await readPhotoDataUrl(file);
                      if (url) setEditingOwner((o) => ({ ...o, photo: url }));
                    }}
                  />
                </label>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Full Name *</label>
                <input
                  className={inputClass}
                  value={editingOwner.name || ''}
                  onChange={(e) => setEditingOwner((o) => ({ ...o, name: e.target.value }))}
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Email *</label>
                  <input
                    type="email"
                    className={inputClass}
                    value={editingOwner.email || ''}
                    onChange={(e) => setEditingOwner((o) => ({ ...o, email: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Phone</label>
                  <input
                    className={inputClass}
                    value={editingOwner.phone || ''}
                    onChange={(e) => setEditingOwner((o) => ({ ...o, phone: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Assigned Branch</label>
                  <select
                    className={inputClass}
                    value={editingOwner.branch_id ?? 1}
                    onChange={(e) =>
                      setEditingOwner((o) => ({ ...o, branch_id: Number(e.target.value) }))
                    }
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Status</label>
                  <select
                    className={inputClass}
                    value={editingOwner.status || 'Active'}
                    onChange={(e) => setEditingOwner((o) => ({ ...o, status: e.target.value }))}
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingOwner(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A] disabled:opacity-60"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : 'Save Branch Owner Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT TRAINER MODAL */}
      {editingTrainer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#142B4A]">
                  Edit Trainer Profile
                </h3>
                <p className="text-xs text-slate-500">
                  Updates sync directly to the Trainer Portal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTrainer(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTrainer} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Full Name *</label>
                <input
                  className={inputClass}
                  value={editingTrainer.name || ''}
                  onChange={(e) => setEditingTrainer((t) => ({ ...t, name: e.target.value }))}
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Email *</label>
                  <input
                    type="email"
                    className={inputClass}
                    value={editingTrainer.email || ''}
                    onChange={(e) => setEditingTrainer((t) => ({ ...t, email: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Phone</label>
                  <input
                    className={inputClass}
                    value={editingTrainer.phone || ''}
                    onChange={(e) => setEditingTrainer((t) => ({ ...t, phone: e.target.value }))}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Specialization</label>
                  <input
                    className={inputClass}
                    value={editingTrainer.specialization || ''}
                    onChange={(e) => setEditingTrainer((t) => ({ ...t, specialization: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Assigned Branch</label>
                  <select
                    className={inputClass}
                    value={editingTrainer.branch_id ?? 1}
                    onChange={(e) =>
                      setEditingTrainer((t) => ({ ...t, branch_id: Number(e.target.value) }))
                    }
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#142B4A]">Status</label>
                  <select
                    className={inputClass}
                    value={editingTrainer.status || 'Active'}
                    onChange={(e) => setEditingTrainer((t) => ({ ...t, status: e.target.value }))}
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingTrainer(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A] disabled:opacity-60"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : 'Save Trainer Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
