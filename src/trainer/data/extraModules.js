import { TrendingUp, Building2, MessageSquare, BarChart3 } from 'lucide-react';

export const SUMMARY = [
  { label: 'Total records', compute: (items) => items.length },
  { label: 'Active', compute: (items) => items.filter((item) => item.status === 'Active').length },
  { label: 'Pending', compute: (items) => items.filter((item) => item.status === 'Pending').length },
];

export const TRAINER_EXTRA_MODULES = {
  'trainer-performance': {
    id: 'trainer-performance',
    label: 'Skills',
    title: 'Skills & Performance',
    subtitle: 'Track technical competency, soft-skill ratings and practical arena growth.',
    icon: TrendingUp,
    addLabel: 'Add Skill Record',
    idPrefix: 'PF-',
    startNumber: 4000,
    searchKey: 'student',
    columns: [
      { key: 'student', label: 'Student' },
      { key: 'skill', label: 'Skill Area' },
      { key: 'score', label: 'Score' },
    ],
    fields: [
      { key: 'student', label: 'Student Name', placeholder: 'e.g. Rohan Deshmukh', required: true },
      { key: 'skill', label: 'Skill Area', placeholder: 'e.g. React & JavaScript', required: true },
      { key: 'score', label: 'Score / Rating', placeholder: 'e.g. 88%', required: true },
    ],
    initialItems: [
      { id: 'PF-4001', student: 'Rohan Deshmukh', skill: 'React & JavaScript', score: '88%', status: 'Active', updated: 'Updated 1 hour ago' },
      { id: 'PF-4002', student: 'Ananya Sharma', skill: 'System Design', score: '91%', status: 'Active', updated: 'Updated 2 hours ago' },
      { id: 'PF-4003', student: 'Karan Patel', skill: 'SQL & Python', score: '76%', status: 'Pending', updated: 'Updated yesterday' },
      { id: 'PF-4004', student: 'Meera Iyer', skill: 'Communication & UI', score: '84%', status: 'Active', updated: 'Updated 2 days ago' },
    ],
  },
  'trainer-industry': {
    id: 'trainer-industry',
    label: 'Placements',
    title: 'Placement Readiness',
    subtitle: 'Track mock interviews, resume readiness and placement preparedness.',
    icon: Building2,
    addLabel: 'Add Placement Record',
    idPrefix: 'IR-',
    startNumber: 6000,
    searchKey: 'student',
    columns: [
      { key: 'student', label: 'Student' },
      { key: 'company', label: 'Target Company' },
      { key: 'stage', label: 'Readiness Stage' },
    ],
    fields: [
      { key: 'student', label: 'Student Name', placeholder: 'e.g. Aditya Singh', required: true },
      { key: 'company', label: 'Company', placeholder: 'e.g. TechNova Solutions', required: true },
      { key: 'stage', label: 'Stage', placeholder: 'e.g. Interview Ready', required: true },
    ],
    initialItems: [
      { id: 'IR-6001', student: 'Rohan Deshmukh', company: 'TechNova Solutions', stage: 'Technical Round', status: 'Active', updated: 'Updated today' },
      { id: 'IR-6002', student: 'Ananya Sharma', company: 'FinPulse Analytics', stage: 'Shortlisted', status: 'Active', updated: 'Updated 3 hours ago' },
      { id: 'IR-6003', student: 'Karan Patel', company: 'CloudScale Systems', stage: 'Resume Review', status: 'Pending', updated: 'Updated yesterday' },
    ],
  },
  'trainer-communication': {
    id: 'trainer-communication',
    label: 'Messages',
    title: 'Messages & Notices',
    subtitle: 'Send batch announcements, review feedback and coordinate with students.',
    icon: MessageSquare,
    addLabel: 'New Message',
    idPrefix: 'CM-',
    startNumber: 7000,
    searchKey: 'subject',
    columns: [
      { key: 'subject', label: 'Subject' },
      { key: 'audience', label: 'Audience' },
      { key: 'channel', label: 'Channel' },
    ],
    fields: [
      { key: 'subject', label: 'Subject', placeholder: 'e.g. Weekend Lab Session', required: true },
      { key: 'audience', label: 'Audience', placeholder: 'e.g. Batch FS-24', required: true },
      { key: 'channel', label: 'Channel', placeholder: 'e.g. Portal / Email', required: true },
    ],
    initialItems: [
      { id: 'CM-7001', subject: 'Weekend Code Review Clinic', audience: 'Full Stack Batch FS-24', channel: 'Portal', status: 'Active', updated: 'Updated today' },
      { id: 'CM-7002', subject: 'Internship Diary Submission Deadline', audience: 'Final Year Interns', channel: 'Email & Portal', status: 'Active', updated: 'Updated yesterday' },
      { id: 'CM-7003', subject: 'Mock Interview Slots', audience: 'Data Analytics Batch DA-12', channel: 'Portal', status: 'Pending', updated: 'Updated 2 days ago' },
    ],
  },
  'trainer-reports': {
    id: 'trainer-reports',
    label: 'Reports',
    title: 'Reports & Trainer Performance',
    subtitle: 'Monitor batch pass rates, assessment outcomes and training progress.',
    icon: BarChart3,
    addLabel: 'Generate Report',
    idPrefix: 'RP-',
    startNumber: 8000,
    searchKey: 'title',
    columns: [
      { key: 'title', label: 'Report Title' },
      { key: 'type', label: 'Category' },
      { key: 'period', label: 'Period' },
    ],
    fields: [
      { key: 'title', label: 'Report Title', placeholder: 'e.g. Monthly Batch Summary', required: true },
      { key: 'type', label: 'Category', placeholder: 'e.g. Attendance & Scores', required: true },
      { key: 'period', label: 'Period', placeholder: 'e.g. Dec 2026', required: true },
    ],
    initialItems: [
      { id: 'RP-8001', title: 'Monthly Batch Attendance & Assessment Summary', type: 'Academic', period: 'Dec 2026', status: 'Active', updated: 'Generated today' },
      { id: 'RP-8002', title: 'Capstone Project Completion Report', type: 'Projects', period: 'Nov–Dec 2026', status: 'Active', updated: 'Generated 3 days ago' },
      { id: 'RP-8003', title: 'Internship Diary Verification Summary', type: 'Internship', period: 'Dec 2026', status: 'Pending', updated: 'Scheduled' },
    ],
  },
};

export const TRAINER_EXTRA_NAV = Object.values(TRAINER_EXTRA_MODULES).map(
  ({ id, label, icon }) => ({ id, label, icon }),
);
