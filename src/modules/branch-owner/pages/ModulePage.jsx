import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import BranchOwnerAdmissionForm from '../components/BranchOwnerAdmissionForm.jsx';
import RecordDialog from '../components/RecordDialog.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import DatePicker from '../components/DatePicker.jsx';
import { useToast } from '../components/Toast.jsx';
import { useOwner } from '../components/OwnerContext.jsx';
import { useProfile } from '../components/ProfileContext.jsx';
import { MODULES } from '../data/modules.js';
import { api } from '../services/api.js';
import { pillClass } from '../config.js';
import { fmt, inRange } from '../utils/dates.js';
import { downloadCSV } from '../utils/csv.js';
import { tabIcon } from '../utils/tabIcons.js';
import {
  deleteCourseSyllabusTopic,
  forwardTransferRequestToSuperAdmin,
  getCourseCompletionStats,
  getSyncedCourseSyllabus,
  loadErpSyncState,
  publishSyncedAnnouncement,
  pushErpNotification,
  saveCourseSyllabusTopic,
  submitCourseRequest,
  submitSyncedStudentQuery,
  submitTransferRequest,
  syncAutoForwardTransferRequests,
  syncLowAttendanceWarnings,
} from '../../../utils/erpSyncStore.js';
import { COURSES_SEED } from '../../super-admin/data/academicsMock';

const readSuperAdminCourses = () => {
  try {
    const stored = localStorage.getItem('erp_super_admin_courses_v1');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to bundled Super Admin course data.
  }
  return COURSES_SEED;
};

const normalizeSuperAdminCourse = (course) => {
  const parsedTotal = Number(course.fee);
  const totalFee = Number.isFinite(parsedTotal) ? parsedTotal : 0;
  const hasFeeStructure = course.tuitionFee != null || course.registrationFee != null || course.examFee != null || course.otherFee != null;
  const parsedRegistration = Number(course.registrationFee);
  const parsedExam = Number(course.examFee);
  const parsedOther = Number(course.otherFee);
  const registrationFee = hasFeeStructure && Number.isFinite(parsedRegistration) ? parsedRegistration : Math.round(totalFee * 0.1);
  const examFee = hasFeeStructure && Number.isFinite(parsedExam) ? parsedExam : Math.round(totalFee * 0.1);
  const otherFee = hasFeeStructure && Number.isFinite(parsedOther) ? parsedOther : 0;
  const parsedTuition = Number(course.tuitionFee);
  const tuitionFee = hasFeeStructure && Number.isFinite(parsedTuition)
    ? parsedTuition
    : Math.max(0, totalFee - registrationFee - examFee - otherFee);
  return {
    ...course,
    id: `super-${course.id}`,
    code: course.code || `CRS-SA-${String(course.id).padStart(4, '0')}`,
    duration_weeks: course.duration_weeks || (Number(String(course.duration || '').match(/\d+/)?.[0]) || 0),
    duration: course.duration || `${course.duration_weeks || 0} weeks`,
    tuitionFee,
    registrationFee,
    examFee,
    otherFee,
    fee: tuitionFee + registrationFee + examFee + otherFee,
    description: course.description || `${course.name} course offered by the academy.`,
    installmentPlan: course.installmentPlan || '3 Installments',
    students: Number(course.students || 0),
    branch_ids: course.branch_ids || [course.branch_id || 1],
  };
};

export default function ModulePage() {
  const { moduleId } = useParams();
  const cfg = MODULES[moduleId];
  if (!cfg || !cfg.features.length) return <Navigate to="/" replace />;
  return <ModuleView key={moduleId} cfg={cfg} />;
}

const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');

function Cell({ col, row, table }) {
  const v = row[col.key];
  if (col.key === (table.statusKey || 'status')) return <span className={`pill ${pillClass(v)}`}>{v}</span>;
  if (v === undefined || v === null || v === '') return <span className="muted">—</span>;
  if (col.type === 'date') return fmt(v);
  if (col.money) return inr(v);
  if (col.suffix) return `${v}${col.suffix}`;
  return String(v);
}

function ModuleView({ cfg }) {
  const toast = useToast();
  const { selectedCourse } = useOwner();
  const { profile } = useProfile();
  const [params, setParams] = useSearchParams();
  const urlQ = params.get('q') || '';
  const tab = params.get('tab');
  const feature = cfg.features.includes(tab) ? tab : cfg.features[0];
  const table = cfg.tables[feature];
  const columns = table.columns;
  const dateCol = columns.find((c) => c.type === 'date');
  const hasStatus = columns.some((c) => c.key === (table.statusKey || 'status'));
  const canWrite = !table.readOnly;

  const isTrainerCardView = cfg.id === 'trainers' && feature === 'Trainer Records';
  const isTrainerManagementCardView = cfg.id === 'trainers' && feature === 'Trainer Management';
  const isBatchCardView = cfg.id === 'courses' && feature === 'Batch Management';
  const isCourseCardView = cfg.id === 'courses' && feature === 'Course Management';
  const isTransferRequestView = cfg.id === 'students' && feature === 'Transfer Requests';
  const isAdminQueriesView = cfg.id === 'communication' && feature === 'Admin Queries';
  const isStudentProfileCardView = cfg.id === 'students' && feature === 'Student Profile Management';

  const [search, setSearch] = useState(urlQ);
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState({ key: 'id', dir: 'desc' });
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [dialogTable, setDialogTable] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [selectedTrainer, setSelectedTrainer] = useState(null);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [batchStudentsExpanded, setBatchStudentsExpanded] = useState(true);
  const [studentToAdd, setStudentToAdd] = useState('');
  const [studentAssignmentSearch, setStudentAssignmentSearch] = useState('');
  const [admissionFormOpen, setAdmissionFormOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedTransfer, setSelectedTransfer] = useState(null);
  const [studentProfileEditor, setStudentProfileEditor] = useState(null);
  const [studentProfileDraft, setStudentProfileDraft] = useState({});
  const [documentEditor, setDocumentEditor] = useState(null);
  const [documentDraft, setDocumentDraft] = useState({ docType: 'Aadhaar Card', fileName: '', fileType: '', fileSize: '', fileData: '', uploadedOn: '', status: 'Pending' });
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [superAdminCourses, setSuperAdminCourses] = useState(() => readSuperAdminCourses().map(normalizeSuperAdminCourse));
  const [courseSyllabus, setCourseSyllabus] = useState([]);
  const [transferRequests, setTransferRequests] = useState(() => loadErpSyncState().transferRequests || []);
  const [syllabusEditor, setSyllabusEditor] = useState(null);
  const [syllabusForm, setSyllabusForm] = useState({
    module: '',
    hours: '',
    subTopics: [{ id: '', title: '', completed: false }],
  });
  const [syncedSyllabi, setSyncedSyllabi] = useState(
    () => loadErpSyncState().courseSyllabi || [],
  );
  const [boQueries, setBoQueries] = useState(
    () =>
      (loadErpSyncState().studentQueries || []).filter(
        (q) => q.requesterRole === 'Branch Owner',
      ),
  );
  const [boQueryOpen, setBoQueryOpen] = useState(false);
  const [boQueryForm, setBoQueryForm] = useState({
    category: 'Profile Update',
    subject: '',
    message: '',
  });

  useEffect(() => { setSearch(urlQ); setPage(1); }, [urlQ]);

  useEffect(() => {
    if (!isTransferRequestView) return undefined;
    syncAutoForwardTransferRequests();
    const refresh = () => setTransferRequests(loadErpSyncState().transferRequests || []);
    refresh();
    const interval = window.setInterval(() => {
      syncAutoForwardTransferRequests();
      refresh();
    }, 60 * 60 * 1000);
    window.addEventListener('erp-sync-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('erp-sync-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [isTransferRequestView]);

  useEffect(() => {
    const syncCourses = () => {
      setSuperAdminCourses(readSuperAdminCourses().map(normalizeSuperAdminCourse));
      setSyncedSyllabi(loadErpSyncState().courseSyllabi || []);
      setBoQueries(
        (loadErpSyncState().studentQueries || []).filter(
          (q) => q.requesterRole === 'Branch Owner',
        ),
      );
    };
    window.addEventListener('erp-sync-updated', syncCourses);
    window.addEventListener('storage', syncCourses);
    return () => {
      window.removeEventListener('erp-sync-updated', syncCourses);
      window.removeEventListener('storage', syncCourses);
    };
  }, []);

  useEffect(() => {
    setStatus(params.get('status') || '');
    setFrom('');
    setTo('');
    setPage(1);
    setSort({ key: 'id', dir: 'desc' });
  }, [feature]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let live = true;
    setRows(null);
    setError('');
    Promise.all([api.preload(), api.list(cfg.id, feature, table)])
      .then(([, r]) => {
        if (!live) return;
        if (cfg.id === 'students' && feature === 'Transfer Requests') {
          const syncTransfers = loadErpSyncState().transferRequests || [];
          const syncedRows = r.map((row) => {
            const matched = syncTransfers.find((t) => t.reference === row.reference);
            return matched ? { ...row, status: matched.status } : row;
          });
          setRows(syncedRows);
        } else {
          setRows(r);
        }
      })
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [cfg.id, feature, table, reload]);

  useEffect(() => {
    if (cfg.id !== 'academic') return undefined;
    let live = true;
    api.preload().then(() => {
      if (!live) return;
      const branch = String(profile?.branch || 'Pune').replace(/\s+Main$/i, '');
      const lowAttendanceRows = (api.peek('academic', 'Low Attendance') || [])
        .map((row) => ({ ...row, branch }));
      syncLowAttendanceWarnings(lowAttendanceRows);
    }).catch(() => {});
    return () => { live = false; };
  }, [cfg.id, reload, profile?.branch]);

  useEffect(() => {
    if (!selectedCourseId) {
      setCourseSyllabus([]);
      return;
    }
    const course = superAdminCourses.find((item) => item.id === selectedCourseId);
    if (!course) {
      setCourseSyllabus([]);
      return;
    }
    setCourseSyllabus(getSyncedCourseSyllabus(course.name));
  }, [selectedCourseId, reload, superAdminCourses, syncedSyllabi]);

  const courseScopedRows = useMemo(() => {
    let all = rows || [];
    if (cfg.id === 'students') {
      const branchName = String(profile?.branch || 'Pune').replace(/\s+Main$/i, '').trim();
      const branchCodes = {
        pune: 'PUN',
        nashik: 'NSK',
        bangalore: 'BLR',
        mumbai: 'MUM',
        'mumbai central': 'MUM',
        nagpur: 'NGP',
        kolhapur: 'KOL',
      };
      const branchCode = branchCodes[branchName.toLowerCase()] || branchName.slice(0, 3).toUpperCase();
      all = all.filter((student) => {
        const codeMatch = String(student.studentCode || '').match(/^ST-([A-Z0-9]+)-/i);
        if (codeMatch) return codeMatch[1].toUpperCase() === branchCode;
        const assigned = student.branch || student.branchName || student.branchCode;
        return assigned
          ? [assigned].flat().some((value) => String(value).toUpperCase() === branchCode || String(value).toUpperCase() === branchName.toUpperCase())
          : false;
      });
    }
    if (cfg.id === 'courses' && feature === 'Batch Management') {
      const branchName = String(profile?.branch || 'Pune').replace(/\s+Main$/i, '').trim();
      const branchCodes = {
        pune: 'PUN',
        nashik: 'NSK',
        bangalore: 'BLR',
        mumbai: 'MUM',
        'mumbai central': 'MUM',
        nagpur: 'NGP',
        kolhapur: 'KOL',
      };
      const branchCode = branchCodes[branchName.toLowerCase()] || branchName.slice(0, 3).toUpperCase();
      all = all.filter((batch) => {
        const codeMatch = String(batch.batchCode || '').match(/^BAT-([A-Z0-9]+)-/i);
        if (codeMatch) return codeMatch[1].toUpperCase() === branchCode;
        const assigned = batch.branch || batch.branchName || batch.branchCode;
        return assigned
          ? [assigned].flat().some((value) => String(value).toUpperCase() === branchCode || String(value).toUpperCase() === branchName.toUpperCase())
          : false;
      });
    }
    if (cfg.id === 'courses' && feature === 'Course Management') {
      const branchName = String(profile?.branch || 'Pune').replace(/\s+Main$/i, '').trim();
      const branchIds = { pune: 1, nashik: 2, bangalore: 3 };
      const branchId = branchIds[branchName.toLowerCase()];
      const assignedSuperCourses = superAdminCourses.filter((course) =>
        (course.branch_ids || []).some((id) => Number(id) === branchId),
      );
      all = assignedSuperCourses;
    }
    if (cfg.id === 'courses' && feature === 'Course Completion') {
      const branchName = String(profile?.branch || 'Pune').replace(/\s+Main$/i, '').trim();
      const branchIds = { pune: 1, nashik: 2, bangalore: 3 };
      const branchId = branchIds[branchName.toLowerCase()];
      const assignedSuperCourses = superAdminCourses.filter((course) =>
        (course.branch_ids || []).some((id) => Number(id) === branchId),
      );
      const allStudentsList = api.peek('students', 'Registration & Records') || [];
      const allBatchesList = api.peek('courses', 'Batch Management') || [];
      all = assignedSuperCourses.map((c) => {
        const stats = getCourseCompletionStats(c.name, syncedSyllabi);
        const enrolled = allStudentsList.filter((s) => s.course === c.name && s.status !== 'Dropped');
        return {
          id: c.id,
          code: c.code,
          name: c.name,
          batches: allBatchesList.filter((b) => b.course === c.name).length,
          enrolled: c.students || enrolled.length,
          completed: stats.completedTopics,
          completion: stats.percent,
          status: stats.status,
        };
      });
    }
    if (cfg.id === 'communication' && feature === 'Admin Queries') {
      all = boQueries;
    }
    if (!selectedCourse) return all;

    const allStudents = api.peek('students', 'Registration & Records') || [];
    const courseStudentCodes = new Set(
      allStudents.filter((s) => s.course === selectedCourse).map((s) => s.studentCode),
    );
    const allBatches = api.peek('courses', 'Batch Management') || [];
    const courseBatchNames = new Set(
      allBatches.filter((b) => b.course === selectedCourse).map((b) => b.name),
    );
    const allocations = api.peek('trainers', 'Batch Allocation') || [];
    const courseTrainerNames = new Set([
      ...allBatches.filter((b) => b.course === selectedCourse).map((b) => b.trainer),
      ...allocations.filter((a) => courseBatchNames.has(a.batch)).map((a) => a.trainer),
    ]);

    return all.filter((r) => {
      if (r.course) return r.course === selectedCourse;
      if (r.name && cfg.id === 'courses' && feature === 'Course Management') return r.name === selectedCourse;
      if (r.name && cfg.id === 'courses' && feature === 'Course Description') return r.name === selectedCourse;
      if (r.name && cfg.id === 'courses' && feature === 'Course Completion') return r.name === selectedCourse;
      if (r.batch) return courseBatchNames.has(r.batch);
      if (r.studentCode) return courseStudentCodes.has(r.studentCode);
      if (cfg.id === 'trainers') {
        const tName = r.trainer || r.name;
        return tName ? courseTrainerNames.has(tName) : true;
      }
      return true;
    });
  }, [rows, selectedCourse, cfg.id, feature, profile?.branch, superAdminCourses, syncedSyllabi, boQueries]);

  const { list, view, pages, totals } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const keys = table.fields.map((c) => c.key);
    const filtered = courseScopedRows
      .filter((r) => (!q || keys.some((k) => String(r[k] ?? '').toLowerCase().includes(q)))
        && (!status || r.status === status)
        && (!dateCol || (!from && !to) || inRange(r[dateCol.key], from, to)))
      .sort((a, b) => {
        const x = a[sort.key] ?? '', y = b[sort.key] ?? '';
        const c = typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), undefined, { numeric: true });
        return sort.dir === 'asc' ? c : -c;
      });
    const count = Math.max(1, Math.ceil(filtered.length / pageSize));
    const cur = Math.min(page, count);
    return {
      list: filtered,
      view: filtered.slice((cur - 1) * pageSize, cur * pageSize),
      pages: count,
      totals: {
        pending: courseScopedRows.filter((r) => pillClass(r.status) === 'warn').length,
        active: courseScopedRows.filter((r) => pillClass(r.status) === 'ok').length,
      },
    };
  }, [courseScopedRows, table, search, status, from, to, dateCol, sort, pageSize, page]);

  const current = Math.min(page, pages);
  const statuses = hasStatus ? [...new Set(courseScopedRows.map((r) => r.status).filter(Boolean))] : [];
  const filtersOn = !!(search || status || from || to);

  const changeTab = (f) => { setSearch(''); setParams(f === cfg.features[0] ? {} : { tab: f }); };
  const sortBy = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));

  const save = async (rec) => {
    try {
      if (cfg.id === 'courses' && feature === 'Course Management' && !rec.id) {
        const branch = String(profile?.branch || 'Pune').replace(/\s+Main$/i, '');
        submitCourseRequest({
          ...rec,
          branch,
          requestedBy: 'Branch Owner',
        });
        toast('Course addition request sent to Super Admin');
        setDialog(null);
        return rec;
      }
      const activeTable = dialogTable || table;
      const activeModule = dialogTable ? 'trainers' : cfg.id;
      const activeFeature = dialogTable ? 'Trainer Records' : feature;
      const saved = await api.save(activeModule, activeFeature, activeTable, rec);
      if (cfg.id === 'communication' && !rec.id) {
        const branch = String(profile?.branch || 'Pune').replace(/\s+Main$/i, '');
        if (feature === 'Announcements' && !['Scheduled', 'Expired'].includes(saved.status)) {
          publishSyncedAnnouncement({
            title: saved.title,
            message: saved.message,
            audience: saved.audience,
            branch,
            postedBy: 'Branch Owner',
          });
        } else if (feature === 'Student Notifications' && saved.status !== 'Scheduled') {
          pushErpNotification({
            roles: ['Student'],
            branch,
            type: 'notification',
            title: saved.title,
            message: saved.message,
          });
        } else if (feature === 'Trainer Notifications' && saved.status !== 'Scheduled') {
          pushErpNotification({
            roles: ['Trainer / Mentor'],
            branch,
            type: 'notification',
            title: saved.title,
            message: saved.message,
          });
        }
      }
      if (cfg.id === 'students' && feature === 'Transfer Requests' && !rec.id) {
        submitTransferRequest({
          studentCode: saved.studentCode,
          studentName: saved.studentName,
          fromBranch: 'Pune',
          toBranch: saved.toBranch,
          requestedOn: saved.requestedOn,
          reason: saved.reason,
          requestedBy: 'Branch Owner',
        });
      }
      toast(rec.id ? 'Changes saved' : table.id ? `${table.title} created: ${saved[table.id.key]}` : 'Record added');
      setReload((n) => n + 1);
      return saved;
    } catch (err) {
      toast('Could not save: ' + err.message);
      throw err;
    }
  };

  const patch = async (rec, p) => {
    try {
      await api.save(cfg.id, feature, table, { id: rec.id, ...p });
      toast('Updated');
      setReload((n) => n + 1);
    } catch (err) { toast('Could not update: ' + err.message); }
  };

  const doDelete = async () => {
    const rec = confirm;
    setConfirm(null);
    if (cfg.id === 'trainers' && feature === 'Trainer Management') {
      try {
        await api.remove('trainers', 'Trainer Records', MODULES.trainers.tables['Trainer Records'], rec.id);
        toast('Deleted');
        setReload((n) => n + 1);
      } catch (err) { toast('Could not delete: ' + err.message); }
      return;
    }
    try {
      await api.remove(cfg.id, feature, table, rec.id);
      toast('Deleted');
      setReload((n) => n + 1);
    } catch (err) { toast('Could not delete: ' + err.message); }
  };

  const exportCsv = () => {
    downloadCSV(`${cfg.name}-${feature}.csv`, columns, list);
    toast(`Exported ${list.length} rows`);
  };

  const clearFilters = () => { setSearch(''); setStatus(''); setFrom(''); setTo(''); setPage(1); if (urlQ) setParams(tab ? { tab } : {}); };

  // Enrichment helpers for Trainer & Batch detail modals
  const allAllocations = api.peek('trainers', 'Batch Allocation') || [];
  const allPerf = api.peek('trainers', 'Performance Monitoring') || [];
  const allTrainerRecords = api.peek('trainers', 'Trainer Records') || [];
  const allStudents = api.peek('students', 'Registration & Records') || [];
  const branchNameForCourses = String(profile?.branch || 'Pune').replace(/\s+Main$/i, '').trim();
  const branchIdsForCourses = { pune: 1, nashik: 2, bangalore: 3 };
  const branchIdForCourses = branchIdsForCourses[branchNameForCourses.toLowerCase()];
  const assignedSuperCourses = superAdminCourses.filter((course) =>
    (course.branch_ids || []).some((id) => Number(id) === branchIdForCourses),
  );
  const allCourses = assignedSuperCourses;
  const allBatches = api.peek('courses', 'Batch Management') || [];
  const studentTable = MODULES.students.tables['Registration & Records'];

  const openStudentProfileEditor = (section) => {
    if (!selectedStudent) return;
    setStudentProfileEditor(section);
    setStudentProfileDraft({ ...selectedStudent });
  };

  const saveStudentProfile = async () => {
    if (!selectedStudent) return;
    try {
      await api.save('students', 'Registration & Records', studentTable, {
        ...selectedStudent,
        ...studentProfileDraft,
        id: selectedStudent.id,
      });
      setSelectedStudent({ ...selectedStudent, ...studentProfileDraft });
      setStudentProfileEditor(null);
      setReload((count) => count + 1);
      toast('Student profile updated');
    } catch (err) {
      toast('Could not update student profile: ' + err.message);
    }
  };

  const studentDocuments = selectedStudent
    ? (api.peek('students', 'Document Management') || []).filter((document) =>
      document.studentCode === selectedStudent.studentCode,
    )
    : [];

  const openDocumentEditor = (document = null) => {
    setDocumentEditor(document ? { mode: 'edit', id: document.id } : { mode: 'add' });
    setDocumentDraft(document
      ? { docType: document.docType || 'Aadhaar Card', fileName: document.fileName || '', fileType: document.fileType || '', fileSize: document.fileSize || '', fileData: document.fileData || '', uploadedOn: document.uploadedOn || '', status: document.status || 'Pending' }
      : { docType: 'Aadhaar Card', fileName: '', fileType: '', fileSize: '', fileData: '', uploadedOn: new Date().toISOString().slice(0, 10), status: 'Pending' });
  };

  const handleDocumentUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast('Document must be 5 MB or smaller.');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDocumentDraft((draft) => ({
        ...draft,
        fileName: file.name,
        fileType: file.type,
        fileSize: `${(file.size / 1024).toFixed(file.size < 102400 ? 1 : 0)} KB`,
        fileData: String(reader.result || ''),
      }));
    };
    reader.readAsDataURL(file);
  };

  const saveDocument = async () => {
    if (!selectedStudent || !documentDraft.fileName.trim()) {
      toast('Upload a document file.');
      return;
    }
    const documentTable = MODULES.students.tables['Document Management'];
    try {
      await api.save('students', 'Document Management', documentTable, {
        ...(documentEditor?.mode === 'edit' ? { id: documentEditor.id } : {}),
        studentCode: selectedStudent.studentCode,
        studentName: selectedStudent.name,
        ...documentDraft,
      });
      setDocumentEditor(null);
      setReload((count) => count + 1);
      toast(documentEditor?.mode === 'edit' ? 'Document updated' : 'Document added');
    } catch (err) {
      toast('Could not save document: ' + err.message);
    }
  };

  const deleteDocument = async (document) => {
    const documentTable = MODULES.students.tables['Document Management'];
    try {
      await api.remove('students', 'Document Management', documentTable, document.id);
      setReload((count) => count + 1);
      toast('Document deleted');
    } catch (err) {
      toast('Could not delete document: ' + err.message);
    }
  };

  const updateBatchStatus = async (batch, status) => {
    try {
      await api.save('courses', 'Batch Management', table, { ...batch, status });
      setSelectedBatch((current) => current?.id === batch.id ? { ...current, status } : current);
      setReload((count) => count + 1);
      toast(`Batch status updated to ${status}`);
    } catch (err) {
      toast('Could not update batch status: ' + err.message);
    }
  };

  const submitAdmission = async (form) => {
    const primaryEducation = form.education[0] || {};
    const score = Number.parseFloat(String(primaryEducation.score || '').replace(/[^0-9.-]/g, ''));
    const saved = await api.save('students', 'Registration & Records', studentTable, {
      name: `${form.firstName} ${form.lastName}`.trim(),
      dob: form.dob,
      gender: form.gender,
      phone: form.phone,
      email: form.email,
      guardian: form.guardianName,
      address: form.address,
      qualification: primaryEducation.level,
      college: primaryEducation.institution,
      yearOfPassing: Number(primaryEducation.year) || undefined,
      percentage: Number.isFinite(score) ? score : undefined,
      course: form.course,
      batch: form.batch,
      registrationDate: form.enrollmentDate,
      admissionDate: form.enrollmentDate,
      status: 'Active',
      nationality: form.nationality,
      alternatePhone: form.alternatePhone,
      city: form.city,
      state: form.state,
      pincode: form.pincode,
      guardianPhone: form.guardianPhone,
      github: form.github,
      linkedin: form.linkedin,
      photoUrl: form.photoUrl,
      education: form.education,
      username: form.username,
      password: form.password,
      branchName: form.branchName,
    });
    try {
      const key = 'erp_super_admin_admissions_v1';
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      localStorage.setItem(key, JSON.stringify([{
        id: `APP-${Date.now()}`,
        studentId: saved.studentCode,
        firstName: form.firstName,
        lastName: form.lastName,
        fullName: `${form.firstName} ${form.lastName}`.trim(),
        gender: form.gender,
        dob: form.dob,
        nationality: form.nationality,
        email: form.email,
        phone: form.phone,
        alternatePhone: form.alternatePhone,
        address: form.address,
        city: form.city,
        state: form.state,
        pincode: form.pincode,
        guardianName: form.guardianName,
        guardianPhone: form.guardianPhone,
        github: form.github,
        linkedin: form.linkedin,
        branchName: form.branchName,
        course: form.course,
        batch: form.batch,
        enrollmentDate: form.enrollmentDate,
        status: 'Admitted',
        username: form.username,
        photoUrl: form.photoUrl,
        education: form.education,
      }, ...(Array.isArray(existing) ? existing : [])]));
    } catch {
      // Keep admission usable even if shared Super Admin storage is unavailable.
    }
    setReload((count) => count + 1);
  };

  const assignStudentToBatch = async (batch) => {
    if (!studentToAdd) return;
    const student = allStudents.find((item) => String(item.id) === String(studentToAdd));
    if (!student) return;
    const enrolledCount = allStudents.filter((item) => item.batch === batch.name && item.status !== 'Dropped').length;
    if (enrolledCount >= Number(batch.capacity)) {
      toast('This batch has reached its capacity.');
      return;
    }
    try {
      await api.save('students', 'Registration & Records', studentTable, {
        ...student,
        batch: batch.name,
        course: batch.course,
      });
      setStudentToAdd('');
      setStudentAssignmentSearch('');
      setReload((count) => count + 1);
      toast(`${student.name} added to batch ${batch.name}`);
    } catch (err) {
      toast('Could not add student: ' + err.message);
    }
  };

  const openSyllabusEditor = (topic = null) => {
    setSyllabusEditor(topic ? { mode: 'edit', id: topic.id } : { mode: 'add' });
    setSyllabusForm(topic
      ? {
          module: topic.module || '',
          hours: String(topic.hours || ''),
          subTopics:
            Array.isArray(topic.subTopics) && topic.subTopics.length > 0
              ? topic.subTopics.map((st) => ({ ...st }))
              : [{ id: '', title: '', completed: false }],
        }
      : { module: '', hours: '', subTopics: [{ id: '', title: '', completed: false }] });
  };

  const addSubTopicField = () => {
    setSyllabusForm((current) => ({
      ...current,
      subTopics: [...(current.subTopics || []), { id: '', title: '', completed: false }],
    }));
  };

  const updateSubTopicField = (index, title) => {
    setSyllabusForm((current) => ({
      ...current,
      subTopics: (current.subTopics || []).map((item, idx) =>
        idx === index ? { ...item, title } : item,
      ),
    }));
  };

  const removeSubTopicField = (index) => {
    setSyllabusForm((current) => {
      const next = (current.subTopics || []).filter((_, idx) => idx !== index);
      return {
        ...current,
        subTopics: next.length ? next : [{ id: '', title: '', completed: false }],
      };
    });
  };

  const refreshCourseSyllabus = (courseName) => {
    setCourseSyllabus(getSyncedCourseSyllabus(courseName));
  };

  const saveSyllabus = async (event) => {
    event.preventDefault();
    const course = allCourses.find((item) => item.id === selectedCourseId);
    if (!course || !syllabusEditor) return;
    if (!syllabusForm.module.trim() || Number(syllabusForm.hours) < 1) {
      toast('Enter a topic name and hours.');
      return;
    }
    try {
      saveCourseSyllabusTopic({
        ...(syllabusEditor.mode === 'edit' ? { id: syllabusEditor.id } : {}),
        courseName: course.name,
        module: syllabusForm.module.trim(),
        hours: Number(syllabusForm.hours),
        subTopics: syllabusForm.subTopics,
      });
      setSyllabusEditor(null);
      refreshCourseSyllabus(course.name);
      toast(
        syllabusEditor.mode === 'edit'
          ? 'Syllabus topic & sub-topics updated (synced with Trainer & Student)'
          : 'Syllabus topic & sub-topics added (synced with Trainer & Student)',
      );
    } catch (err) {
      toast('Could not save syllabus: ' + err.message);
    }
  };

  const deleteSyllabus = async (topic) => {
    const course = allCourses.find((item) => item.id === selectedCourseId);
    if (!course) return;
    try {
      deleteCourseSyllabusTopic(topic.id);
      refreshCourseSyllabus(course.name);
      toast('Syllabus topic deleted');
    } catch (err) {
      toast('Could not delete syllabus: ' + err.message);
    }
  };

  return (
    <>
      <div className="head">
        <div><h1>{cfg.name}</h1><p className="sub">{cfg.sub}</p></div>
        <div className="head-actions">
          {isAdminQueriesView ? (
            <button
              type="button"
              className="btn"
              onClick={() => setBoQueryOpen((v) => !v)}
            >
              <Icon name="plus" size={18} />
              {boQueryOpen ? 'Close Query Form' : 'Add Query'}
            </button>
          ) : table.canAdd !== false && canWrite && (
            <button
              className="btn"
              onClick={() => {
                if (cfg.id === 'students' && feature === 'Registration & Records') setAdmissionFormOpen(true);
                else setDialog({ mode: 'add', record: null });
              }}
            >
              <Icon name="plus" size={18} />
              {cfg.id === 'courses' && feature === 'Course Management'
                ? 'Request New Course'
                : table.id && table.title === 'Student'
                  ? 'Register student'
                  : `Add ${table.title?.toLowerCase() || 'new'}`}
            </button>
          )}
          <label className="search module-header-search">
            <Icon name="search" size={16} />
            <input
              placeholder={`Search ${feature.toLowerCase()}${table.fields.some((f) => f.key === 'studentCode') ? ' or Student ID' : ''}…`}
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              aria-label="Search records"
            />
          </label>
        </div>
      </div>

      <div className={`tabs-row tabs-no-scrollbar${['students', 'courses', 'academic'].includes(cfg.id) ? ' wrapping-tabs-row' : ''}`}>
        <div className={`tabs${['students', 'courses', 'academic'].includes(cfg.id) ? ' wrapping-tabs' : ''}${cfg.id === 'courses' ? ' courses-tabs-grid' : ''}${cfg.id === 'academic' ? ' academic-tabs-grid' : ''}`} role="tablist">
          {cfg.features.map((f) => (
            <button key={f} role="tab" aria-selected={f === feature} className={f === feature ? 'on' : ''} onClick={() => changeTab(f)}>
              <Icon name={tabIcon(f)} size={16} />
              <span>{f}</span>
            </button>
          ))}
        </div>
      </div>

      {table.note && (
        <div className="note">
          <Icon name="file" size={16} />
          {table.note}
          {table.source && <Link className="src" to="/exam">Open {table.source} ↗</Link>}
        </div>
      )}

      {error ? (
        <div className="card empty">Could not load data.<br />{error}<br /><button className="btn" style={{ marginTop: 12 }} onClick={() => setReload((n) => n + 1)}>Retry</button></div>
      ) : rows === null ? (
        <div className="card empty"><span className="spin" />Loading…</div>
      ) : (
        <>
          <div className="card mini">
            <div><span className="ico"><Icon name="check" size={22} /></span><div><b>{courseScopedRows.length}</b><br /><small>Total records</small></div></div>
            <div><span className="ico"><Icon name="clock" size={22} /></span><div><b>{hasStatus ? totals.pending : '-'}</b><br /><small>Pending / in progress</small></div></div>
            <div><span className="ico"><Icon name="trend" size={22} /></span><div><b>{hasStatus ? totals.active : '-'}</b><br /><small>Active / completed</small></div></div>
          </div>

          <div className="card" style={{ padding: 0 }}>
            <div className="toolbar">
              {hasStatus && (
                <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
                  <option value="">All status</option>
                  {statuses.map((s) => <option key={s}>{s}</option>)}
                </select>
              )}
              {dateCol && (
                <div className="range" title={`Filter by ${dateCol.label}`}>
                  <DatePicker label={`${dateCol.label} from`} placeholder="From" value={from} max={to || undefined} onChange={(v) => { setFrom(v); setPage(1); }} />
                  <span>to</span>
                  <DatePicker label={`${dateCol.label} to`} placeholder="To" value={to} min={from || undefined} onChange={(v) => { setTo(v); setPage(1); }} />
                </div>
              )}
              <select aria-label="Sort" value={sort.key === 'id' ? sort.dir : ''} onChange={(e) => setSort({ key: 'id', dir: e.target.value || 'desc' })}>
                <option value="desc">Newest first</option>
                <option value="asc">Oldest first</option>
                {sort.key !== 'id' && <option value="">Sorted by column</option>}
              </select>
              {filtersOn && <button className="btn ghost" onClick={clearFilters}>Clear filters</button>}
              <button className="btn ghost" onClick={exportCsv} title="Download the filtered rows as CSV">Export CSV</button>
            </div>

            {isAdminQueriesView ? (() => {
              const qText = search.trim().toLowerCase();
              const visibleBoQueries = boQueries.filter((item) => {
                if (status && item.status !== status) return false;
                if (!qText) return true;
                return (
                  (item.subject || '').toLowerCase().includes(qText) ||
                  (item.message || '').toLowerCase().includes(qText) ||
                  (item.category || '').toLowerCase().includes(qText)
                );
              });

              const handleSubmitBoQuery = (e) => {
                e.preventDefault();
                if (!boQueryForm.subject.trim() || !boQueryForm.message.trim()) {
                  toast('Please enter a subject and your question.');
                  return;
                }
                submitSyncedStudentQuery({
                  requesterRole: 'Branch Owner',
                  requesterEmail: profile?.email || '',
                  studentId: profile?.email || 'BO-01',
                  studentName: profile?.name || 'Branch Owner',
                  branch: branchNameForCourses,
                  category: boQueryForm.category,
                  subject: boQueryForm.subject.trim(),
                  message: boQueryForm.message.trim(),
                });
                setBoQueries(
                  (loadErpSyncState().studentQueries || []).filter(
                    (q) => q.requesterRole === 'Branch Owner',
                  ),
                );
                setBoQueryForm({ category: 'Profile Update', subject: '', message: '' });
                setBoQueryOpen(false);
                toast('Query sent to Super Admin. Replies will appear here.');
              };

              return (
                <div className="p-4 space-y-4">
                  {boQueryOpen && (
                    <form
                      onSubmit={handleSubmitBoQuery}
                      className="rounded-2xl border border-[#8EC5F5] bg-[#F3F8FD] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[#142B4A]">Send a Query to Super Admin</h3>
                        <button
                          type="button"
                          className="act-btn"
                          onClick={() => setBoQueryOpen(false)}
                        >
                          Cancel
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="text-xs font-semibold text-[#142B4A]">Topic
                          <select
                            value={boQueryForm.category}
                            onChange={(e) => setBoQueryForm((f) => ({ ...f, category: e.target.value }))}
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          >
                            <option value="Profile Update">Profile Update</option>
                            <option value="Branch Access">Branch Access</option>
                            <option value="Academic">Academic</option>
                            <option value="Administrative">Administrative</option>
                            <option value="Technical Support">Technical Support</option>
                          </select>
                        </label>
                        <label className="sm:col-span-2 text-xs font-semibold text-[#142B4A]">Subject *
                          <input
                            type="text"
                            value={boQueryForm.subject}
                            onChange={(e) => setBoQueryForm((f) => ({ ...f, subject: e.target.value }))}
                            placeholder="e.g., Update branch owner contact phone or email"
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                            required
                          />
                        </label>
                      </div>
                      <label className="block text-xs font-semibold text-[#142B4A]">Your question *
                        <textarea
                          rows={3}
                          value={boQueryForm.message}
                          onChange={(e) => setBoQueryForm((f) => ({ ...f, message: e.target.value }))}
                          placeholder="Write your query clearly..."
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          required
                        />
                      </label>
                      <div className="flex justify-end gap-2">
                        <button type="submit" className="btn">Send Query</button>
                      </div>
                    </form>
                  )}

                  {visibleBoQueries.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                      <p className="text-sm font-semibold text-[#142B4A]">No queries submitted yet</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Need a profile change or help from Super Admin? Click Add Query to send a request.
                      </p>
                      {!boQueryOpen && (
                        <button
                          type="button"
                          className="btn"
                          style={{ marginTop: 12 }}
                          onClick={() => setBoQueryOpen(true)}
                        >
                          Add Query
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {visibleBoQueries.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-bold text-[#142B4A]">{item.subject}</h4>
                              <p className="text-xs text-slate-500">
                                {item.category} · {item.submittedOn}
                              </p>
                            </div>
                            <span className={`pill ${pillClass(item.status)}`}>{item.status}</span>
                          </div>
                          <p className="text-sm text-slate-700">{item.message}</p>
                          {item.response ? (
                            <div className="rounded-xl bg-[#F3F6FB] p-3 text-xs">
                              <p className="font-semibold text-[#3478C8]">
                                {item.respondedBy || 'Super Admin'}
                              </p>
                              <p className="mt-0.5 text-[#142B4A]">{item.response}</p>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-400">Waiting for reply from Super Admin.</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })() : isTransferRequestView ? (() => {
              const branchName = String(profile?.branch || 'Pune').replace(/\s+Main$/i, '').trim();
              const q = search.trim().toLowerCase();
              const visibleTransfers = transferRequests.filter((request) =>
                String(request.fromBranch || '').replace(/\s+Main$/i, '').trim() === branchName
                && (!q || [request.reference, request.studentName, request.studentCode, request.toBranch, request.reason]
                  .some((value) => String(value || '').toLowerCase().includes(q))),
              );
              const forwardTransfer = (reference) => {
                forwardTransferRequestToSuperAdmin(reference);
                setTransferRequests(loadErpSyncState().transferRequests || []);
                toast('Transfer request forwarded to Super Admin');
              };
              return (
                <div className="p-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleTransfers.length ? visibleTransfers.map((request) => {
                    const requested = new Date(`${request.requestedOn}T00:00:00`);
                    const elapsed = Number.isNaN(requested.getTime()) ? 0 : Math.max(0, Math.floor((Date.now() - requested.getTime()) / 86400000));
                    return (
                      <article key={request.reference} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-[#3478C8]">{request.reference}</p>
                            <h3 className="mt-1 text-base font-bold text-[#142B4A]">{request.studentName}</h3>
                            <p className="text-xs text-slate-500">{request.studentCode}</p>
                          </div>
                          <span className={`pill ${pillClass(request.status)}`}>{request.status}</span>
                        </div>
                        <div className="mt-4 space-y-2 rounded-xl bg-[#F3F6FB] p-3 text-xs">
                          <p><b className="text-[#142B4A]">Transfer:</b> {request.fromBranch} → {request.toBranch}</p>
                          <p><b className="text-[#142B4A]">Requested:</b> {request.requestedOn}</p>
                          <p className="text-slate-500">{request.autoForwarded ? 'Automatically forwarded to Super Admin' : request.forwardedToSuperAdmin ? 'Forwarded to Super Admin' : `${elapsed}/3 days before auto-forward`}</p>
                        </div>
                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                          <button type="button" className="act-btn" onClick={() => setSelectedTransfer(request)}>View</button>
                          {!request.forwardedToSuperAdmin && (
                            <button type="button" className="btn" onClick={() => forwardTransfer(request.reference)}>Redirect to Super Admin</button>
                          )}
                        </div>
                      </article>
                    );
                  }) : (
                    <p className="col-span-full py-8 text-center text-sm text-slate-500">No transfer requests for this branch.</p>
                  )}
                </div>
              );
            })() : isTrainerManagementCardView ? (
              <div className="p-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {view.length === 0 ? (
                  <p className="col-span-full py-10 text-center text-sm text-slate-500">No trainers match your filters.</p>
                ) : view.map((trainer) => {
                  const record = allTrainerRecords.find((item) => item.trainerCode === trainer.trainerCode) || trainer;
                  const initials = String(trainer.name || 'Trainer').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
                  const isAvailable = String(trainer.availability || '').toLowerCase().startsWith('available');
                  const workloadTone = trainer.status === 'Overloaded'
                    ? 'bg-rose-100 text-rose-700'
                    : trainer.status === 'Normal'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-emerald-100 text-emerald-700';
                  return (
                    <article key={trainer.id} className="group overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#8EC5F5] hover:shadow-lg">
                      <div className="h-1.5 bg-gradient-to-r from-[#3478C8] to-[#8EC5F5]" />
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#142B4A] text-sm font-bold text-white shadow-sm">{initials}</div>
                            <div className="min-w-0">
                              <h3 className="truncate text-base font-bold text-[#142B4A]">{trainer.name}</h3>
                              <p className="mt-0.5 text-xs font-semibold text-[#3478C8]">{trainer.trainerCode}</p>
                            </div>
                          </div>
                          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${workloadTone}`}>{trainer.status || 'Available'}</span>
                        </div>
                        <div className="mt-5 grid grid-cols-2 gap-3">
                          <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3">
                            <div className="text-[11px] font-semibold text-slate-500">Availability</div>
                            <p className={`mt-2 truncate text-xs font-bold ${isAvailable ? 'text-emerald-700' : 'text-slate-600'}`}>{trainer.availability || 'Not set'}</p>
                          </div>
                          <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3">
                            <div className="text-[11px] font-semibold text-slate-500">Workload</div>
                            <p className="mt-2 text-xs font-bold text-[#142B4A]">{trainer.hoursPerWeek || 0} hrs/week</p>
                          </div>
                        </div>
                        <div className="mt-3 rounded-xl border border-slate-100 p-3">
                          <div className="text-[11px] font-semibold text-slate-500">Assigned batches</div>
                          <p className="mt-2 min-h-5 text-xs font-semibold leading-5 text-[#142B4A]">{trainer.batches || 'None'}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
                        <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE7F4] bg-white px-3 py-1.5 text-xs font-semibold text-[#3478C8] hover:border-[#3478C8]" onClick={() => setSelectedTrainer(record)}>
                          <Icon name="eye" size={14} /> View Profile
                        </button>
                        <button type="button" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#142B4A] hover:bg-white" onClick={() => {
                          setDialogTable(MODULES.trainers.tables['Trainer Records']);
                          setDialog({ mode: 'edit', record });
                        }}>
                          <Icon name="edit" size={14} /> Edit
                        </button>
                        <button type="button" className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50" onClick={() => setConfirm(record)}>
                          <Icon name="trash" size={14} /> Delete
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : isStudentProfileCardView ? (
              <div className="p-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {view.length === 0 ? (
                  <p className="col-span-full py-8 text-center text-sm text-slate-500">No students match your filters.</p>
                ) : view.map((student) => (
                  <article
                    key={student.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedStudent(student)}
                    onKeyDown={(event) => event.key === 'Enter' && setSelectedStudent(student)}
                    className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-[#3478C8] hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#142B4A] text-sm font-bold text-white">
                          {String(student.name || 'Student').split(' ').map((part) => part[0]).join('').slice(0, 2)}
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-[#142B4A]">{student.name}</h3>
                          <p className="text-xs text-slate-500">{student.studentCode}</p>
                        </div>
                      </div>
                      <span className={`pill ${pillClass(student.status)}`}>{student.status}</span>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-[#F3F6FB] p-3 text-xs">
                      <div><span className="text-slate-500">Course</span><b className="block text-[#142B4A]">{student.course || '—'}</b></div>
                      <div><span className="text-slate-500">Batch</span><b className="block text-[#142B4A]">{student.batch || '—'}</b></div>
                    </div>
                    <p className="mt-3 text-right text-xs font-semibold text-[#3478C8]">View profile →</p>
                  </article>
                ))}
              </div>
            ) : isCourseCardView ? (
              <div className="p-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {view.length === 0 ? (
                  <p className="col-span-full py-8 text-center text-sm text-slate-500">
                    No courses are assigned to this branch.
                  </p>
                ) : (
                  view.map((course) => (
                    <article
                      key={course.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedCourseId(course.id)}
                      onKeyDown={(event) => event.key === 'Enter' && setSelectedCourseId(course.id)}
                      className="flex cursor-pointer flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm transition-all hover:border-[#3478C8] hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8EC5F5]/30 text-[#3478C8]">
                            <Icon name="book" size={20} />
                          </span>
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${course.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                            {course.status}
                          </span>
                        </div>
                        <h3 className="mt-4 text-lg font-bold text-[#142B4A]">{course.name}</h3>
                        {course.code && <p className="mt-0.5 text-xs font-semibold text-[#3478C8]">{course.code}</p>}
                        <p className="mt-1 text-xs text-slate-500 line-clamp-2">{course.description}</p>
                        <div className="mt-3 space-y-1.5 rounded-xl bg-[#F3F6FB] p-3 text-xs">
                          <div className="flex justify-between font-bold text-[#142B4A]">
                            <span>Total Course Fee</span><span>{inr(course.fee)}</span>
                          </div>
                          <div className="flex justify-between text-slate-500">
                            <span>Tuition / Reg / Exam</span>
                            <span>{inr(course.tuitionFee)} / {inr(course.registrationFee)} / {inr(course.examFee)}</span>
                          </div>
                          {Number(course.otherFee) > 0 && (
                            <div className="flex justify-between text-slate-500"><span>Other Charges</span><span>{inr(course.otherFee)}</span></div>
                          )}
                          <div className="flex justify-between text-slate-500"><span>Installment Plan</span><span>{course.installmentPlan || '3 Installments'}</span></div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <span>{course.duration_weeks ? `${course.duration_weeks} weeks` : course.duration}</span>
                          <span>{Number(course.students || 0).toLocaleString('en-IN')} enrolled</span>
                          <span className="font-medium text-[#3478C8]">
                            {(course.branch_ids || []).map((id) => ({ 1: 'Pune', 2: 'Nashik', 3: 'Bangalore' }[id])).filter(Boolean).join(', ') || 'All Branches'}
                          </span>
                        </div>
                        {(() => {
                          const stats = getCourseCompletionStats(course.name);
                          return (
                            <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5">
                              <div className="flex items-center justify-between text-[11px] font-semibold text-[#142B4A]">
                                <span>Syllabus Completion</span>
                                <span className="text-[#3478C8]">
                                  {stats.completedTopics}/{stats.totalTopics} topics · {stats.percent}%
                                </span>
                              </div>
                              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className={`h-full rounded-full transition-all ${stats.percent >= 100 ? 'bg-emerald-500' : 'bg-[#3478C8]'}`}
                                  style={{ width: `${stats.percent}%` }}
                                />
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                      <div className="mt-4 flex items-center border-t border-slate-100 pt-3">
                        <button type="button" className="text-xs font-semibold text-[#3478C8]" onClick={(event) => { event.stopPropagation(); setSelectedCourseId(course.id); }}>
                          Design syllabus &amp; view details →
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            ) : isTrainerCardView ? (
              <div className="p-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {view.length === 0 ? (
                  <p className="col-span-full py-8 text-center text-sm text-slate-500">
                    No trainers match your filters.
                  </p>
                ) : (
                  view.map((t) => {
                    const alloc = allAllocations.filter((a) => a.trainer === t.name && a.status === 'Active');
                    const perf = allPerf.find((p) => p.trainer === t.name);
                    return (
                      <div
                        key={t.id}
                        onClick={() => setSelectedTrainer(t)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => e.key === 'Enter' && setSelectedTrainer(t)}
                        className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-[#3478C8] hover:shadow-md space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#142B4A] text-xs font-bold text-white">
                              {String(t.name || 'TR').split(' ').map((p) => p[0]).join('').slice(0, 2)}
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-[#142B4A]">{t.name}</h4>
                              <p className="text-xs text-slate-500">{t.trainerCode} · {t.employmentType}</p>
                            </div>
                          </div>
                          <span className={`pill ${pillClass(t.status)}`}>{t.status}</span>
                        </div>
                        <div className="text-xs text-slate-600 space-y-1">
                          <p><strong>Expertise:</strong> {t.expertise}</p>
                          <p><strong>Experience:</strong> {t.experience} yrs · <strong>Qualification:</strong> {t.qualification || '—'}</p>
                        </div>
                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F3F6FB] p-2.5 text-center text-xs">
                          <div>
                            <b className="text-[#142B4A]">{alloc.length}</b>
                            <div className="text-[10px] text-slate-500">Batches</div>
                          </div>
                          <div>
                            <b className="text-[#3478C8]">{perf ? `${perf.rating}/5` : '4.6/5'}</b>
                            <div className="text-[10px] text-slate-500">Rating</div>
                          </div>
                          <div>
                            <b className="text-emerald-700">{perf ? `${perf.passRate}%` : '92%'}</b>
                            <div className="text-[10px] text-slate-500">Pass Rate</div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : isBatchCardView ? (
              <div className="p-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {view.length === 0 ? (
                  <p className="col-span-full py-8 text-center text-sm text-slate-500">
                    No batches match your filters.
                  </p>
                ) : (
                  view.map((b) => {
                    const enrolled = allStudents.filter((s) => s.batch === b.name && s.status !== 'Dropped');
                    return (
                      <div
                        key={b.id}
                        onClick={() => {
                          setBatchStudentsExpanded(true);
                          setSelectedBatch(b);
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            setBatchStudentsExpanded(true);
                            setSelectedBatch(b);
                          }
                        }}
                        className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-[#3478C8] hover:shadow-md space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-semibold text-[#3478C8]">{b.batchCode}</span>
                            <h4 className="text-base font-bold text-[#142B4A]">{b.name}</h4>
                            <p className="text-xs text-slate-500">{b.course}</p>
                          </div>
                          {canWrite ? (
                            <select
                              aria-label={`Status for ${b.name}`}
                              value={b.status || 'Inactive'}
                              onClick={(event) => event.stopPropagation()}
                              onChange={(event) => updateBatchStatus(b, event.target.value)}
                              className="rounded-full border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-[#142B4A]"
                            >
                              {['Active', 'Inactive', 'Completed'].map((status) => <option key={status}>{status}</option>)}
                            </select>
                          ) : (
                            <span className={`pill ${pillClass(b.status)}`}>{b.status}</span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 space-y-1">
                          <p><strong>Schedule:</strong> {b.startTime || '10:00'} – {b.endTime || '12:00'}</p>
                          <p><strong>Dates:</strong> {fmt(b.startDate)} → {fmt(b.endDate)}</p>
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-[#F3F6FB] px-3 py-2 text-xs">
                          <span className="font-semibold text-[#142B4A]">
                            Students in batch: {enrolled.length} / {b.capacity}
                          </span>
                          <span className="font-semibold text-[#3478C8]">View details →</span>
                        </div>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedBatch(b);
                            setBatchStudentsExpanded(true);
                          }}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#C9DCEF] bg-white px-3 py-2.5 text-xs font-semibold text-[#3478C8] transition-colors hover:border-[#3478C8] hover:bg-[#F3F8FD]"
                        >
                          <Icon name="users" size={15} />
                          View Enrolled Students ({enrolled.length})
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="tw">
                <table>
                  <thead>
                    <tr>
                      {columns.map((c) => (
                        <th key={c.key} aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                          <button className="th-btn" onClick={() => sortBy(c.key)}>{c.label.toUpperCase()}<i>{sort.key === c.key ? (sort.dir === 'asc' ? '▲' : '▼') : ''}</i></button>
                        </th>
                      ))}
                      <th>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.length ? view.map((r) => (
                      <tr key={r.id}>
                        {columns.map((c, i) => (
                          <td key={c.key} className={c.key === table.nameKey ? 'nm' : i === 0 ? 'ref' : ''}>
                            {c.key === table.nameKey ? <b><Cell col={c} row={r} table={table} /></b> : <Cell col={c} row={r} table={table} />}
                          </td>
                        ))}
                        <td>
                          <div className="acts">
                            {(table.actions || []).filter((a) => a.when(r)).map((a) => (
                              <button key={a.label} className={`act-btn ${a.tone || ''}`} onClick={() => patch(r, a.patch)}>{a.label}</button>
                            ))}
                            <button aria-label="View" title="View" onClick={() => setDialog({ mode: 'view', record: r })}><Icon name="eye" size={16} /></button>
                            {canWrite && <button aria-label="Edit" title="Edit" onClick={() => setDialog({ mode: 'edit', record: r })}><Icon name="edit" size={16} /></button>}
                            {canWrite && <button className="del" aria-label="Delete" title="Delete" onClick={() => setConfirm(r)}><Icon name="trash" size={16} /></button>}
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr><td className="empty" colSpan={columns.length + 1}>
                        {courseScopedRows.length && filtersOn ? 'No records match your filters.' : `No ${feature.toLowerCase()} yet.`}
                        {courseScopedRows.length === 0 && table.canAdd !== false && canWrite && <div><button className="btn" style={{ marginTop: 12 }} onClick={() => setDialog({ mode: 'add', record: null })}>Add the first one</button></div>}
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <div className="foot">
              <span>Showing {view.length} of {list.length} records</span>
              <div className="foot-r">
                <label className="psz">Rows
                  <select aria-label="Rows per page" value={pageSize} onChange={(e) => { setPageSize(+e.target.value); setPage(1); }}>
                    {[5, 10, 25, 50].map((n) => <option key={n}>{n}</option>)}
                  </select>
                </label>
                <div className="pager">
                  <button disabled={current === 1} onClick={() => setPage(current - 1)} aria-label="Previous page">&lsaquo;</button>
                  {Array.from({ length: pages }, (_, i) => i + 1)
                    .filter((n) => n === 1 || n === pages || Math.abs(n - current) <= 1)
                    .map((n, i, arr) => (
                      <span key={n} style={{ display: 'contents' }}>
                        {i > 0 && n - arr[i - 1] > 1 && <span className="gap">…</span>}
                        <button className={n === current ? 'on' : ''} onClick={() => setPage(n)}>{n}</button>
                      </span>
                    ))}
                  <button disabled={current === pages} onClick={() => setPage(current + 1)} aria-label="Next page">&rsaquo;</button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {selectedCourseId && (() => {
        const course = allCourses.find((item) => item.id === selectedCourseId);
        if (!course) return null;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
            <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl">
              <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-100 bg-white px-6 py-4">
                <div>
                  <p className="text-xs font-semibold text-[#3478C8]">{course.code}</p>
                  <h3 className="text-xl font-bold text-[#142B4A]">{course.name}</h3>
                </div>
                <button type="button" className="act-btn" onClick={() => { setSelectedCourseId(null); setSyllabusEditor(null); }}>Close</button>
              </div>
              <div className="space-y-5 p-6">
                <dl className="grid gap-3 rounded-xl bg-[#F3F6FB] p-4 text-sm sm:grid-cols-3">
                  <div><dt className="text-xs text-slate-500">Duration</dt><dd className="font-semibold text-[#142B4A]">{course.duration || '—'}</dd></div>
                  <div><dt className="text-xs text-slate-500">Fees</dt><dd className="font-semibold text-[#142B4A]">{inr(course.fee)}</dd></div>
                  <div><dt className="text-xs text-slate-500">Status</dt><dd><span className={`pill ${pillClass(course.status)}`}>{course.status}</span></dd></div>
                </dl>

                <section>
                  <h4 className="text-sm font-bold text-[#142B4A]">Course Description</h4>
                  <p className="mt-2 rounded-xl border border-slate-200 p-4 text-sm leading-6 text-slate-600">
                    {course.description || 'No description available.'}
                  </p>
                </section>

                <section>
                  {(() => {
                    const stats = getCourseCompletionStats(course.name);
                    return (
                      <div className="mb-4 rounded-xl border border-slate-200 bg-[#F3F6FB] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#142B4A]">
                          <span>Course Syllabus Progress (updated by Trainer)</span>
                          <span className="text-[#3478C8]">
                            {stats.completedTopics} / {stats.totalTopics} topics completed ({stats.percent}%)
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full transition-all ${stats.percent >= 100 ? 'bg-emerald-500' : 'bg-[#3478C8]'}`}
                            style={{ width: `${stats.percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-sm font-bold text-[#142B4A]">Course Syllabus Designer</h4>
                    {canWrite && <button type="button" className="btn" onClick={() => openSyllabusEditor()}>+ Add topic</button>}
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {courseSyllabus.length ? courseSyllabus.map((topic, idx) => (
                      <div key={topic.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <b className="text-sm text-[#142B4A]">
                                {idx + 1}. {topic.module}
                              </b>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  topic.completed
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {topic.completed ? 'Completed' : 'Pending'}
                              </span>
                              <span className="text-xs text-slate-500">{topic.hours} hrs</span>
                            </div>

                            {Array.isArray(topic.subTopics) && topic.subTopics.length > 0 && (
                              <ul className="mt-2 space-y-1 pl-3 text-xs text-slate-600">
                                {topic.subTopics.map((st) => (
                                  <li key={st.id} className="flex items-center gap-1.5">
                                    <span
                                      className={`inline-block h-1.5 w-1.5 rounded-full ${
                                        st.completed || topic.completed ? 'bg-emerald-500' : 'bg-[#3478C8]'
                                      }`}
                                    />
                                    <span className={st.completed || topic.completed ? 'text-emerald-700 font-medium' : ''}>
                                      {st.title}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          {canWrite && (
                            <div className="flex shrink-0 gap-2">
                              <button type="button" className="act-btn" onClick={() => openSyllabusEditor(topic)}>Edit</button>
                              <button type="button" className="act-btn danger" onClick={() => deleteSyllabus(topic)}>Delete</button>
                            </div>
                          )}
                        </div>
                      </div>
                    )) : <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">No syllabus topics added yet. Click &ldquo;+ Add topic&rdquo; to design the syllabus.</p>}
                  </div>

                  {syllabusEditor && (
                    <form onSubmit={saveSyllabus} className="mt-4 space-y-3 rounded-xl border border-[#8EC5F5] bg-[#F3F8FD] p-4">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="sm:col-span-2 text-xs font-semibold text-[#142B4A]">Topic name *
                          <input className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={syllabusForm.module} onChange={(event) => setSyllabusForm((current) => ({ ...current, module: event.target.value }))} placeholder="e.g. Module 1: Hooks & Context" required />
                        </label>
                        <label className="text-xs font-semibold text-[#142B4A]">Hours *
                          <input type="number" min="1" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={syllabusForm.hours} onChange={(event) => setSyllabusForm((current) => ({ ...current, hours: event.target.value }))} placeholder="e.g. 12" required />
                        </label>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#142B4A]">Sub-topics inside this topic</span>
                          <button type="button" onClick={addSubTopicField} className="text-xs font-semibold text-[#3478C8] hover:underline">
                            + Add sub-topic
                          </button>
                        </div>
                        {(syllabusForm.subTopics || []).map((st, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={st.title}
                              onChange={(event) => updateSubTopicField(idx, event.target.value)}
                              placeholder={`Sub-topic ${idx + 1}`}
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                            />
                            <button
                              type="button"
                              onClick={() => removeSubTopicField(idx)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                              title="Remove sub-topic"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button type="button" className="act-btn" onClick={() => setSyllabusEditor(null)}>Cancel</button>
                        <button type="submit" className="btn">{syllabusEditor.mode === 'edit' ? 'Save topic & sub-topics' : 'Add topic'}</button>
                      </div>
                    </form>
                  )}
                </section>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Trainer Profile Detail Modal (3.6) */}
      {selectedTrainer && (() => {
        const allocs = allAllocations.filter((a) => a.trainer === selectedTrainer.name);
        const perf = allPerf.find((p) => p.trainer === selectedTrainer.name);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
            <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl space-y-4">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-[#142B4A]">{selectedTrainer.name}</h3>
                  <p className="text-xs text-slate-500">
                    {selectedTrainer.trainerCode} · {selectedTrainer.expertise} · {selectedTrainer.employmentType}
                  </p>
                </div>
                <span className={`pill ${pillClass(selectedTrainer.status)}`}>{selectedTrainer.status}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Academic Qualification</p>
                  <p className="mt-0.5 font-bold text-[#142B4A]">{selectedTrainer.qualification || 'M.Tech / B.E.'}</p>
                </div>
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Experience &amp; Joining</p>
                  <p className="mt-0.5 font-bold text-[#142B4A]">
                    {selectedTrainer.experience} yrs · {fmt(selectedTrainer.joiningDate)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Employment Details</p>
                  <p className="mt-0.5 font-bold text-[#142B4A]">
                    {selectedTrainer.employmentType || 'Not specified'}
                  </p>
                  <p className="text-slate-500">
                    Joining: {fmt(selectedTrainer.joiningDate)} · Monthly Pay: ₹{Number(selectedTrainer.monthlyPay || 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-slate-500">Status: {selectedTrainer.status || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Contact</p>
                  <p className="mt-0.5 font-semibold text-[#142B4A]">{selectedTrainer.phone}</p>
                  <p className="text-slate-500">{selectedTrainer.email}</p>
                </div>
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Performance Review</p>
                  <p className="mt-0.5 font-bold text-emerald-700">
                    Rating {perf ? perf.rating : 4.6}/5 · Pass Rate {perf ? perf.passRate : 92}%
                  </p>
                  <p className="text-slate-500">Feedback {perf ? perf.feedbackScore : 90}%</p>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-bold uppercase text-slate-500">Assigned Batches ({allocs.length})</p>
                {allocs.length === 0 ? (
                  <p className="text-xs text-slate-500">No batches currently allocated.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {allocs.map((a) => (
                      <span key={a.id} className="rounded-lg border border-slate-200 bg-[#F3F6FB] px-2.5 py-1 text-xs font-semibold text-[#142B4A]">
                        {a.batch} ({a.hoursPerWeek} hrs/wk · {a.status})
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                {canWrite && (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => {
                      const rec = selectedTrainer;
                      setSelectedTrainer(null);
                      setDialog({ mode: 'edit', record: rec });
                    }}
                  >
                    Edit Trainer
                  </button>
                )}
                <button type="button" className="btn" onClick={() => setSelectedTrainer(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {selectedTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-semibold text-[#3478C8]">{selectedTransfer.reference}</p>
                <h3 className="text-lg font-bold text-[#142B4A]">{selectedTransfer.studentName}</h3>
                <p className="text-xs text-slate-500">{selectedTransfer.studentCode}</p>
              </div>
              <span className={`pill ${pillClass(selectedTransfer.status)}`}>{selectedTransfer.status}</span>
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl bg-[#F3F6FB] p-3"><dt className="text-xs text-slate-500">From branch</dt><dd className="font-semibold text-[#142B4A]">{selectedTransfer.fromBranch}</dd></div>
              <div className="rounded-xl bg-[#F3F6FB] p-3"><dt className="text-xs text-slate-500">To branch</dt><dd className="font-semibold text-[#142B4A]">{selectedTransfer.toBranch}</dd></div>
              <div className="rounded-xl bg-[#F3F6FB] p-3"><dt className="text-xs text-slate-500">Requested on</dt><dd className="font-semibold text-[#142B4A]">{selectedTransfer.requestedOn}</dd></div>
              <div className="rounded-xl bg-[#F3F6FB] p-3"><dt className="text-xs text-slate-500">Course</dt><dd className="font-semibold text-[#142B4A]">{selectedTransfer.course || '—'}</dd></div>
              <div className="rounded-xl bg-[#F3F6FB] p-3 sm:col-span-2"><dt className="text-xs text-slate-500">Reason</dt><dd className="mt-1 text-[#142B4A]">{selectedTransfer.reason || '—'}</dd></div>
            </dl>
            <div className="mt-5 flex justify-end gap-2">
              {!selectedTransfer.forwardedToSuperAdmin && (
                <button type="button" className="btn" onClick={() => {
                  forwardTransferRequestToSuperAdmin(selectedTransfer.reference);
                  setTransferRequests(loadErpSyncState().transferRequests || []);
                  setSelectedTransfer(null);
                  toast('Transfer request forwarded to Super Admin');
                }}>Redirect to Super Admin</button>
              )}
              <button type="button" className="act-btn" onClick={() => setSelectedTransfer(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-100 bg-white px-6 py-4">
              <div>
                <h3 className="text-xl font-bold text-[#142B4A]">{selectedStudent.name}</h3>
                <p className="text-xs text-slate-500">{selectedStudent.studentCode} · {selectedStudent.course}</p>
              </div>
              <button type="button" className="act-btn" onClick={() => { setSelectedStudent(null); setStudentProfileEditor(null); }}>Close</button>
            </div>
            <div className="space-y-5 p-6">
              {[
                ['personal', 'Personal Details', [
                  ['name', 'Full name'], ['dob', 'Date of birth'], ['gender', 'Gender'], ['phone', 'Phone'],
                  ['email', 'Email'], ['guardian', 'Guardian name'], ['address', 'Address'],
                ]],
                ['academic', 'Academic Details', [
                  ['qualification', 'Qualification'], ['college', 'College / School'], ['yearOfPassing', 'Year of passing'], ['percentage', 'Percentage / CGPA'],
                ]],
                ['status', 'Student Status', [
                  ['status', 'Status'], ['statusReason', 'Status reason'], ['statusSince', 'Status since'],
                ]],
              ].map(([section, title, fields]) => (
                <section key={section} className="rounded-xl border border-[#E2E8F0] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-sm font-bold text-[#142B4A]">{title}</h4>
                    {canWrite && (
                      <button type="button" className="act-btn" onClick={() => studentProfileEditor === section ? setStudentProfileEditor(null) : openStudentProfileEditor(section)}>
                        {studentProfileEditor === section ? 'Cancel' : 'Edit'}
                      </button>
                    )}
                  </div>
                  {studentProfileEditor === section ? (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {fields.map(([key, label]) => (
                        <label key={key} className="text-xs font-semibold text-slate-600">
                          {label}
                          {key === 'gender' ? (
                            <select className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={studentProfileDraft[key] || ''} onChange={(event) => setStudentProfileDraft((draft) => ({ ...draft, [key]: event.target.value }))}>
                              {['Male', 'Female', 'Other'].map((value) => <option key={value}>{value}</option>)}
                            </select>
                          ) : key === 'status' ? (
                            <select className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={studentProfileDraft[key] || ''} onChange={(event) => setStudentProfileDraft((draft) => ({ ...draft, [key]: event.target.value }))}>
                              {['Active', 'Inactive', 'Dropped', 'Completed'].map((value) => <option key={value}>{value}</option>)}
                            </select>
                          ) : (
                            <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={studentProfileDraft[key] ?? ''} onChange={(event) => setStudentProfileDraft((draft) => ({ ...draft, [key]: event.target.value }))} />
                          )}
                        </label>
                      ))}
                      <div className="sm:col-span-2 flex justify-end"><button type="button" className="btn" onClick={saveStudentProfile}>Save changes</button></div>
                    </div>
                  ) : (
                    <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                      {fields.map(([key, label]) => (
                        <div key={key} className="rounded-lg bg-[#F3F6FB] p-3">
                          <dt className="text-xs text-slate-500">{label}</dt>
                          <dd className="mt-1 text-sm font-semibold text-[#142B4A]">{selectedStudent[key] || '—'}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </section>
              ))}

              <section className="rounded-xl border border-[#E2E8F0] p-4">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-sm font-bold text-[#142B4A]">Documents</h4>
                  {canWrite && <button type="button" className="act-btn" onClick={() => openDocumentEditor()}>Add document</button>}
                </div>
                <div className="mt-3 space-y-2">
                  {studentDocuments.length ? studentDocuments.map((document) => (
                    <div key={document.id} className="flex items-center justify-between gap-3 rounded-lg bg-[#F3F6FB] p-3 text-xs">
                      <div>
                        <b className="text-[#142B4A]">{document.docType}</b>
                        {document.fileData ? (
                          <a
                            href={document.fileData}
                            download={document.fileName}
                            className="block text-[#3478C8] hover:underline"
                          >
                            {document.fileName}{document.fileSize ? ` (${document.fileSize})` : ''}
                          </a>
                        ) : (
                          <p className="text-slate-500">{document.fileName}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`pill ${pillClass(document.status)}`}>{document.status}</span>
                        {canWrite && <button type="button" className="act-btn" onClick={() => openDocumentEditor(document)}>Edit</button>}
                        {canWrite && <button type="button" className="act-btn danger" onClick={() => deleteDocument(document)}>Delete</button>}
                      </div>
                    </div>
                  )) : <p className="rounded-lg bg-[#F3F6FB] p-3 text-xs text-slate-500">No documents found for this student.</p>}
                </div>
                {documentEditor && (
                  <div className="mt-3 grid gap-3 rounded-xl border border-[#8EC5F5] bg-[#F3F8FD] p-4 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-slate-600">Document type
                      <select className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={documentDraft.docType} onChange={(event) => setDocumentDraft((draft) => ({ ...draft, docType: event.target.value }))}>
                        {['Aadhaar Card', 'Passport Photo', 'SSC Marksheet', 'HSC Marksheet', 'Degree Marksheet', 'Transfer Certificate', 'Other'].map((value) => <option key={value}>{value}</option>)}
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-slate-600">Document file
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,image/*,application/pdf"
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm file:mr-3 file:border-0 file:bg-[#EAF2FC] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#3478C8]"
                        onChange={handleDocumentUpload}
                      />
                      {documentDraft.fileName && (
                        <p className="mt-1 text-[11px] font-normal text-slate-500">
                          Selected: {documentDraft.fileName}{documentDraft.fileSize ? ` (${documentDraft.fileSize})` : ''}
                        </p>
                      )}
                    </label>
                    <label className="text-xs font-semibold text-slate-600">Uploaded on
                      <input type="date" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={documentDraft.uploadedOn} onChange={(event) => setDocumentDraft((draft) => ({ ...draft, uploadedOn: event.target.value }))} />
                    </label>
                    <label className="text-xs font-semibold text-slate-600">Status
                      <select className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={documentDraft.status} onChange={(event) => setDocumentDraft((draft) => ({ ...draft, status: event.target.value }))}>
                        {['Pending', 'Verified', 'Rejected'].map((value) => <option key={value}>{value}</option>)}
                      </select>
                    </label>
                    <div className="sm:col-span-2 flex justify-end gap-2">
                      <button type="button" className="act-btn" onClick={() => setDocumentEditor(null)}>Cancel</button>
                      <button type="button" className="btn" onClick={saveDocument}>Save document</button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* Batch Management Detail Modal (3.7) */}
      {selectedBatch && (() => {
        const courseInfo = allCourses.find((c) => c.name === selectedBatch.course);
        const enrolled = allStudents.filter((s) => s.batch === selectedBatch.name && s.status !== 'Dropped');
        const availableStudents = allStudents.filter(
          (student) => student.course === selectedBatch.course
            && student.batch !== selectedBatch.name
            && student.status !== 'Dropped',
        );
        const assignmentResults = availableStudents.filter((student) => {
          const query = studentAssignmentSearch.trim().toLowerCase();
          return !query || [student.name, student.studentCode]
            .some((value) => String(value || '').toLowerCase().includes(query));
        });
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/45 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4">
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-[#142B4A]">
                    Batch {selectedBatch.name} ({selectedBatch.batchCode})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Course: {selectedBatch.course}
                    {courseInfo ? ` · ${courseInfo.duration} · Fee ${inr(courseInfo.fee)}` : ''}
                  </p>
                </div>
                <span className={`pill ${pillClass(selectedBatch.status)}`}>{selectedBatch.status}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Schedule &amp; Dates</p>
                  <p className="mt-0.5 font-bold text-[#142B4A]">
                    {selectedBatch.startTime || '10:00'} – {selectedBatch.endTime || '12:00'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {fmt(selectedBatch.startDate)} → {fmt(selectedBatch.endDate)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F3F6FB] p-3">
                  <p className="text-slate-500">Students in batch</p>
                  <p className="mt-0.5 text-lg font-bold text-[#3478C8]">
                    {enrolled.length} / {selectedBatch.capacity}
                  </p>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase text-slate-500">
                    Enrolled Students ({enrolled.length})
                  </p>
                  {batchStudentsExpanded && (
                    <button type="button" className="text-xs font-semibold text-[#3478C8]" onClick={() => setBatchStudentsExpanded(false)}>
                      Collapse
                    </button>
                  )}
                </div>
                {!batchStudentsExpanded && (
                  <button type="button" className="mb-3 text-xs font-semibold text-[#3478C8]" onClick={() => setBatchStudentsExpanded(true)}>
                    Show enrolled student list
                  </button>
                )}
                {batchStudentsExpanded && <>
                {canWrite && (
                  <div className="mb-3 rounded-xl border border-slate-200 bg-[#F3F6FB] p-3">
                    <label className="text-xs font-semibold text-[#142B4A]" htmlFor="batch-student-search">
                      Search students for this course
                    </label>
                    <input
                      id="batch-student-search"
                      type="search"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      placeholder="Search by name or student ID"
                      value={studentAssignmentSearch}
                      onChange={(event) => setStudentAssignmentSearch(event.target.value)}
                    />
                    <div className="mt-2 max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
                      {assignmentResults.length ? assignmentResults.map((student) => (
                        <button
                          type="button"
                          key={student.id}
                          className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs hover:bg-[#EFF6FF] ${
                            String(studentToAdd) === String(student.id) ? 'bg-[#E8F1FC]' : ''
                          }`}
                          onClick={() => setStudentToAdd(String(student.id))}
                        >
                          <span>
                            <b className="text-[#142B4A]">{student.name}</b>
                            <span className="ml-2 text-slate-500">{student.studentCode}</span>
                          </span>
                          {student.batch ? (
                            <span className="text-slate-500">Current batch: {student.batch}</span>
                          ) : (
                            <span className="text-slate-500">No batch</span>
                          )}
                        </button>
                      )) : (
                        <p className="p-3 text-xs text-slate-500">
                          {availableStudents.length ? 'No students match your search.' : 'No unassigned students found for this course.'}
                        </p>
                      )}
                    </div>
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        className="btn"
                        disabled={!studentToAdd || enrolled.length >= Number(selectedBatch.capacity)}
                        onClick={() => assignStudentToBatch(selectedBatch)}
                      >
                        Add selected student to batch
                      </button>
                    </div>
                  </div>
                )}
                {enrolled.length === 0 ? (
                  <p className="text-xs text-slate-500">No students enrolled in this batch yet.</p>
                ) : (
                  <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                    {enrolled.map((s) => (
                      <div key={s.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <div>
                          <span className="font-semibold text-[#142B4A]">{s.name}</span>
                          <span className="ml-2 text-slate-500">{s.studentCode}</span>
                        </div>
                        <span className={`pill ${pillClass(s.status)}`}>{s.status}</span>
                      </div>
                    ))}
                  </div>
                )}
                </>}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                {canWrite && (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => {
                      const rec = selectedBatch;
                      setSelectedBatch(null);
                      setDialog({ mode: 'edit', record: rec });
                    }}
                  >
                    Edit Batch
                  </button>
                )}
                <button type="button" className="btn" onClick={() => setSelectedBatch(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {admissionFormOpen && (
        <BranchOwnerAdmissionForm
          branchName={String(profile?.branch || 'Pune').replace(/\s+Main$/i, '')}
          courses={allCourses}
          batches={allBatches}
          onSubmit={submitAdmission}
          onClose={() => setAdmissionFormOpen(false)}
        />
      )}

      {dialog && (
        <RecordDialog
          key={`${feature}-${dialog.mode}-${dialog.record?.id ?? 'new'}`}
          mode={dialog.mode}
          table={dialogTable || table}
          record={dialog.record}
          onSave={save}
          onClose={() => { setDialog(null); setDialogTable(null); }}
        />
      )}
      {confirm && (
        <ConfirmDialog
          message={`This will permanently delete ${table.id ? confirm[table.id.key] : confirm[table.nameKey] || 'this record'}.${table.id ? ' Its ID will not be reused.' : ''}`}
          onConfirm={doDelete}
          onCancel={() => setConfirm(null)}
        />
      )}
    </>
  );
}
