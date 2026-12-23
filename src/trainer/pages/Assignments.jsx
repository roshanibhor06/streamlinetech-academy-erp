import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Eye,
  Pencil,
  Trash2,
  ClipboardList,
  CheckCircle2,
  Clock,
  Upload,
  Download,
  FileCheck2,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import StatusPill from '../components/StatusPill';
import FormModal from '../components/FormModal';
import {
  ERP_SYNC_EVENT,
  loadErpSyncState,
  saveTrainerAssignment,
  deleteTrainerAssignment,
  verifySyncedAssignmentSubmission,
} from '../../utils/erpSyncStore';

const EMPTY_FORM = {
  title: '',
  course: 'Full Stack Development',
  batch: 'Full Stack Batch FS-24',
  dueDate: '',
  maxMarks: 50,
  description: '',
  status: 'Active',
  attachmentName: '',
  attachmentSize: '',
  attachmentDataUrl: '',
};

const STATUS_OPTIONS = ['Active', 'Closed'];

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-[#142B4A] outline-none focus:border-blue-400';

function readFileDataUrl(file) {
  if (!file || file.size > 1.5 * 1024 * 1024) return Promise.resolve('');
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function downloadFile(fileName, dataUrl, fallbackText) {
  const safeName = fileName || 'document.txt';
  if (dataUrl) {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = safeName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return;
  }
  const blob = new Blob([fallbackText || safeName], {
    type: 'text/plain;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function Assignments() {
  const [syncState, setSyncState] = useState(() => loadErpSyncState());
  const [activeTab, setActiveTab] = useState('assignments');
  const [search, setSearch] = useState('');
  const [subFilter, setSubFilter] = useState('All');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [verifyForm, setVerifyForm] = useState({
    status: 'Verified',
    marks: '',
    feedback: '',
  });
  const [bannerMsg, setBannerMsg] = useState('');

  useEffect(() => {
    const refresh = () => setSyncState(loadErpSyncState());
    window.addEventListener(ERP_SYNC_EVENT, refresh);
    return () => window.removeEventListener(ERP_SYNC_EVENT, refresh);
  }, []);

  const items = useMemo(
    () => syncState.trainerAssignments || [],
    [syncState.trainerAssignments],
  );
  const submissions = useMemo(
    () => syncState.assignmentSubmissions || [],
    [syncState.assignmentSubmissions],
  );

  const submissionCountsByAssignment = useMemo(() => {
    const counts = {};
    for (const s of submissions) {
      if (!counts[s.assignmentId]) {
        counts[s.assignmentId] = { total: 0, pending: 0, verified: 0 };
      }
      counts[s.assignmentId].total += 1;
      if (s.status === 'Sent for Verification') counts[s.assignmentId].pending += 1;
      if (s.status === 'Verified') counts[s.assignmentId].verified += 1;
    }
    return counts;
  }, [submissions]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.course || '').toLowerCase().includes(q) ||
        (a.batch || '').toLowerCase().includes(q),
    );
  }, [items, search]);

  const filteredSubmissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions
      .filter((s) => {
        if (subFilter !== 'All' && s.status !== subFilter) return false;
        if (!q) return true;
        return (
          (s.studentName || '').toLowerCase().includes(q) ||
          (s.assignmentTitle || '').toLowerCase().includes(q) ||
          (s.course || '').toLowerCase().includes(q) ||
          (s.fileName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.submittedOn || '').localeCompare(a.submittedOn || ''));
  }, [submissions, subFilter, search]);

  const summary =
    activeTab === 'assignments'
      ? [
          { label: 'Uploaded assignments', value: items.length, icon: ClipboardList },
          {
            label: 'Available to students',
            value: items.filter((a) => a.status === 'Active').length,
            icon: CheckCircle2,
          },
          {
            label: 'Awaiting verification',
            value: submissions.filter((s) => s.status === 'Sent for Verification').length,
            icon: Clock,
          },
        ]
      : [
          {
            label: 'Sent for Verification',
            value: submissions.filter((s) => s.status === 'Sent for Verification').length,
            icon: Clock,
          },
          {
            label: 'Verified',
            value: submissions.filter((s) => s.status === 'Verified').length,
            icon: CheckCircle2,
          },
          {
            label: 'Needs Revision',
            value: submissions.filter((s) => s.status === 'Needs Revision').length,
            icon: AlertCircle,
          },
        ];

  const notify = (msg) => {
    setBannerMsg(msg);
    setTimeout(() => setBannerMsg(''), 3500);
  };

  const openAdd = () => {
    setForm({
      ...EMPTY_FORM,
      dueDate: new Date().toISOString().slice(0, 10),
    });
    setModal({ mode: 'add' });
  };

  const openEdit = (item) => {
    setForm({
      title: item.title || '',
      course: item.course || '',
      batch: item.batch || '',
      dueDate: item.dueDate || '',
      maxMarks: item.maxMarks ?? 50,
      description: item.description || '',
      status: item.status || 'Active',
      attachmentName: item.attachmentName || '',
      attachmentSize: item.attachmentSize || '',
      attachmentDataUrl: item.attachmentDataUrl || '',
    });
    setModal({ mode: 'edit', item });
  };

  const openView = (item) => setModal({ mode: 'view', item });
  const openDelete = (item) => setModal({ mode: 'delete', item });

  const openVerify = (sub) => {
    setVerifyForm({
      status: sub.status === 'Needs Revision' ? 'Needs Revision' : 'Verified',
      marks: sub.marks !== null && sub.marks !== undefined ? String(sub.marks) : String(sub.maxMarks || 50),
      feedback: sub.feedback || '',
    });
    setModal({ mode: 'verify', submission: sub });
  };

  const closeModal = () => setModal(null);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleAttachmentChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileDataUrl(file);
    const sizeLabel =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    setForm((prev) => ({
      ...prev,
      attachmentName: file.name,
      attachmentSize: sizeLabel,
      attachmentDataUrl: dataUrl,
    }));
  };

  const handleSaveAssignment = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const saved = saveTrainerAssignment({
      ...(modal.mode === 'edit' ? { id: modal.item.id } : {}),
      ...form,
    });
    setSyncState(loadErpSyncState());
    closeModal();
    notify(
      modal.mode === 'add'
        ? `Uploaded "${saved.title}" to Student Assignment List.`
        : `Updated "${saved.title}".`,
    );
  };

  const handleDelete = () => {
    deleteTrainerAssignment(modal.item.id);
    setSyncState(loadErpSyncState());
    closeModal();
    notify('Assignment deleted.');
  };

  const handleSaveVerification = (e) => {
    e.preventDefault();
    if (!modal?.submission) return;
    verifySyncedAssignmentSubmission(modal.submission.id, {
      status: verifyForm.status,
      marks: verifyForm.status === 'Verified' ? verifyForm.marks : null,
      feedback: verifyForm.feedback,
      verifiedBy: 'Trainer / Mentor',
    });
    setSyncState(loadErpSyncState());
    closeModal();
    notify(
      `Marked "${modal.submission.assignmentTitle}" (${modal.submission.studentName}) as ${verifyForm.status}.`,
    );
  };

  const handleDownloadAssignment = (a) => {
    const fallback = [
      `STREAMLINE TECH ACADEMY - ASSIGNMENT BRIEF`,
      `Title: ${a.title}`,
      `Course: ${a.course}`,
      `Batch: ${a.batch}`,
      `Due Date: ${a.dueDate}`,
      ``,
      a.description || '',
    ].join('\n');
    downloadFile(a.attachmentName, a.attachmentDataUrl, fallback);
  };

  const handleDownloadSubmission = (sub) => {
    const fallback = [
      `STUDENT SUBMISSION COPY`,
      `Assignment: ${sub.assignmentTitle}`,
      `Student: ${sub.studentName} (${sub.studentId})`,
      `Submitted On: ${sub.submittedOn}`,
      `File: ${sub.fileName}`,
      sub.link ? `Link: ${sub.link}` : '',
      sub.comments ? `Comments: ${sub.comments}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    downloadFile(sub.fileName, sub.fileDataUrl, fallback);
  };

  const pendingVerificationCount = submissions.filter(
    (s) => s.status === 'Sent for Verification',
  ).length;

  return (
    <div className="space-y-6">
      {/* Header + Search + Upload CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#142B4A]">
            Assignments & Verification
          </h1>
          <p className="text-sm text-slate-500">
            Upload assignments for students to download, and verify submitted work.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-56 max-w-full">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'assignments'
                  ? 'Search assignments...'
                  : 'Search student or assignment...'
              }
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-[#142B4A] outline-none focus:border-[#3478C8]"
            />
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142B4A]"
          >
            <Upload size={15} />
            Upload Assignment
          </button>
        </div>
      </div>

      {bannerMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700">
          {bannerMsg}
        </div>
      )}

      {/* Clean Section Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('assignments')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'assignments'
              ? 'bg-[#142B4A] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-[#142B4A]'
          }`}
        >
          <ClipboardList size={15} />
          Uploaded Assignments ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('submissions')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'submissions'
              ? 'bg-[#142B4A] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:text-[#142B4A]'
          }`}
        >
          <FileCheck2 size={15} />
          Sent & Verified Tracking ({submissions.length})
          {pendingVerificationCount > 0 && (
            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-[#142B4A]">
              {pendingVerificationCount} pending
            </span>
          )}
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {summary.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4">
            <s.icon size={20} className="text-[#3478C8]" />
            <span className="text-xl font-bold text-[#142B4A]">{s.value}</span>
            <span className="text-xs text-slate-500">{s.label}</span>
          </div>
        ))}
      </div>

      {/* TAB 1: UPLOADED ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Assignment</th>
                  <th className="px-4 py-3">Batch</th>
                  <th className="px-4 py-3">Due date</th>
                  <th className="px-4 py-3">Uploaded file</th>
                  <th className="px-4 py-3">Submissions</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-8 text-center text-xs text-slate-400"
                    >
                      No assignments found. Click "Upload Assignment" to share one with students.
                    </td>
                  </tr>
                ) : (
                  rows.map((a) => {
                    const stats = submissionCountsByAssignment[a.id] || {
                      total: 0,
                      pending: 0,
                      verified: 0,
                    };
                    return (
                      <tr key={a.id} className="border-b border-slate-100">
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#142B4A]">{a.title}</p>
                          <p className="text-xs text-slate-400">
                            {a.id} · {a.course}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          {a.batch}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          {a.dueDate}
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadAssignment(a)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#3478C8] hover:underline"
                          >
                            <Download size={13} />
                            {a.attachmentName || 'Brief.txt'}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          {stats.total} received
                          {stats.pending > 0 && (
                            <span className="ml-1.5 font-semibold text-amber-600">
                              ({stats.pending} pending)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusPill status={a.status} />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex gap-1.5 text-slate-500">
                            <button
                              type="button"
                              onClick={() => openView(a)}
                              title="View"
                              className="rounded-lg bg-slate-100 p-2 hover:bg-slate-200"
                            >
                              <Eye size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(a)}
                              title="Edit"
                              className="rounded-lg bg-slate-100 p-2 hover:bg-slate-200"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openDelete(a)}
                              title="Delete"
                              className="rounded-lg bg-slate-100 p-2 hover:bg-rose-100 hover:text-rose-600"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <p className="p-4 text-xs text-slate-400">
            Showing {rows.length} of {items.length} uploaded assignments
          </p>
        </div>
      )}

      {/* TAB 2: SENT & VERIFIED TRACKING + VERIFICATION */}
      {activeTab === 'submissions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {['All', 'Sent for Verification', 'Verified', 'Needs Revision'].map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSubFilter(st)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    subFilter === st
                      ? 'bg-[#3478C8] text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:text-[#142B4A]'
                  }`}
                >
                  {st}
                </button>
              ),
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Assignment</th>
                    <th className="px-4 py-3">Submitted file</th>
                    <th className="px-4 py-3">Sent date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Marks</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSubmissions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-xs text-slate-400"
                      >
                        No student submissions match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredSubmissions.map((sub) => (
                      <tr key={sub.id} className="border-b border-slate-100">
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#142B4A]">
                            {sub.studentName}
                          </p>
                          <p className="text-xs text-slate-400">
                            {sub.studentId} · {sub.batch}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[#142B4A]">
                            {sub.assignmentTitle}
                          </p>
                          <p className="text-xs text-slate-400">{sub.course}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadSubmission(sub)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#3478C8] hover:underline"
                          >
                            <Download size={13} />
                            {sub.fileName}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          {sub.submittedOn}
                          {sub.late && (
                            <span className="ml-1 font-semibold text-rose-600">
                              (Late)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusPill status={sub.status} />
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-[#142B4A]">
                          {sub.marks !== null && sub.marks !== undefined
                            ? `${sub.marks}/${sub.maxMarks}`
                            : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openVerify(sub)}
                            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                              sub.status === 'Sent for Verification'
                                ? 'bg-[#3478C8] text-white hover:bg-[#142B4A]'
                                : 'border border-slate-200 bg-white text-[#142B4A] hover:bg-slate-50'
                            }`}
                          >
                            {sub.status === 'Sent for Verification'
                              ? 'Verify'
                              : 'Review'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <p className="p-4 text-xs text-slate-400">
              Showing {filteredSubmissions.length} of {submissions.length}{' '}
              submitted assignments
            </p>
          </div>
        </div>
      )}

      {/* VIEW ASSIGNMENT MODAL */}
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
              <span className="text-slate-500">Course</span>
              <span className="text-slate-700">{modal.item.course}</span>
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
              <span className="text-slate-500">File</span>
              <button
                type="button"
                onClick={() => handleDownloadAssignment(modal.item)}
                className="inline-flex items-center gap-1 font-semibold text-[#3478C8] hover:underline"
              >
                <Download size={14} />
                {modal.item.attachmentName || 'Download'}
              </button>
            </div>
            {modal.item.description && (
              <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                {modal.item.description}
              </div>
            )}
          </div>
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </FormModal>
      )}

      {/* DELETE ASSIGNMENT MODAL */}
      {modal && modal.mode === 'delete' && (
        <FormModal title="Delete assignment" onClose={closeModal}>
          <p className="text-sm text-slate-600">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-[#142B4A]">
              {modal.item.title}
            </span>{' '}
            ({modal.item.id})?
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="rounded-lg bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Delete
            </button>
          </div>
        </FormModal>
      )}

      {/* UPLOAD / EDIT ASSIGNMENT MODAL */}
      {modal && (modal.mode === 'add' || modal.mode === 'edit') && (
        <FormModal
          title={modal.mode === 'add' ? 'Upload Assignment' : 'Edit Assignment'}
          onClose={closeModal}
        >
          <form onSubmit={handleSaveAssignment} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Assignment title *
              </label>
              <input
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="e.g. Build REST API with FastAPI"
                className={INPUT_CLASS}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Course
                </label>
                <input
                  name="course"
                  value={form.course}
                  onChange={handleChange}
                  placeholder="e.g. Python Programming"
                  className={INPUT_CLASS}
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
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Due date
                </label>
                <input
                  type="date"
                  name="dueDate"
                  value={form.dueDate}
                  onChange={handleChange}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Max marks
                </label>
                <input
                  type="number"
                  min="1"
                  name="maxMarks"
                  value={form.maxMarks}
                  onChange={handleChange}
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
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Instructions / brief
              </label>
              <textarea
                rows={2}
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Instructions for students..."
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Attach assignment file (students download this file)
              </label>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt,.zip,.ppt,.pptx"
                onChange={handleAttachmentChange}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#3478C8]/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#142B4A]"
              />
              {form.attachmentName && (
                <p className="mt-1 text-xs text-[#3478C8]">
                  Selected: {form.attachmentName}{' '}
                  {form.attachmentSize ? `(${form.attachmentSize})` : ''}
                </p>
              )}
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
                className="rounded-lg bg-[#3478C8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#142B4A]"
              >
                {modal.mode === 'add' ? 'Upload Assignment' : 'Save Changes'}
              </button>
            </div>
          </form>
        </FormModal>
      )}

      {/* VERIFY STUDENT SUBMISSION MODAL */}
      {modal && modal.mode === 'verify' && (
        <FormModal title="Verify Student Assignment" onClose={closeModal}>
          <form onSubmit={handleSaveVerification} className="space-y-3.5 text-sm">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#142B4A]">
                  {modal.submission.studentName} ({modal.submission.studentId})
                </span>
                <StatusPill status={modal.submission.status} />
              </div>
              <p className="font-medium text-[#142B4A]">
                {modal.submission.assignmentTitle} · Sent on{' '}
                {modal.submission.submittedOn}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleDownloadSubmission(modal.submission)}
                  className="inline-flex items-center gap-1 font-semibold text-[#3478C8] hover:underline"
                >
                  <Download size={13} />
                  Download {modal.submission.fileName}
                </button>
                {modal.submission.link && (
                  <a
                    href={modal.submission.link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#142B4A] hover:underline"
                  >
                    <ExternalLink size={13} />
                    Repo / Demo Link
                  </a>
                )}
              </div>
              {modal.submission.comments && (
                <p className="pt-1 text-slate-600">
                  <strong>Student note:</strong> {modal.submission.comments}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Verification decision
                </label>
                <select
                  value={verifyForm.status}
                  onChange={(e) =>
                    setVerifyForm((f) => ({ ...f, status: e.target.value }))
                  }
                  className={INPUT_CLASS}
                >
                  <option value="Verified">Verified</option>
                  <option value="Needs Revision">Needs Revision</option>
                </select>
              </div>
              {verifyForm.status === 'Verified' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">
                    Marks (out of {modal.submission.maxMarks || 50})
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={modal.submission.maxMarks || 50}
                    value={verifyForm.marks}
                    onChange={(e) =>
                      setVerifyForm((f) => ({ ...f, marks: e.target.value }))
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Trainer remarks / feedback
              </label>
              <textarea
                rows={3}
                value={verifyForm.feedback}
                onChange={(e) =>
                  setVerifyForm((f) => ({ ...f, feedback: e.target.value }))
                }
                placeholder="Write verification comments for the student..."
                className={INPUT_CLASS}
              />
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
                className="rounded-lg bg-[#3478C8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#142B4A]"
              >
                Save Verification
              </button>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}
