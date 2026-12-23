// Shared cross-module ERP synchronization store (backed by localStorage + live events).
// Connects Admin, Accountant, Branch Owner, Trainer, Student, and Industry modules cleanly.

export const ERP_SYNC_KEY = 'streamline_erp_sync_v1';
export const ERP_SYNC_EVENT = 'erp-sync-updated';
const LOW_ATTENDANCE_THRESHOLD = 75;

const INITIAL_NOTIFICATIONS = [
  {
    id: 'ntf-sa-1',
    roles: ['Super Admin'],
    branch: 'All Branches',
    type: 'approval',
    title: 'Pending CA Change Request',
    message: 'Accountant submitted a request to review CA details for Pune & Nashik.',
    time: '15 mins ago',
    read: false,
  },
  {
    id: 'ntf-sa-2',
    roles: ['Super Admin'],
    branch: 'Pune',
    type: 'audit',
    title: 'Audit Report Submitted',
    message: 'December Internal Financial Audit Report is awaiting Admin approval.',
    time: '1 hour ago',
    read: false,
  },
  {
    id: 'ntf-sa-3',
    roles: ['Super Admin'],
    branch: 'Nashik',
    type: 'query',
    title: 'Open Student Query',
    message: 'Rohan Deshmukh raised a query: Certificate name correction.',
    time: '2 hours ago',
    read: false,
  },
  {
    id: 'ntf-acc-1',
    roles: ['Accountant'],
    branch: 'Pune',
    type: 'ca',
    title: 'CA Filing Reminder',
    message: 'Monthly GST & Fee Reconciliation checklist is ready for CA review.',
    time: '30 mins ago',
    read: false,
  },
  {
    id: 'ntf-acc-2',
    roles: ['Accountant'],
    branch: 'Nashik',
    type: 'approval',
    title: 'Pending Expense Approval',
    message: '2 branch expense vouchers await verification in Approvals Queue.',
    time: '3 hours ago',
    read: true,
  },
  {
    id: 'ntf-bo-1',
    roles: ['Branch Owner'],
    branch: 'Pune',
    type: 'transfer',
    title: 'Transfer Request Sent to Admin',
    message: 'TRF-PUN-0001 for Priya Deshmukh is awaiting Admin decision.',
    time: '45 mins ago',
    read: false,
  },
  {
    id: 'ntf-bo-2',
    roles: ['Branch Owner'],
    branch: 'Pune',
    type: 'academic',
    title: 'Batch Milestone Update',
    message: 'Full Stack Batch FS-2026-A reached 78% syllabus completion.',
    time: 'Yesterday',
    read: false,
  },
  {
    id: 'ntf-tr-1',
    roles: ['Trainer / Mentor'],
    branch: 'Pune',
    type: 'internship',
    title: 'Internship Diary Awaiting Review',
    message: 'Rohan Deshmukh submitted a new daily diary entry: Fixed stock count bug.',
    time: '20 mins ago',
    read: false,
  },
  {
    id: 'ntf-tr-2',
    roles: ['Trainer / Mentor'],
    branch: 'Pune',
    type: 'project',
    title: 'Project Submission Pending',
    message: 'Inventory Management System milestone submission needs trainer feedback.',
    time: '2 hours ago',
    read: false,
  },
  {
    id: 'ntf-st-1',
    roles: ['Student'],
    branch: 'Pune',
    type: 'assignment',
    title: 'Assignment due soon',
    message: 'REST API for Inventory is due on 8 Dec, 11:59 PM.',
    time: '2 hours ago',
    read: false,
  },
  {
    id: 'ntf-st-2',
    roles: ['Student'],
    branch: 'Pune',
    type: 'announcement',
    title: 'New announcement',
    message: 'Weekend revision session on Saturday, 10:00 AM.',
    time: 'Yesterday',
    read: false,
  },
  {
    id: 'ntf-st-3',
    roles: ['Student'],
    branch: 'Pune',
    type: 'internship',
    title: 'Diary entry verified',
    message: 'Your mentor verified the entry for 2 Dec.',
    time: '3 days ago',
    read: true,
  },
  {
    id: 'ntf-ind-1',
    roles: ['Industry / Company'],
    branch: 'Pune',
    type: 'application',
    title: 'New Candidate Application',
    message: '2 shortlisted candidates are ready for Technical Interview scheduling.',
    time: '1 hour ago',
    read: false,
  },
];

const INITIAL_ANNOUNCEMENTS = [
  {
    id: 1,
    title: 'Weekend Revision Session',
    category: 'Academic',
    audience: 'Students',
    branch: 'Pune',
    postedBy: 'Kavita Rao',
    date: '2026-12-04',
    message:
      'A revision session for React and SQL will be held on Saturday at 10:00 AM in Lab 2. Attendance is optional but recommended.',
    pinned: true,
  },
  {
    id: 2,
    title: 'Winter Break Schedule',
    category: 'General',
    audience: 'All',
    branch: 'All Branches',
    postedBy: 'Academy Office',
    date: '2026-12-02',
    message:
      'The academy will be closed from 25 December to 1 January. Classes resume on 2 January.',
    pinned: true,
  },
  {
    id: 3,
    title: 'Streamline Code Sprint Registration',
    category: 'Event',
    audience: 'Students',
    branch: 'All Branches',
    postedBy: 'Vikram Shah',
    date: '2026-11-30',
    message:
      'Registrations for the Code Sprint on 19 December are open in the Practical Challenge Arena.',
    pinned: false,
  },
  {
    id: 4,
    title: 'Fee Reminder',
    category: 'Administrative',
    audience: 'Students',
    branch: 'Pune',
    postedBy: 'Accounts Team',
    date: '2026-11-25',
    message:
      'Students with pending installments are requested to clear dues before 10 December.',
    pinned: false,
  },
  {
    id: 5,
    title: 'Guest Lecture: Careers in Data and AI',
    category: 'Event',
    audience: 'Students',
    branch: 'Nashik',
    postedBy: 'Neha Iyer',
    date: '2026-11-20',
    message:
      'An industry speaker will share career paths in data and AI on 12 December at 3:00 PM.',
    pinned: false,
  },
];

const INITIAL_QUERIES = [
  {
    id: 'qr1',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    branch: 'Pune',
    subject: 'Extension for assignment',
    category: 'Academic',
    message: 'Can I get two extra days for the ER design assignment because of illness?',
    status: 'Answered',
    submittedOn: '2026-12-01',
    response: 'Extension granted until 3 December. Please submit soon.',
    respondedBy: 'Arjun Mehta',
  },
  {
    id: 'qr2',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    branch: 'Pune',
    subject: 'Certificate name correction',
    category: 'Administrative',
    message: 'My middle name is missing on the Python certificate.',
    status: 'Open',
    submittedOn: '2026-12-03',
    response: '',
    respondedBy: '',
  },
  {
    id: 'qr3',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    branch: 'Pune',
    subject: 'Access to practice lab on weekends',
    category: 'Facilities',
    message: 'Is Lab 1 available on Saturdays for project work?',
    status: 'Answered',
    submittedOn: '2026-11-18',
    response: 'Yes, Lab 1 is open on Saturdays from 10 AM to 2 PM.',
    respondedBy: 'Kavita Rao',
  },
  {
    id: 'qr4',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    branch: 'Nashik',
    subject: 'Internship hours calculation',
    category: 'Internship',
    message: 'Are standup meetings counted in internship hours?',
    status: 'Closed',
    submittedOn: '2026-11-10',
    response: 'Yes, up to 1 hour per day is counted.',
    respondedBy: 'Priya Nair',
  },
];

const INITIAL_CA_REQUESTS = [
  {
    id: 'CAR-101',
    requestType: 'Change Existing CA',
    ca_code: 'CA-004',
    name: 'CA Sneha Kulkarni',
    firm_name: 'Kulkarni & Associates LLP',
    reg_number: 'ICAI-114982W',
    email: 'sneha.kulkarni@kulkarnica.in',
    phone: '+91 98230 44120',
    branch: 'Pune',
    reason: 'Annual rotation of statutory audit partner for Pune branch.',
    requestedBy: 'Accountant (Pune)',
    requestedOn: '2026-12-17',
    status: 'Pending',
    reviewRemark: '',
    reviewedBy: '',
    reviewedOn: '',
  },
];

const INITIAL_AUDIT_REPORTS = [
  {
    id: 'AUD-2026-12',
    title: 'December Fee Reconciliation & GST Audit Report',
    period: 'Dec 2026',
    branch: 'Pune',
    totalAmount: 1485000,
    discrepancies: 1,
    findings: 'All 42 student fee receipts matched bank ledger; 1 vendor GST invoice flagged for HSN update.',
    submittedBy: 'Accountant (Pune)',
    submittedOn: '2026-12-18',
    status: 'Pending',
    reviewedBy: '',
    reviewedOn: '',
    reviewRemark: '',
    history: [
      { status: 'Submitted', by: 'Accountant (Pune)', at: '2026-12-18 10:30', remark: 'Generated from Ledger & Expense Verification' },
    ],
  },
  {
    id: 'AUD-2026-11',
    title: 'November Payroll & Branch Expense Audit',
    period: 'Nov 2026',
    branch: 'Nashik',
    totalAmount: 962000,
    discrepancies: 0,
    findings: 'Zero variances found across Nashik payroll disbursement and branch utility vouchers.',
    submittedBy: 'Accountant (Nashik)',
    submittedOn: '2026-12-02',
    status: 'Approved',
    reviewedBy: 'Super Admin',
    reviewedOn: '2026-12-04',
    reviewRemark: 'Verified and approved for statutory CA filing.',
    history: [
      { status: 'Submitted', by: 'Accountant (Nashik)', at: '2026-12-02 15:10', remark: 'Monthly audit package attached' },
      { status: 'Approved', by: 'Super Admin', at: '2026-12-04 11:05', remark: 'Verified and approved for statutory CA filing.' },
    ],
  },
];

const INITIAL_TRANSFER_REQUESTS = [
  {
    reference: 'TRF-PUN-0001',
    studentCode: 'ST-PUN-2026-0003',
    studentName: 'Priya Deshmukh',
    fromBranch: 'Pune',
    toBranch: 'Nashik',
    course: 'Data Science & AI',
    requestedOn: '2026-12-23',
    reason: 'Family relocation to Nashik; requesting batch transfer from Jan cycle.',
    requestedBy: 'Branch Owner (Pune)',
    status: 'Pending',
    reviewedBy: '',
    reviewedOn: '',
    reviewRemark: '',
    forwardedToSuperAdmin: false,
    forwardedOn: '',
    autoForwarded: false,
  },
  {
    reference: 'TRF-NSK-0002',
    studentCode: 'ST-NSK-2026-0011',
    studentName: 'Omkar Joshi',
    fromBranch: 'Nashik',
    toBranch: 'Pune',
    course: 'Full Stack Web Development',
    requestedOn: '2026-12-10',
    reason: 'Internship placement in Pune Hinjawadi IT Park.',
    requestedBy: 'Branch Owner (Nashik)',
    status: 'Approved',
    reviewedBy: 'Super Admin',
    reviewedOn: '2026-12-12',
    reviewRemark: 'Approved. Seat confirmed in Pune FSP-2026-B.',
    forwardedToSuperAdmin: true,
    forwardedOn: '2026-12-10',
  },
];

const INITIAL_INDUSTRIES = [
  {
    id: 'IND-101',
    name: 'TechNova Solutions Pvt. Ltd.',
    sector: 'Enterprise SaaS & Cloud',
    city: 'Pune',
    website: 'https://technova.example.com',
    contactPerson: 'Roshani Bhor',
    contactDesignation: 'Talent Acquisition Lead',
    contactEmail: 'careers@technova.example.com',
    contactPhone: '+91 98200 11223',
    partnerSince: '2024',
    status: 'Active',
    activeOpenings: 4,
    internshipsOffered: 12,
    avgPackage: '6.8 LPA',
    branchPlacements: { Pune: 18, Nashik: 9, Bangalore: 6 },
    about: 'Product engineering partner hiring Full Stack React, Node.js, and Java Spring Boot graduates.',
  },
  {
    id: 'IND-102',
    name: 'FinPulse Analytics',
    sector: 'FinTech & Data Science',
    city: 'Pune',
    website: 'https://finpulse.example.com',
    contactPerson: 'Vikram Gokhale',
    contactDesignation: 'HR Manager',
    contactEmail: 'talent@finpulse.example.com',
    contactPhone: '+91 98111 45210',
    partnerSince: '2025',
    status: 'Active',
    activeOpenings: 3,
    internshipsOffered: 8,
    avgPackage: '7.4 LPA',
    branchPlacements: { Pune: 12, Nashik: 7, Bangalore: 4 },
    about: 'Data engineering and credit-risk AI firm hiring Python, SQL, and ML specialists.',
  },
  {
    id: 'IND-103',
    name: 'CloudScale Systems',
    sector: 'Cloud & DevOps Infrastructure',
    city: 'Nashik',
    website: 'https://cloudscale.example.com',
    contactPerson: 'Anjali Deshpande',
    contactDesignation: 'Engineering Director',
    contactEmail: 'hiring@cloudscale.example.com',
    contactPhone: '+91 97650 88214',
    partnerSince: '2025',
    status: 'Active',
    activeOpenings: 2,
    internshipsOffered: 6,
    avgPackage: '6.2 LPA',
    branchPlacements: { Pune: 7, Nashik: 11, Bangalore: 3 },
    about: 'Cloud migration and Kubernetes automation consultancy running campus placement drives across Maharashtra.',
  },
  {
    id: 'IND-104',
    name: 'PixelCraft Digital',
    sector: 'UI/UX & Frontend Engineering',
    city: 'Bangalore',
    website: 'https://pixelcraft.example.com',
    contactPerson: 'Siddharth Nair',
    contactDesignation: 'Design Ops Head',
    contactEmail: 'jobs@pixelcraft.example.com',
    contactPhone: '+91 99001 77422',
    partnerSince: '2024',
    status: 'Active',
    activeOpenings: 2,
    internshipsOffered: 6,
    avgPackage: '5.8 LPA',
    branchPlacements: { Pune: 9, Nashik: 4, Bangalore: 10 },
    about: 'Design systems and React frontend studio recruiting capstone-verified academy students.',
  },
];

const INITIAL_DIARY_ENTRIES = [
  {
    id: 'd1',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    batch: 'FSP-2026-A',
    organization: 'Streamline Tech Labs',
    date: '2026-12-03',
    title: 'Fixed stock count bug',
    activity: 'Investigated an incorrect stock total in the inventory module and fixed the calculation.',
    hours: 6,
    learning: 'Debugging with logs and writing a regression test.',
    status: 'Pending',
    mentorComment: '',
  },
  {
    id: 'd2',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    batch: 'FSP-2026-A',
    organization: 'Streamline Tech Labs',
    date: '2026-12-02',
    title: 'Code review session',
    activity: 'Reviewed two pull requests from teammates and left improvement comments.',
    hours: 5,
    learning: 'How to give constructive review feedback.',
    status: 'Verified',
    mentorComment: 'Good comments. Be more specific about edge cases.',
  },
  {
    id: 'd3',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    batch: 'FSP-2026-A',
    organization: 'Streamline Tech Labs',
    date: '2026-12-01',
    title: 'API integration',
    activity: 'Connected the product list screen to the product endpoints.',
    hours: 6,
    learning: 'Handling loading and error states.',
    status: 'Verified',
    mentorComment: 'Nice work.',
  },
  {
    id: 'd4',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    batch: 'FSP-2026-A',
    organization: 'Streamline Tech Labs',
    date: '2026-11-27',
    title: 'Daily standup and planning',
    activity: 'Attended the standup and planned the sprint tasks.',
    hours: 4,
    learning: 'Breaking features into small tasks.',
    status: 'Verified',
    mentorComment: '',
  },
  {
    id: 'd5',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    batch: 'FSP-2026-A',
    organization: 'Streamline Tech Labs',
    date: '2026-11-24',
    title: 'Data cleaning script',
    activity: 'Wrote a script to remove duplicate product records from sample data.',
    hours: 6,
    learning: 'Using Pandas to find duplicates.',
    status: 'Rejected',
    mentorComment: 'Please add the script output as evidence and resubmit.',
  },
  {
    id: 'd6',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    batch: 'FSP-2026-A',
    organization: 'Streamline Tech Labs',
    date: '2026-11-20',
    title: 'Environment setup',
    activity: 'Set up the development environment and cloned team repositories.',
    hours: 5,
    learning: 'Working with virtual environments and Git branches.',
    status: 'Verified',
    mentorComment: '',
  },
];

const INITIAL_DIARY_SHARES = [
  {
    id: 'SHR-101',
    studentName: 'Rohan Deshmukh',
    studentId: 'STL-2026-0142',
    collegeName: 'Pune Institute of Computer Technology',
    staffName: 'Prof. Madhuri Joshi',
    staffEmail: 'madhuri.joshi@pict.edu.example',
    entryIds: ['d2', 'd3'],
    entryTitles: ['Code review session (2026-12-02)', 'API integration (2026-12-01)'],
    notes: 'Weekly verified internship logbooks shared for semester credits.',
    sharedBy: 'Trainer / Mentor',
    sharedOn: '2026-12-04',
    status: 'Sent',
  },
];

const INITIAL_TRAINER_ASSIGNMENTS = [
  {
    id: 'AS-2001',
    title: 'Python Student Record CLI',
    course: 'Python Programming Fundamentals',
    batch: 'Full Stack Batch FS-24',
    description: 'Build a command-line app to add, search and delete student records using files.',
    dueDate: '2026-10-12',
    maxMarks: 50,
    status: 'Active',
    attachmentName: 'Python_Student_Record_CLI_Brief.txt',
    attachmentSize: '18 KB',
    attachmentDataUrl: '',
    uploadedBy: 'Meera Kulkarni',
    uploadedOn: '2026-10-01',
    updated: 'Updated Oct 2026',
  },
  {
    id: 'AS-2002',
    title: 'SQL Joins Practice Set',
    course: 'Database Design & SQL',
    batch: 'Full Stack Batch FS-24',
    description: 'Solve 15 query problems using inner, left and self joins.',
    dueDate: '2026-11-05',
    maxMarks: 50,
    status: 'Active',
    attachmentName: 'SQL_Joins_Practice_Set.txt',
    attachmentSize: '24 KB',
    attachmentDataUrl: '',
    uploadedBy: 'Arjun Mehta',
    uploadedOn: '2026-10-25',
    updated: 'Updated Nov 2026',
  },
  {
    id: 'AS-2003',
    title: 'Responsive Landing Page',
    course: 'Frontend Development with React',
    batch: 'Full Stack Batch FS-24',
    description: 'Create a responsive landing page using HTML, CSS and Flexbox.',
    dueDate: '2026-11-20',
    maxMarks: 50,
    status: 'Active',
    attachmentName: 'Responsive_Landing_Page_Spec.txt',
    attachmentSize: '32 KB',
    attachmentDataUrl: '',
    uploadedBy: 'Neha Iyer',
    uploadedOn: '2026-11-10',
    updated: 'Updated Nov 2026',
  },
  {
    id: 'AS-2004',
    title: 'React Todo App with Hooks',
    course: 'Frontend Development with React',
    batch: 'Full Stack Batch FS-24',
    description: 'Build a todo app using useState and useEffect with local filtering.',
    dueDate: '2026-12-02',
    maxMarks: 50,
    status: 'Active',
    attachmentName: 'React_Todo_Hooks_Assignment.txt',
    attachmentSize: '28 KB',
    attachmentDataUrl: '',
    uploadedBy: 'Neha Iyer',
    uploadedOn: '2026-11-25',
    updated: 'Updated Dec 2026',
  },
  {
    id: 'AS-2005',
    title: 'Library Database ER Design',
    course: 'Database Design & SQL',
    batch: 'Data Analytics Batch DA-12',
    description: 'Design an ER diagram and normalized schema for a library system.',
    dueDate: '2026-12-22',
    maxMarks: 30,
    status: 'Active',
    attachmentName: 'Library_ER_Design_Worksheet.txt',
    attachmentSize: '20 KB',
    attachmentDataUrl: '',
    uploadedBy: 'Arjun Mehta',
    uploadedOn: '2026-12-01',
    updated: 'Updated 3 hours ago',
  },
  {
    id: 'AS-2006',
    title: 'REST API for Inventory',
    course: 'Backend Development with Python',
    batch: 'Full Stack Batch FS-24',
    description: 'Create CRUD endpoints for an inventory service with validation.',
    dueDate: '2026-12-28',
    maxMarks: 50,
    status: 'Active',
    attachmentName: 'Inventory_REST_API_Task.txt',
    attachmentSize: '26 KB',
    attachmentDataUrl: '',
    uploadedBy: 'Meera Kulkarni',
    uploadedOn: '2026-12-05',
    updated: 'Updated 2 hours ago',
  },
];

const INITIAL_ASSIGNMENT_SUBMISSIONS = [
  {
    id: 'SUB-101',
    assignmentId: 'AS-2001',
    assignmentTitle: 'Python Student Record CLI',
    course: 'Python Programming Fundamentals',
    batch: 'Full Stack Batch FS-24',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    fileName: 'python-student-cli.zip',
    fileSize: '420 KB',
    fileDataUrl: '',
    link: 'https://github.com/rohan-deshmukh-sb/student-cli',
    comments: 'Implemented add, search, update and delete operations with CSV persistence.',
    submittedOn: '2026-10-11',
    late: false,
    status: 'Verified',
    marks: 46,
    maxMarks: 50,
    feedback: 'Clean structure. Add input validation next time.',
    verifiedBy: 'Meera Kulkarni',
    verifiedOn: '2026-10-15',
  },
  {
    id: 'SUB-102',
    assignmentId: 'AS-2002',
    assignmentTitle: 'SQL Joins Practice Set',
    course: 'Database Design & SQL',
    batch: 'Full Stack Batch FS-24',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    fileName: 'sql-joins-solutions.sql',
    fileSize: '14 KB',
    fileDataUrl: '',
    link: '',
    comments: 'Completed all 15 join queries with sample test output.',
    submittedOn: '2026-11-04',
    late: false,
    status: 'Verified',
    marks: 41,
    maxMarks: 50,
    feedback: 'Good joins. Review GROUP BY with HAVING.',
    verifiedBy: 'Arjun Mehta',
    verifiedOn: '2026-11-08',
  },
  {
    id: 'SUB-103',
    assignmentId: 'AS-2003',
    assignmentTitle: 'Responsive Landing Page',
    course: 'Frontend Development with React',
    batch: 'Full Stack Batch FS-24',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    fileName: 'responsive-landing-page.zip',
    fileSize: '1.1 MB',
    fileDataUrl: '',
    link: 'https://github.com/rohan-deshmukh-sb/landing-page',
    comments: 'Tested breakpoints across mobile, tablet and desktop.',
    submittedOn: '2026-11-19',
    late: false,
    status: 'Verified',
    marks: 44,
    maxMarks: 50,
    feedback: 'Great layout. Improve accessibility labels.',
    verifiedBy: 'Neha Iyer',
    verifiedOn: '2026-11-23',
  },
  {
    id: 'SUB-104',
    assignmentId: 'AS-2004',
    assignmentTitle: 'React Todo App with Hooks',
    course: 'Frontend Development with React',
    batch: 'Full Stack Batch FS-24',
    studentId: 'STL-2026-0142',
    studentName: 'Rohan Deshmukh',
    fileName: 'react-todo-hooks.zip',
    fileSize: '680 KB',
    fileDataUrl: '',
    link: 'https://github.com/rohan-deshmukh-sb/react-todo-hooks',
    comments: 'Added filter tabs and localStorage persistence.',
    submittedOn: '2026-12-02',
    late: false,
    status: 'Sent for Verification',
    marks: null,
    maxMarks: 50,
    feedback: '',
    verifiedBy: '',
    verifiedOn: '',
  },
  {
    id: 'SUB-105',
    assignmentId: 'AS-2005',
    assignmentTitle: 'Library Database ER Design',
    course: 'Database Design & SQL',
    batch: 'Data Analytics Batch DA-12',
    studentId: 'STL-2026-0118',
    studentName: 'Karan Patel',
    fileName: 'library-er-schema.pdf',
    fileSize: '510 KB',
    fileDataUrl: '',
    link: '',
    comments: 'Normalized to 3NF with foreign key constraints.',
    submittedOn: '2026-12-10',
    late: false,
    status: 'Sent for Verification',
    marks: null,
    maxMarks: 30,
    feedback: '',
    verifiedBy: '',
    verifiedOn: '',
  },
];

function createDefaultState() {
  return {
    notifications: INITIAL_NOTIFICATIONS,
    announcements: INITIAL_ANNOUNCEMENTS,
    studentQueries: INITIAL_QUERIES,
    caRequests: INITIAL_CA_REQUESTS,
    auditReports: INITIAL_AUDIT_REPORTS,
    transferRequests: INITIAL_TRANSFER_REQUESTS,
    courseRequests: [],
    industries: INITIAL_INDUSTRIES,
    diaryEntries: INITIAL_DIARY_ENTRIES,
    verifiedDiaryShares: INITIAL_DIARY_SHARES,
    trainerAssignments: INITIAL_TRAINER_ASSIGNMENTS,
    assignmentSubmissions: INITIAL_ASSIGNMENT_SUBMISSIONS,
  };
}

export function loadErpSyncState() {
  const defaults = createDefaultState();
  try {
    const raw = localStorage.getItem(ERP_SYNC_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    const transferRequests = (Array.isArray(parsed.transferRequests) ? parsed.transferRequests : defaults.transferRequests).map((request) =>
      request.reference === 'TRF-PUN-0001' && request.requestedOn !== '2026-12-23'
        ? {
            ...request,
            requestedOn: '2026-12-23',
            forwardedToSuperAdmin: false,
            forwardedOn: '',
            autoForwarded: false,
          }
        : request,
    );
    return {
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : defaults.notifications,
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : defaults.announcements,
      studentQueries: Array.isArray(parsed.studentQueries) ? parsed.studentQueries : defaults.studentQueries,
      caRequests: Array.isArray(parsed.caRequests) ? parsed.caRequests : defaults.caRequests,
      auditReports: Array.isArray(parsed.auditReports) ? parsed.auditReports : defaults.auditReports,
      transferRequests,
      courseRequests: Array.isArray(parsed.courseRequests) ? parsed.courseRequests : defaults.courseRequests,
      industries: Array.isArray(parsed.industries) ? parsed.industries : defaults.industries,
      diaryEntries: Array.isArray(parsed.diaryEntries) ? parsed.diaryEntries : defaults.diaryEntries,
      verifiedDiaryShares: Array.isArray(parsed.verifiedDiaryShares)
        ? parsed.verifiedDiaryShares
        : defaults.verifiedDiaryShares,
      trainerAssignments: Array.isArray(parsed.trainerAssignments)
        ? parsed.trainerAssignments
        : defaults.trainerAssignments,
      assignmentSubmissions: Array.isArray(parsed.assignmentSubmissions)
        ? parsed.assignmentSubmissions
        : defaults.assignmentSubmissions,
    };
  } catch {
    return defaults;
  }
}

export function saveErpSyncState(nextState) {
  try {
    localStorage.setItem(ERP_SYNC_KEY, JSON.stringify(nextState));
    window.dispatchEvent(new CustomEvent(ERP_SYNC_EVENT));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export function updateErpSyncState(updater) {
  const current = loadErpSyncState();
  const next = updater(current);
  saveErpSyncState(next);
  return next;
}

export function emitErpSync() {
  try {
    window.dispatchEvent(new CustomEvent(ERP_SYNC_EVENT));
  } catch {
    // Ignore in non-browser contexts
  }
}

/* ---------------- Notifications ---------------- */
export function getNotificationsForRole(role, identity = null) {
  const state = loadErpSyncState();
  return state.notifications.filter((n) => {
    if (n.roles && !n.roles.includes(role)) return false;
    const hasRecipients = n.recipientNames?.length || n.recipientCodes?.length;
    if (!hasRecipients) return true;
    if (!identity) return false;
    const names = identity.names || (identity.name ? [identity.name] : []);
    const codes = identity.codes || (identity.code ? [identity.code] : []);
    return n.recipientNames?.some((name) => names.includes(name))
      || n.recipientCodes?.some((code) => codes.includes(code));
  });
}

export function pushErpNotification({ roles, branch = 'All Branches', type = 'info', title, message, recipientNames = [], recipientCodes = [], studentCode = '' }) {
  const item = {
    id: `ntf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    roles: Array.isArray(roles) && roles.length ? roles : ['Super Admin'],
    branch,
    type,
    title,
    message,
    time: 'Just now',
    read: false,
    recipientNames,
    recipientCodes,
    studentCode,
  };
  updateErpSyncState((s) => ({
    ...s,
    notifications: [item, ...s.notifications],
  }));
  return item;
}

export function syncLowAttendanceWarnings(lowAttendanceRows = []) {
  const state = loadErpSyncState();
  const existing = new Set(
    state.notifications
      .filter((n) => n.type === 'low-attendance')
      .map((n) => n.studentCode)
      .filter(Boolean),
  );
  const warnings = lowAttendanceRows.filter((row) => row.studentCode && !existing.has(row.studentCode));
  if (!warnings.length) return;

  updateErpSyncState((s) => ({
    ...s,
    notifications: [
      ...warnings.map((row, index) => ({
        id: `ntf-low-attendance-${row.studentCode}-${Date.now()}-${index}`,
        roles: ['Student'],
        branch: row.branch || 'Pune',
        type: 'low-attendance',
        title: 'Low Attendance Warning',
        message: `Your attendance is ${row.pct}%, which is below the required ${LOW_ATTENDANCE_THRESHOLD}% minimum.`,
        time: 'Just now',
        read: false,
        recipientNames: row.studentName ? [row.studentName] : [],
        recipientCodes: [row.studentCode],
        studentCode: row.studentCode,
      })),
      ...s.notifications,
    ],
  }));
}

export function markErpNotificationRead(id) {
  updateErpSyncState((s) => ({
    ...s,
    notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
  }));
}

export function markAllErpNotificationsRead(role) {
  updateErpSyncState((s) => ({
    ...s,
    notifications: s.notifications.map((n) =>
      !n.roles || n.roles.includes(role) ? { ...n, read: true } : n,
    ),
  }));
}

/* ---------------- Announcements & Queries ---------------- */
export function publishSyncedAnnouncement({ title, category = 'General', audience = 'All', branch = 'All Branches', postedBy = 'Super Admin', message }) {
  const normalizedAudience =
    String(audience || 'All').trim().toLowerCase() === 'everyone' ? 'All'
      : String(audience || 'All').trim().toLowerCase() === 'students' ? 'Students'
        : String(audience || 'All').trim().toLowerCase() === 'trainers' ? 'Trainers'
          : 'All';
  const item = {
    id: Date.now(),
    title: title.trim(),
    category,
    audience: normalizedAudience,
    branch,
    postedBy,
    date: new Date().toISOString().slice(0, 10),
    message: message.trim(),
    pinned: false,
  };
  const targetRoles =
    normalizedAudience === 'Students'
      ? ['Student', 'Super Admin']
      : normalizedAudience === 'Trainers'
        ? ['Trainer / Mentor', 'Super Admin']
        : ['Student', 'Trainer / Mentor', 'Branch Owner', 'Accountant', 'Super Admin'];

  updateErpSyncState((s) => ({
    ...s,
    announcements: [item, ...s.announcements],
    notifications: [
      {
        id: `ntf-${Date.now()}`,
        roles: targetRoles,
        branch,
        type: 'announcement',
        title: `Announcement: ${item.title}`,
        message: item.message,
        time: 'Just now',
        read: false,
      },
      ...s.notifications,
    ],
  }));
  return item;
}

export function submitSyncedStudentQuery(payload) {
  const item = {
    id: `qr${Date.now()}`,
    studentId: payload.studentId || 'STL-2026-0142',
    studentName: payload.studentName || 'Rohan Deshmukh',
    branch: payload.branch || 'Pune',
    subject: payload.subject.trim(),
    category: payload.category,
    message: payload.message.trim(),
    status: 'Open',
    submittedOn: new Date().toISOString().slice(0, 10),
    response: '',
    respondedBy: '',
  };
  updateErpSyncState((s) => ({
    ...s,
    studentQueries: [item, ...s.studentQueries],
    notifications: [
      {
        id: `ntf-${Date.now()}`,
        roles: ['Super Admin'],
        branch: item.branch,
        type: 'query',
        title: `New Student Query (${item.category})`,
        message: `${item.studentName}: ${item.subject}`,
        time: 'Just now',
        read: false,
      },
      ...s.notifications,
    ],
  }));
  return item;
}

export function respondToSyncedStudentQuery(id, { response, status = 'Answered', respondedBy = 'Super Admin' }) {
  updateErpSyncState((s) => {
    const target = s.studentQueries.find((q) => q.id === id);
    const updatedQueries = s.studentQueries.map((q) =>
      q.id === id ? { ...q, response: response.trim(), status, respondedBy } : q,
    );
    const nextNotifications = target
      ? [
          {
            id: `ntf-${Date.now()}`,
            roles: ['Student'],
            branch: target.branch || 'Pune',
            type: 'query',
            title: 'Admin Replied to Your Query',
            message: `${target.subject}: ${response.trim()}`,
            time: 'Just now',
            read: false,
          },
          ...s.notifications,
        ]
      : s.notifications;
    return { ...s, studentQueries: updatedQueries, notifications: nextNotifications };
  });
}

/* ---------------- CA Requests (Accountant <-> Admin) ---------------- */
export function submitCARequest(payload) {
  const item = {
    id: `CAR-${102 + Math.floor(Math.random() * 890)}`,
    requestType: payload.requestType || 'Add New CA',
    ca_code: payload.ca_code || `CA-00${Math.floor(Math.random() * 90 + 10)}`,
    name: payload.name.trim(),
    firm_name: payload.firm_name.trim(),
    reg_number: payload.reg_number.trim(),
    email: payload.email.trim(),
    phone: (payload.phone || '').trim() || '—',
    branch: payload.branch || 'Pune',
    reason: (payload.reason || '').trim(),
    requestedBy: payload.requestedBy || 'Accountant',
    requestedOn: new Date().toISOString().slice(0, 10),
    status: 'Pending',
    reviewRemark: '',
    reviewedBy: '',
    reviewedOn: '',
  };
  updateErpSyncState((s) => ({
    ...s,
    caRequests: [item, ...s.caRequests],
    notifications: [
      {
        id: `ntf-${Date.now()}`,
        roles: ['Super Admin'],
        branch: item.branch,
        type: 'ca',
        title: `CA Request: ${item.requestType}`,
        message: `${item.requestedBy} requested approval for ${item.name} (${item.firm_name}).`,
        time: 'Just now',
        read: false,
      },
      ...s.notifications,
    ],
  }));
  return item;
}

export function decideCARequest(id, { status, reviewRemark = '', reviewedBy = 'Super Admin' }) {
  updateErpSyncState((s) => {
    const target = s.caRequests.find((r) => r.id === id);
    const nextRequests = s.caRequests.map((r) =>
      r.id === id
        ? {
            ...r,
            status,
            reviewRemark: reviewRemark.trim() || `${status} by ${reviewedBy}`,
            reviewedBy,
            reviewedOn: new Date().toISOString().slice(0, 10),
          }
        : r,
    );
    const nextNotifications = target
      ? [
          {
            id: `ntf-${Date.now()}`,
            roles: ['Accountant'],
            branch: target.branch || 'All Branches',
            type: 'ca',
            title: `CA Request ${status}`,
            message: `Admin ${status.toLowerCase()} "${target.name}" (${target.requestType}).`,
            time: 'Just now',
            read: false,
          },
          ...s.notifications,
        ]
      : s.notifications;
    return { ...s, caRequests: nextRequests, notifications: nextNotifications };
  });
}

/* ---------------- Audit Reports (Accountant -> Admin) ---------------- */
export function submitAuditReport(payload) {
  const today = new Date().toISOString().slice(0, 10);
  const item = {
    id: `AUD-${Date.now().toString().slice(-6)}`,
    title: payload.title.trim(),
    period: payload.period || 'Dec 2026',
    branch: payload.branch || 'Pune',
    totalAmount: Number(payload.totalAmount) || 0,
    discrepancies: Number(payload.discrepancies) || 0,
    findings: payload.findings.trim(),
    submittedBy: payload.submittedBy || 'Accountant',
    submittedOn: today,
    status: 'Pending',
    reviewedBy: '',
    reviewedOn: '',
    reviewRemark: '',
    history: [
      {
        status: 'Submitted',
        by: payload.submittedBy || 'Accountant',
        at: `${today} ${new Date().toTimeString().slice(0, 5)}`,
        remark: payload.findings.trim(),
      },
    ],
  };
  updateErpSyncState((s) => ({
    ...s,
    auditReports: [item, ...s.auditReports],
    notifications: [
      {
        id: `ntf-${Date.now()}`,
        roles: ['Super Admin'],
        branch: item.branch,
        type: 'audit',
        title: 'New Audit Report Submitted',
        message: `${item.submittedBy} submitted "${item.title}" (${item.branch}).`,
        time: 'Just now',
        read: false,
      },
      ...s.notifications,
    ],
  }));
  return item;
}

export function decideAuditReport(id, { status, reviewRemark = '', reviewedBy = 'Super Admin' }) {
  const today = new Date().toISOString().slice(0, 10);
  const stamp = `${today} ${new Date().toTimeString().slice(0, 5)}`;
  updateErpSyncState((s) => {
    const target = s.auditReports.find((r) => r.id === id);
    const nextReports = s.auditReports.map((r) =>
      r.id === id
        ? {
            ...r,
            status,
            reviewedBy,
            reviewedOn: today,
            reviewRemark: reviewRemark.trim() || `${status} by ${reviewedBy}`,
            history: [
              ...(r.history || []),
              {
                status,
                by: reviewedBy,
                at: stamp,
                remark: reviewRemark.trim() || `${status} by ${reviewedBy}`,
              },
            ],
          }
        : r,
    );
    const nextNotifications = target
      ? [
          {
            id: `ntf-${Date.now()}`,
            roles: ['Accountant'],
            branch: target.branch || 'All Branches',
            type: 'audit',
            title: `Audit Report ${status}`,
            message: `Admin ${status.toLowerCase()} "${target.title}".`,
            time: 'Just now',
            read: false,
          },
          ...s.notifications,
        ]
      : s.notifications;
    return { ...s, auditReports: nextReports, notifications: nextNotifications };
  });
}

/* ---------------- Student Transfer Requests (Branch Owner -> Admin) ---------------- */
export function submitTransferRequest(payload) {
  const item = {
    reference: `TRF-${Date.now().toString().slice(-4)}`,
    studentCode: payload.studentCode,
    studentName: payload.studentName,
    fromBranch: payload.fromBranch || 'Pune',
    toBranch: payload.toBranch,
    course: payload.course || 'Full Stack Web Development',
    requestedOn: payload.requestedOn || new Date().toISOString().slice(0, 10),
    reason: payload.reason || '',
    requestedBy: payload.requestedBy || 'Branch Owner',
    status: 'Pending',
    reviewedBy: '',
    reviewedOn: '',
    reviewRemark: '',
    forwardedToSuperAdmin: false,
    forwardedOn: '',
    autoForwarded: false,
  };
  updateErpSyncState((s) => ({
    ...s,
    transferRequests: [item, ...s.transferRequests],
    notifications: s.notifications,
  }));
  return item;
}

export function decideTransferRequest(reference, { status, reviewRemark = '', reviewedBy = 'Super Admin' }) {
  updateErpSyncState((s) => {
    const target = s.transferRequests.find((t) => t.reference === reference);
    const nextTransfers = s.transferRequests.map((t) =>
      t.reference === reference
        ? {
            ...t,
            status,
            reviewedBy,
            reviewedOn: new Date().toISOString().slice(0, 10),
            reviewRemark: reviewRemark.trim() || `${status} by ${reviewedBy}`,
          }
        : t,
    );
    const nextNotifications = target
      ? [
          {
            id: `ntf-${Date.now()}`,
            roles: ['Branch Owner', 'Student'],
            branch: target.fromBranch || 'All Branches',
            type: 'transfer',
            title: `Transfer Request ${status}`,
            message: `${target.studentName} transfer (${target.fromBranch} → ${target.toBranch}) was ${status.toLowerCase()} by Admin.`,
            time: 'Just now',
            read: false,
          },
          ...s.notifications,
        ]
      : s.notifications;
    return { ...s, transferRequests: nextTransfers, notifications: nextNotifications };
  });
}

/* ---------------- Course Requests (Branch Owner -> Super Admin) ---------------- */
export function submitCourseRequest(payload) {
  const item = {
    id: `COURSE-${Date.now().toString().slice(-8)}`,
    name: payload.name || '',
    code: payload.code || '',
    category: payload.category || '',
    duration: payload.duration || '',
    fee: payload.fee || 0,
    description: payload.description || '',
    status: payload.status || 'Upcoming',
    branch: payload.branch || 'Pune',
    requestedBy: payload.requestedBy || 'Branch Owner',
    requestedOn: new Date().toISOString().slice(0, 10),
    requestStatus: 'Pending',
    reviewedBy: '',
    reviewedOn: '',
    reviewRemark: '',
  };
  updateErpSyncState((s) => ({
    ...s,
    courseRequests: [item, ...(s.courseRequests || [])],
    notifications: [
      {
        id: `ntf-${Date.now()}`,
        roles: ['Super Admin'],
        branch: item.branch,
        type: 'approval',
        title: 'Course Addition Request',
        message: `${item.requestedBy} from ${item.branch} requested to add course "${item.name}".`,
        time: 'Just now',
        read: false,
      },
      ...s.notifications,
    ],
  }));
  return item;
}

export function decideCourseRequest(id, { status, reviewRemark = '', reviewedBy = 'Super Admin' }) {
  updateErpSyncState((s) => {
    const target = (s.courseRequests || []).find((request) => request.id === id);
    const courseRequests = (s.courseRequests || []).map((request) =>
      request.id === id
        ? {
            ...request,
            requestStatus: status,
            reviewedBy,
            reviewedOn: new Date().toISOString().slice(0, 10),
            reviewRemark: reviewRemark.trim() || `${status} by ${reviewedBy}`,
          }
        : request,
    );
    const notifications = target
      ? [
          {
            id: `ntf-${Date.now()}`,
            roles: ['Branch Owner'],
            branch: target.branch,
            type: 'approval',
            title: `Course Request ${status}`,
            message: `Course "${target.name}" was ${status.toLowerCase()} by Super Admin.`,
            time: 'Just now',
            read: false,
          },
          ...s.notifications,
        ]
      : s.notifications;
    return { ...s, courseRequests, notifications };
  });
}

export function forwardTransferRequestToSuperAdmin(reference) {
  updateErpSyncState((s) => {
    const target = s.transferRequests.find((request) => request.reference === reference);
    if (!target) return s;
    const transferRequests = s.transferRequests.map((request) =>
      request.reference === reference
        ? {
            ...request,
            forwardedToSuperAdmin: true,
            forwardedOn: new Date().toISOString().slice(0, 10),
            autoForwarded: false,
          }
        : request,
    );
    return {
      ...s,
      transferRequests,
      notifications: [
        {
          id: `ntf-${Date.now()}`,
          roles: ['Super Admin'],
          branch: target.fromBranch || 'All Branches',
          type: 'transfer',
          title: 'Student Transfer Request',
          message: `${target.studentName} transfer request was forwarded by ${target.requestedBy || 'Branch Owner'}.`,
          time: 'Just now',
          read: false,
        },
        ...s.notifications,
      ],
    };
  });
}

export function syncAutoForwardTransferRequests() {
  const now = new Date();
  updateErpSyncState((s) => {
    let changed = false;
    const forwardedReferences = [];
    const previous = new Map((s.transferRequests || []).map((request) => [request.reference, request]));
    const transferRequests = s.transferRequests.map((request) => {
      if (request.forwardedToSuperAdmin || !request.requestedOn) return request;
      const requested = new Date(`${request.requestedOn}T00:00:00`);
      if (Number.isNaN(requested.getTime()) || now - requested < 3 * 24 * 60 * 60 * 1000) return request;
      changed = true;
      forwardedReferences.push(request.reference);
      return {
        ...request,
        forwardedToSuperAdmin: true,
        forwardedOn: now.toISOString().slice(0, 10),
        autoForwarded: true,
      };
    });
    if (!changed) return s;
    const autoRequests = transferRequests.filter((request) =>
      forwardedReferences.includes(request.reference)
      && previous.get(request.reference)
      && !previous.get(request.reference).forwardedToSuperAdmin,
    );
    const notifications = autoRequests.map((request) => ({
      id: `ntf-${Date.now()}-${request.reference}`,
      roles: ['Super Admin'],
      branch: request.fromBranch || 'All Branches',
      type: 'transfer',
      title: 'Transfer Request Auto-Forwarded',
      message: `${request.studentName}'s transfer request was automatically forwarded after 3 days.`,
      time: 'Just now',
      read: false,
    }));
    return {
      ...s,
      transferRequests,
      notifications: [...notifications, ...s.notifications],
    };
  });
}

/* ---------------- Industries (Admin Industry & Placement) ---------------- */
export function addSyncedIndustry(payload) {
  const item = {
    id: `IND-${105 + Math.floor(Math.random() * 890)}`,
    name: payload.name.trim(),
    sector: payload.sector.trim() || 'Software & IT Services',
    city: payload.city || 'Pune',
    website: payload.website?.trim() || 'https://partner.example.com',
    contactPerson: payload.contactPerson?.trim() || 'HR Coordinator',
    contactDesignation: payload.contactDesignation?.trim() || 'Talent Lead',
    contactEmail: payload.contactEmail?.trim() || 'hr@partner.example.com',
    contactPhone: payload.contactPhone?.trim() || '+91 98000 00000',
    partnerSince: String(new Date().getFullYear()),
    status: 'Active',
    activeOpenings: Number(payload.activeOpenings) || 2,
    internshipsOffered: Number(payload.internshipsOffered) || 4,
    avgPackage: payload.avgPackage?.trim() || '6.0 LPA',
    branchPlacements: {
      Pune: Number(payload.punePlaced) || 0,
      Nashik: Number(payload.nashikPlaced) || 0,
      Bangalore: Number(payload.bangalorePlaced) || 0,
    },
    about: payload.about?.trim() || 'Registered Streamline Tech hiring & internship partner.',
  };
  updateErpSyncState((s) => ({
    ...s,
    industries: [item, ...s.industries],
    notifications: [
      {
        id: `ntf-${Date.now()}`,
        roles: ['Super Admin', 'Branch Owner', 'Student'],
        branch: item.city,
        type: 'industry',
        title: `New Hiring Partner: ${item.name}`,
        message: `${item.name} (${item.sector}) added with ${item.activeOpenings} openings.`,
        time: 'Just now',
        read: false,
      },
      ...s.notifications,
    ],
  }));
  return item;
}

/* ---------------- Internship Diary & Sharing (Student <-> Trainer) ---------------- */
export function saveSyncedDiaryEntry(payload) {
  const state = loadErpSyncState();
  const exists = payload.id && state.diaryEntries.some((d) => d.id === payload.id);
  const entry = exists
    ? {
        ...state.diaryEntries.find((d) => d.id === payload.id),
        ...payload,
        status: 'Pending',
        mentorComment: '',
      }
    : {
        id: `d${Date.now()}`,
        studentId: payload.studentId || 'STL-2026-0142',
        studentName: payload.studentName || 'Rohan Deshmukh',
        batch: payload.batch || 'FSP-2026-A',
        organization: payload.organization || 'Streamline Tech Labs',
        date: payload.date,
        title: payload.title,
        activity: payload.activity,
        hours: Number(payload.hours),
        learning: payload.learning,
        status: 'Pending',
        mentorComment: '',
        added: true,
      };

  const nextEntries = exists
    ? state.diaryEntries.map((d) => (d.id === entry.id ? entry : d))
    : [entry, ...state.diaryEntries];

  saveErpSyncState({
    ...state,
    diaryEntries: nextEntries,
    notifications: [
      {
        id: `ntf-${Date.now()}`,
        roles: ['Trainer / Mentor'],
        branch: 'Pune',
        type: 'internship',
        title: exists ? 'Internship Diary Updated' : 'New Internship Diary Entry',
        message: `${entry.studentName}: "${entry.title}" (${entry.date}) awaiting verification.`,
        time: 'Just now',
        read: false,
      },
      ...state.notifications,
    ],
  });
  return entry;
}

export function deleteSyncedDiaryEntry(id) {
  updateErpSyncState((s) => ({
    ...s,
    diaryEntries: s.diaryEntries.filter((d) => d.id !== id),
  }));
}

export function reviewSyncedDiaryEntry(id, { status, mentorComment = '' }) {
  updateErpSyncState((s) => {
    const target = s.diaryEntries.find((d) => d.id === id);
    const nextEntries = s.diaryEntries.map((d) =>
      d.id === id ? { ...d, status, mentorComment: mentorComment.trim() } : d,
    );
    const nextNotifications = target
      ? [
          {
            id: `ntf-${Date.now()}`,
            roles: ['Student'],
            branch: 'Pune',
            type: 'internship',
            title: `Internship Diary ${status}`,
            message: `Trainer marked "${target.title}" (${target.date}) as ${status}.`,
            time: 'Just now',
            read: false,
          },
          ...s.notifications,
        ]
      : s.notifications;
    return { ...s, diaryEntries: nextEntries, notifications: nextNotifications };
  });
}

export function shareVerifiedDiariesToCollege({ entryIds, collegeName, staffName, staffEmail, notes = '', sharedBy = 'Trainer / Mentor' }) {
  const state = loadErpSyncState();
  const verifiedSelected = state.diaryEntries.filter(
    (d) => entryIds.includes(d.id) && d.status === 'Verified',
  );
  if (verifiedSelected.length === 0) {
    throw new Error('Select at least one Verified diary entry to share with college staff.');
  }
  const share = {
    id: `SHR-${Date.now().toString().slice(-4)}`,
    studentName: verifiedSelected[0].studentName || 'Rohan Deshmukh',
    studentId: verifiedSelected[0].studentId || 'STL-2026-0142',
    collegeName: collegeName.trim(),
    staffName: staffName.trim(),
    staffEmail: staffEmail.trim(),
    entryIds: verifiedSelected.map((e) => e.id),
    entryTitles: verifiedSelected.map((e) => `${e.title} (${e.date})`),
    notes: notes.trim(),
    sharedBy,
    sharedOn: new Date().toISOString().slice(0, 10),
    status: 'Sent',
  };
  saveErpSyncState({
    ...state,
    verifiedDiaryShares: [share, ...state.verifiedDiaryShares],
    notifications: [
      {
        id: `ntf-${Date.now()}`,
        roles: ['Student', 'Super Admin'],
        branch: 'Pune',
        type: 'internship',
        title: 'Verified Diary Shared with College Staff',
        message: `${verifiedSelected.length} verified entries sent to ${share.staffName} (${share.collegeName}).`,
        time: 'Just now',
        read: false,
      },
      ...state.notifications,
    ],
  });
  return share;
}

/* ---------------- Assignments Upload & Verification (Trainer <-> Student) ---------------- */
export function saveTrainerAssignment(payload) {
  const state = loadErpSyncState();
  const exists = Boolean(
    payload.id && state.trainerAssignments.some((a) => a.id === payload.id),
  );
  const existing = exists
    ? state.trainerAssignments.find((a) => a.id === payload.id)
    : null;

  const lastNum = state.trainerAssignments.reduce(
    (max, a) => Math.max(max, parseInt(String(a.id).replace('AS-', ''), 10) || 0),
    2000,
  );
  const today = new Date().toISOString().slice(0, 10);

  const record = {
    id: exists ? existing.id : `AS-${lastNum + 1}`,
    title: String(payload.title || '').trim(),
    course: String(payload.course || 'Full Stack Development').trim(),
    batch: String(payload.batch || 'Full Stack Batch FS-24').trim(),
    description: String(payload.description || '').trim(),
    dueDate: payload.dueDate || today,
    maxMarks: Number(payload.maxMarks) || 50,
    status: payload.status || 'Active',
    attachmentName:
      payload.attachmentName ||
      existing?.attachmentName ||
      `${String(payload.title || 'Assignment').replace(/\s+/g, '_')}.txt`,
    attachmentSize: payload.attachmentSize || existing?.attachmentSize || '16 KB',
    attachmentDataUrl:
      payload.attachmentDataUrl !== undefined
        ? payload.attachmentDataUrl
        : existing?.attachmentDataUrl || '',
    uploadedBy: payload.uploadedBy || existing?.uploadedBy || 'Trainer / Mentor',
    uploadedOn: existing?.uploadedOn || today,
    updated: 'Updated just now',
  };

  const nextAssignments = exists
    ? state.trainerAssignments.map((a) => (a.id === record.id ? record : a))
    : [record, ...state.trainerAssignments];

  saveErpSyncState({
    ...state,
    trainerAssignments: nextAssignments,
    notifications: exists
      ? state.notifications
      : [
          {
            id: `ntf-${Date.now()}`,
            roles: ['Student'],
            branch: 'Pune',
            type: 'assignment',
            title: `New Assignment Uploaded: ${record.title}`,
            message: `${record.uploadedBy} uploaded "${record.title}" (${record.course}). Download it from Assignments.`,
            time: 'Just now',
            read: false,
          },
          ...state.notifications,
        ],
  });

  return record;
}

export function deleteTrainerAssignment(assignmentId) {
  updateErpSyncState((s) => ({
    ...s,
    trainerAssignments: s.trainerAssignments.filter((a) => a.id !== assignmentId),
  }));
}

export function submitStudentAssignmentToTrainer(payload) {
  const state = loadErpSyncState();
  const assignment = state.trainerAssignments.find(
    (a) => a.id === payload.assignmentId,
  );
  const studentId = payload.studentId || 'STL-2026-0142';
  const studentName = payload.studentName || 'Rohan Deshmukh';
  const today = new Date().toISOString().slice(0, 10);

  const existing = state.assignmentSubmissions.find(
    (s) => s.assignmentId === payload.assignmentId && s.studentId === studentId,
  );

  const record = {
    id: existing?.id || `SUB-${Date.now().toString().slice(-4)}`,
    assignmentId: payload.assignmentId,
    assignmentTitle: assignment?.title || payload.assignmentTitle || 'Assignment',
    course: assignment?.course || payload.course || 'Course Assignment',
    batch: assignment?.batch || payload.batch || 'Full Stack Batch FS-24',
    studentId,
    studentName,
    fileName: payload.fileName,
    fileSize: payload.fileSize || '',
    fileDataUrl: payload.fileDataUrl || '',
    link: payload.link || '',
    comments: payload.comments || '',
    submittedOn: today,
    late: Boolean(payload.late),
    status: 'Sent for Verification',
    marks: null,
    maxMarks: assignment?.maxMarks || payload.maxMarks || 50,
    feedback: '',
    verifiedBy: '',
    verifiedOn: '',
  };

  const nextSubmissions = existing
    ? state.assignmentSubmissions.map((s) => (s.id === record.id ? record : s))
    : [record, ...state.assignmentSubmissions];

  saveErpSyncState({
    ...state,
    assignmentSubmissions: nextSubmissions,
    notifications: [
      {
        id: `ntf-${Date.now()}`,
        roles: ['Trainer / Mentor'],
        branch: 'Pune',
        type: 'assignment',
        title: `Assignment Submitted: ${record.assignmentTitle}`,
        message: `${record.studentName} uploaded "${record.fileName}" for verification.`,
        time: 'Just now',
        read: false,
      },
      ...state.notifications,
    ],
  });

  return record;
}

export function verifySyncedAssignmentSubmission(
  submissionId,
  { status = 'Verified', marks = null, feedback = '', verifiedBy = 'Trainer / Mentor' },
) {
  updateErpSyncState((s) => {
    const target = s.assignmentSubmissions.find((sub) => sub.id === submissionId);
    const today = new Date().toISOString().slice(0, 10);
    const parsedMarks =
      marks !== '' && marks !== null && marks !== undefined
        ? Number(marks)
        : null;

    const nextSubmissions = s.assignmentSubmissions.map((sub) =>
      sub.id === submissionId
        ? {
            ...sub,
            status,
            marks: status === 'Verified' ? parsedMarks : sub.marks,
            feedback: feedback.trim(),
            verifiedBy,
            verifiedOn: today,
          }
        : sub,
    );

    const nextNotifications = target
      ? [
          {
            id: `ntf-${Date.now()}`,
            roles: ['Student'],
            branch: 'Pune',
            type: 'assignment',
            title: `Assignment ${status}: ${target.assignmentTitle}`,
            message:
              status === 'Verified'
                ? `Trainer verified "${target.assignmentTitle}"${parsedMarks !== null ? ` (${parsedMarks}/${target.maxMarks} marks)` : ''}.`
                : `Trainer requested changes on "${target.assignmentTitle}". Check Submission tracking.`,
            time: 'Just now',
            read: false,
            studentCode: target.studentId,
            recipientCodes: target.studentId ? [target.studentId] : [],
            recipientNames: target.studentName ? [target.studentName] : [],
          },
          ...s.notifications,
        ]
      : s.notifications;

    return {
      ...s,
      assignmentSubmissions: nextSubmissions,
      notifications: nextNotifications,
    };
  });
}
