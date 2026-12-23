// Industry / Company Module configuration, pipeline stages, and status palettes.

export const PIPELINE_STAGES = [
  "New Application",
  "Under Review",
  "Shortlisted",
  "Interview Scheduled",
  "Selected",
  "Rejected",
  "Offer Released",
  "Joined",
];

export const STAGE_COLORS = {
  New: "bg-[#8EC5F5]/25 text-[#142B4A] border-[#8EC5F5]",
  "New Application": "bg-[#8EC5F5]/25 text-[#142B4A] border-[#8EC5F5]",
  "Under Review": "bg-amber-50 text-amber-700 border-amber-200",
  Shortlisted: "bg-blue-50 text-[#3478C8] border-blue-200",
  "Interview Scheduled": "bg-indigo-50 text-indigo-700 border-indigo-200",
  Selected: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-rose-50 text-rose-700 border-rose-200",
  "Offer Released": "bg-sky-50 text-[#142B4A] border-[#8EC5F5]",
  Joined: "bg-emerald-100 text-emerald-800 border-emerald-300",

  Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Draft: "bg-slate-100 text-slate-700 border-slate-200",
  Closed: "bg-rose-50 text-rose-700 border-rose-200",

  Scheduled: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rescheduled: "bg-amber-50 text-amber-700 border-amber-200",
  Cancelled: "bg-rose-50 text-rose-700 border-rose-200",

  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  Released: "bg-blue-50 text-[#3478C8] border-blue-200",
  Accepted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Declined: "bg-rose-50 text-rose-700 border-rose-200",

  Onboarding: "bg-blue-50 text-[#3478C8] border-blue-200",
  "Pending Joining": "bg-amber-50 text-amber-700 border-amber-200",
  "In Progress": "bg-blue-50 text-[#3478C8] border-blue-200",
  Verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Approved by Academy": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Under Academy Review": "bg-amber-50 text-amber-700 border-amber-200",
  "Curriculum Planned": "bg-[#8EC5F5]/25 text-[#142B4A] border-[#8EC5F5]",
};

export function displayStatusLabel(stage) {
  if (stage === "New Application" || stage === "Under Review") return "New";
  return stage || "New";
}

export const INDUSTRY_PAGES_META = [
  { id: "industry-dashboard", label: "Dashboard", subtitle: "Recruitment overview, pipeline metrics & hiring activity" },
  { id: "industry-profile", label: "Company Profile", subtitle: "Manage organization details, hiring preferences & HR contacts" },
  { id: "industry-opportunities", label: "Internship & Job Openings", subtitle: "Create, publish, edit and close internship & job opportunities" },
  { id: "industry-students", label: "Student Database", subtitle: "Browse industry-approved student talent with verified consent" },
  { id: "industry-search", label: "Candidate Search & Filter", subtitle: "Filter talent by skills, branch, academic score, graduation year & status" },
  { id: "industry-compare", label: "Candidate Comparison", subtitle: "Compare technical skills, projects, certifications & scores side-by-side" },
  { id: "industry-shortlist", label: "Shortlisting & Pipeline", subtitle: "Advance applicants across recruitment stages with remarks & history" },
  { id: "industry-interviews", label: "Interview Management", subtitle: "Schedule interviews, assign panels, record feedback & ratings" },
  { id: "industry-offers", label: "Selection & Offers", subtitle: "Release offer letters, track compensation, joining dates & acceptance" },
  { id: "industry-placements", label: "Placement Tracking", subtitle: "Monitor placed candidates, onboarding progress & placement drives" },
  { id: "industry-skills", label: "Industry Skill Requirements", subtitle: "Share in-demand skills & training recommendations with the academy" },
  { id: "industry-notifications", label: "Notifications & Communication", subtitle: "Alerts, interview reminders, academy announcements & messages" },
  { id: "industry-invoices", label: "Corporate Invoices", subtitle: "Manage corporate training invoices & sponsorship settlements" },
];
