// DEMONSTRATION DATA ONLY.

export const internship = {
  organization: "Streamline Tech Labs",
  role: "Junior Software Intern",
  mentor: "Priya Nair",
  mentorEmail: "priya.n@streamline.example",
  startDate: "2026-11-02",
  endDate: "2027-01-29",
  hoursRequired: 240,
  hoursCompleted: 96,
  status: "In Progress",
};

export const diaryEntries = [
  {
    id: "d1",
    date: "2026-12-03",
    title: "Fixed stock count bug",
    activity:
      "Investigated an incorrect stock total in the inventory module and fixed the calculation.",
    hours: 6,
    learning: "Debugging with logs and writing a regression test.",
    status: "Pending",
    mentorComment: "",
  },
  {
    id: "d2",
    date: "2026-12-02",
    title: "Code review session",
    activity:
      "Reviewed two pull requests from teammates and left improvement comments.",
    hours: 5,
    learning: "How to give constructive review feedback.",
    status: "Verified",
    mentorComment: "Good comments. Be more specific about edge cases.",
  },
  {
    id: "d3",
    date: "2026-12-01",
    title: "API integration",
    activity: "Connected the product list screen to the product endpoints.",
    hours: 6,
    learning: "Handling loading and error states.",
    status: "Verified",
    mentorComment: "Nice work.",
  },
  {
    id: "d4",
    date: "2026-11-27",
    title: "Daily standup and planning",
    activity: "Attended the standup and planned the sprint tasks.",
    hours: 4,
    learning: "Breaking features into small tasks.",
    status: "Verified",
    mentorComment: "",
  },
  {
    id: "d5",
    date: "2026-11-24",
    title: "Data cleaning script",
    activity:
      "Wrote a script to remove duplicate product records from sample data.",
    hours: 6,
    learning: "Using Pandas to find duplicates.",
    status: "Rejected",
    mentorComment: "Please add the script output as evidence and resubmit.",
  },
  {
    id: "d6",
    date: "2026-11-20",
    title: "Environment setup",
    activity:
      "Set up the development environment and cloned team repositories.",
    hours: 5,
    learning: "Working with virtual environments and Git branches.",
    status: "Verified",
    mentorComment: "",
  },
];

export const evidenceFiles = [
  {
    id: "e1",
    title: "API integration screenshot",
    type: "Screenshot",
    linkedEntry: "2026-12-01",
    uploadedOn: "2026-12-01",
    status: "Verified",
  },
  {
    id: "e2",
    title: "Code review summary",
    type: "Document",
    linkedEntry: "2026-12-02",
    uploadedOn: "2026-12-02",
    status: "Verified",
  },
  {
    id: "e3",
    title: "Standup notes",
    type: "Document",
    linkedEntry: "2026-11-27",
    uploadedOn: "2026-11-27",
    status: "Verified",
  },
  {
    id: "e4",
    title: "Bug fix pull request link",
    type: "Link",
    linkedEntry: "2026-12-03",
    uploadedOn: "2026-12-03",
    status: "Pending",
  },
];

export const completionChecklist = [
  { id: 1, label: "Minimum 240 hours completed", done: false },
  { id: 2, label: "All diary entries verified by mentor", done: false },
  { id: 3, label: "Evidence uploaded for each week", done: true },
  { id: 4, label: "Final internship report submitted", done: false },
  { id: 5, label: "Mentor final evaluation received", done: false },
];

export const entryTypes = [
  "Development",
  "Learning",
  "Meeting",
  "Testing",
  "Documentation",
  "Other",
];
