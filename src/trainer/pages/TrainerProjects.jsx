import { useEffect, useState } from 'react';
import { CheckCircle2, FolderKanban, MessageSquare, Search, ExternalLink } from 'lucide-react';
import FormModal from '../components/FormModal';
import {
  ERP_SYNC_EVENT,
  loadErpSyncState,
  saveSyncedProjectReview,
} from '../../utils/erpSyncStore';

const INITIAL_PROJECTS = [
  {
    id: 'PR-3001',
    title: 'Inventory Management System',
    student: 'Rohan Deshmukh',
    batch: 'Full Stack Batch FS-24',
    progress: 85,
    submissionNote: 'REST API + Stock adjustment module pushed with unit tests.',
    repoUrl: 'https://github.com/streamline-demo/inventory-system',
    status: 'In Review',
    feedback: 'Clean API structure; add pagination on product listing before final sign-off.',
    updated: 'Updated 2 hours ago',
  },
  {
    id: 'PR-3002',
    title: 'Customer Churn Prediction Dashboard',
    student: 'Karan Patel',
    batch: 'Data Analytics Batch DA-12',
    progress: 100,
    submissionNote: 'Final Jupyter notebook + Streamlit dashboard deployed.',
    repoUrl: 'https://github.com/streamline-demo/churn-dashboard',
    status: 'Verified',
    feedback: 'Excellent feature engineering and clear ROC/AUC evaluation.',
    updated: 'Verified yesterday',
  },
  {
    id: 'PR-3003',
    title: 'E-Learning Mobile UI Kit',
    student: 'Meera Iyer',
    batch: 'UI/UX Batch UX-07',
    progress: 65,
    submissionNote: 'Wireframes and interactive Figma prototype shared for review.',
    repoUrl: 'https://github.com/streamline-demo/uiux-kit',
    status: 'Needs Revision',
    feedback: 'Improve contrast ratio on dark cards and add tablet breakpoints.',
    updated: 'Updated 3 days ago',
  },
  {
    id: 'PR-3004',
    title: 'CI/CD Docker Pipeline',
    student: 'Aditya Singh',
    batch: 'Cloud & DevOps Batch CD-05',
    progress: 92,
    submissionNote: 'GitHub Actions workflow + multi-stage Dockerfile submitted.',
    repoUrl: 'https://github.com/streamline-demo/devops-pipeline',
    status: 'In Review',
    feedback: '',
    updated: 'Updated today',
  },
];

const STATUS_BADGE = {
  Verified: 'bg-emerald-100 text-emerald-700',
  'In Review': 'bg-amber-100 text-amber-700',
  'Needs Revision': 'bg-rose-100 text-rose-700',
};

function mergeProjectsWithSync() {
  const synced = loadErpSyncState().projectReviews || [];
  const merged = INITIAL_PROJECTS.map((p) => {
    const match = synced.find(
      (s) =>
        s.id === p.id ||
        s.title?.toLowerCase() === p.title.toLowerCase(),
    );
    return match ? { ...p, ...match } : p;
  });
  for (const s of synced) {
    if (
      !merged.some(
        (m) =>
          m.id === s.id ||
          (m.projectId && m.projectId === s.projectId) ||
          m.title?.toLowerCase() === (s.title || '').toLowerCase(),
      )
    ) {
      merged.unshift(s);
    }
  }
  return merged;
}

export default function TrainerProjects() {
  const [projects, setProjects] = useState(mergeProjectsWithSync);
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('All');
  const [reviewing, setReviewing] = useState(null);
  const [feedbackDraft, setFeedbackDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState('Verified');
  const [progressDraft, setProgressDraft] = useState(80);

  useEffect(() => {
    const sync = () => setProjects(mergeProjectsWithSync());
    window.addEventListener(ERP_SYNC_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ERP_SYNC_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const batches = ['All', ...new Set(projects.map((p) => p.batch))];

  const filtered = projects.filter((p) => {
    const q = search.trim().toLowerCase();
    const matchBatch = batchFilter === 'All' || p.batch === batchFilter;
    const matchSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.student.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q);
    return matchBatch && matchSearch;
  });

  const openReview = (proj) => {
    setReviewing(proj);
    setFeedbackDraft(proj.feedback || '');
    setStatusDraft(proj.status);
    setProgressDraft(proj.progress);
  };

  const saveReview = (e) => {
    e.preventDefault();
    if (!reviewing) return;
    saveSyncedProjectReview({
      id: reviewing.id,
      projectId: reviewing.projectId,
      title: reviewing.title,
      student: reviewing.student,
      batch: reviewing.batch,
      repoUrl: reviewing.repoUrl,
      submissionNote: reviewing.submissionNote,
      status: statusDraft,
      progress: Number(progressDraft),
      feedback: feedbackDraft.trim(),
    });
    setProjects(mergeProjectsWithSync());
    setReviewing(null);
  };

  const verifiedCount = projects.filter((p) => p.status === 'Verified').length;
  const reviewCount = projects.filter((p) => p.status === 'In Review').length;
  const avgProgress = Math.round(
    projects.reduce((s, p) => s + p.progress, 0) / Math.max(1, projects.length),
  );

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Total Projects</p>
          <p className="mt-1 text-2xl font-bold text-[#142B4A]">{projects.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Awaiting Review</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{reviewCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Verified Projects</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{verifiedCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Average Progress</p>
          <p className="mt-1 text-2xl font-bold text-[#3478C8]">{avgProgress}%</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative flex-1 min-w-60 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search project, student or ID..."
            className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] pl-9 pr-3 py-2 text-xs text-[#142B4A] outline-none focus:border-[#3478C8] focus:bg-white"
          />
        </div>
        <select
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-xs font-semibold text-[#142B4A]"
        >
          {batches.map((b) => (
            <option key={b} value={b}>
              {b === 'All' ? 'All Batches' : b}
            </option>
          ))}
        </select>
      </div>

      {/* Project Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        {filtered.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8EC5F5]/30 text-[#142B4A]">
                  <FolderKanban className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#142B4A]">{p.title}</h3>
                  <p className="text-xs text-slate-500">
                    {p.id} · {p.student} · {p.batch}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  STATUS_BADGE[p.status] || 'bg-slate-100 text-slate-600'
                }`}
              >
                {p.status}
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Progress</span>
                <span className="font-bold text-[#142B4A]">{p.progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#F3F6FB]">
                <div
                  className="h-2 rounded-full bg-[#3478C8]"
                  style={{ width: `${p.progress}%` }}
                />
              </div>
            </div>

            <p className="rounded-xl bg-[#F3F6FB] p-3 text-xs text-slate-700">
              <strong>Submission Note:</strong> {p.submissionNote}
            </p>

            {p.feedback && (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                <strong>Trainer Feedback:</strong> {p.feedback}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <a
                href={p.repoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#3478C8] hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Repository
              </a>
              <button
                type="button"
                onClick={() => openReview(p)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#142B4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3478C8]"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Review &amp; Give Feedback
              </button>
            </div>
          </div>
        ))}
      </div>

      {reviewing && (
        <FormModal title={`Review Project: ${reviewing.title}`} onClose={() => setReviewing(null)}>
          <form onSubmit={saveReview} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-[#142B4A]">Status</label>
                <select
                  value={statusDraft}
                  onChange={(e) => setStatusDraft(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A]"
                >
                  <option value="Verified">Verified</option>
                  <option value="In Review">In Review</option>
                  <option value="Needs Revision">Needs Revision</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#142B4A]">Progress (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={progressDraft}
                  onChange={(e) => setProgressDraft(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A]"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#142B4A]">
                Trainer Feedback
              </label>
              <textarea
                rows={3}
                value={feedbackDraft}
                onChange={(e) => setFeedbackDraft(e.target.value)}
                placeholder="Write constructive feedback for the student..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-[#142B4A]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewing(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[#3478C8] px-4 py-2 font-semibold text-white hover:bg-[#142B4A]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Save Review
              </button>
            </div>
          </form>
        </FormModal>
      )}
    </div>
  );
}
