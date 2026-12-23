// Turns a status word into a colored pill. Add new words to the map as needed.

const VARIANTS = {
  present: "success",
  approved: "success",
  completed: "success",
  submitted: "success",
  graded: "success",
  verified: "success",
  active: "success",
  passed: "success",
  "result declared": "success",
  connected: "success",
  pending: "warning",
  "in progress": "warning",
  upcoming: "warning",
  "under review": "warning",
  "sent for verification": "warning",
  "awaiting result": "warning",
  "under development": "warning",
  open: "warning",
  absent: "danger",
  rejected: "danger",
  "needs revision": "danger",
  overdue: "danger",
  late: "danger",
  failed: "danger",
  leave: "primary",
  "on leave": "primary",
  answered: "primary",
  "exam portal": "primary",
  draft: "neutral",
  "not started": "neutral",
  "not attempted": "neutral",
  closed: "neutral",
};

export default function StatusBadge({ status, variant }) {
  const key = String(status).toLowerCase();
  const type = variant || VARIANTS[key] || "primary";
  return <span className={`status-badge ${type}`}>{status}</span>;
}
