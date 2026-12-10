// DEMONSTRATION DATA ONLY.

export const notifications = [
  {
    id: 1,
    type: "assignment",
    icon: "bi-clipboard-check",
    title: "Assignment due soon",
    message: "REST API for Inventory is due on 8 Dec, 11:59 PM.",
    time: "2 hours ago",
    read: false,
  },
  {
    id: 2,
    type: "announcement",
    icon: "bi-megaphone",
    title: "New announcement",
    message: "Weekend revision session on Saturday, 10:00 AM.",
    time: "Yesterday",
    read: false,
  },
  {
    id: 3,
    type: "project",
    icon: "bi-diagram-3",
    title: "Milestone reviewed",
    message: "Your trainer approved Milestone 2 of the Inventory project.",
    time: "2 days ago",
    read: true,
  },
  {
    id: 4,
    type: "test",
    icon: "bi-pencil-square",
    title: "Test scheduled",
    message: "React Fundamentals Test is on 10 Dec at 10:00 AM.",
    time: "3 days ago",
    read: true,
  },
  {
    id: 5,
    type: "internship",
    icon: "bi-briefcase",
    title: "Diary entry verified",
    message: "Your mentor verified the entry for 2 Dec.",
    time: "3 days ago",
    read: true,
  },
];

export const announcements = [
  {
    id: 1,
    title: "Weekend Revision Session",
    category: "Academic",
    postedBy: "Kavita Rao",
    date: "2026-12-04",
    message:
      "A revision session for React and SQL will be held on Saturday at 10:00 AM in Lab 2. Attendance is optional but recommended.",
    pinned: true,
  },
  {
    id: 2,
    title: "Winter Break Schedule",
    category: "General",
    postedBy: "Academy Office",
    date: "2026-12-02",
    message:
      "The academy will be closed from 25 December to 1 January. Classes resume on 2 January.",
    pinned: true,
  },
  {
    id: 3,
    title: "Streamline Code Sprint Registration",
    category: "Event",
    postedBy: "Vikram Shah",
    date: "2026-11-30",
    message:
      "Registrations for the Code Sprint on 19 December are open in the Practical Challenge Arena.",
    pinned: false,
  },
  {
    id: 4,
    title: "Fee Reminder",
    category: "Administrative",
    postedBy: "Accounts Team",
    date: "2026-11-25",
    message:
      "Students with pending installments are requested to clear dues before 10 December.",
    pinned: false,
  },
  {
    id: 5,
    title: "Guest Lecture: Careers in Data and AI",
    category: "Event",
    postedBy: "Neha Iyer",
    date: "2026-11-20",
    message:
      "An industry speaker will share career paths in data and AI on 12 December at 3:00 PM.",
    pinned: false,
  },
];

export const studentQueries = [
  {
    id: "qr1",
    subject: "Extension for assignment",
    category: "Academic",
    message:
      "Can I get two extra days for the ER design assignment because of illness?",
    status: "Answered",
    submittedOn: "2026-12-01",
    response: "Extension granted until 3 December. Please submit soon.",
    respondedBy: "Arjun Mehta",
  },
  {
    id: "qr2",
    subject: "Certificate name correction",
    category: "Administrative",
    message: "My middle name is missing on the Python certificate.",
    status: "Open",
    submittedOn: "2026-12-03",
    response: "",
    respondedBy: "",
  },
  {
    id: "qr3",
    subject: "Access to practice lab on weekends",
    category: "Facilities",
    message: "Is Lab 1 available on Saturdays for project work?",
    status: "Answered",
    submittedOn: "2026-11-18",
    response: "Yes, Lab 1 is open on Saturdays from 10 AM to 2 PM.",
    respondedBy: "Kavita Rao",
  },
  {
    id: "qr4",
    subject: "Internship hours calculation",
    category: "Internship",
    message: "Are standup meetings counted in internship hours?",
    status: "Closed",
    submittedOn: "2026-11-10",
    response: "Yes, up to 1 hour per day is counted.",
    respondedBy: "Priya Nair",
  },
];

export const queryCategories = [
  "Academic",
  "Administrative",
  "Facilities",
  "Internship",
  "Technical",
  "Other",
];

export const certificates = [
  {
    id: "cert1",
    title: "Python Programming Fundamentals",
    issuedOn: "2026-08-05",
    certId: "STL-CERT-2026-0412",
    issuedBy: "Streamline Tech Training Academy",
    status: "Issued",
  },
  {
    id: "cert2",
    title: "Database Design & SQL",
    issuedOn: "2026-09-25",
    certId: "STL-CERT-2026-0587",
    issuedBy: "Streamline Tech Training Academy",
    status: "Issued",
  },
  {
    id: "cert3",
    title: "Aptitude Quiz League: Participation",
    issuedOn: "2026-11-24",
    certId: "STL-CERT-2026-0733",
    issuedBy: "Streamline Tech Training Academy",
    status: "Issued",
  },
  {
    id: "cert4",
    title: "Frontend Development with React",
    issuedOn: null,
    certId: "Pending",
    issuedBy: "Streamline Tech Training Academy",
    status: "Pending",
  },
];

export const downloadableReports = [
  {
    id: "r1",
    title: "Attendance Report",
    description: "Daily attendance records with summary.",
    format: "CSV",
    key: "attendance",
  },
  {
    id: "r2",
    title: "Marks and Feedback Report",
    description: "All marks, grades and trainer feedback.",
    format: "CSV",
    key: "marks",
  },
  {
    id: "r3",
    title: "Skill Passport Summary",
    description: "Verified skills and levels.",
    format: "PDF",
    key: "skills",
  },
  {
    id: "r4",
    title: "Project Contribution Report",
    description: "Commits, pull requests and tasks per member.",
    format: "PDF",
    key: "contribution",
  },
  {
    id: "r5",
    title: "Internship Diary Report",
    description: "Diary entries with verification status.",
    format: "PDF",
    key: "internship",
  },
];
