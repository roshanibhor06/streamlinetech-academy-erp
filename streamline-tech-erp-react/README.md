# Streamline Tech - Academy ERP (Branch Owner portal) - React

Complete Branch Owner UI for the Training Academy ERP. Same navy-blue theme as before; every screen is
driven by definitions in `src/data/modules.js`, so adding a table or field is a few lines.

The UI runs on demo data kept in the browser (localStorage). The FastAPI + SQL Server backend is the next
step - the REST contract it must follow is in "Connect FastAPI" below.

## Run

Node.js 18+.

```bash
npm install
npm run dev        # http://localhost:5500
npm run build
```

## What is in it (10 modules)

| Module | Route | Tabs |
| --- | --- | --- |
| Dashboard | `/` | 10 live KPI cards (click to open the module), 6 charts, date filter, recent activity, notifications |
| Students | `/students` | Registration & Records, Profile, Academic Details, Documents, Enrollment, Status, Transfer Requests (approve/reject) |
| Trainers | `/trainers` | Records, Employment, Availability, Batch Allocation, Workload, Performance |
| Courses & Batches | `/courses` | Courses, Description, Syllabus, Batches, Student Allocation, Trainer Allocation, Batch Status, Course Completion |
| Academic Monitoring | `/academic` | Attendance, Low Attendance, Assignments, Examinations (read-only), Assessments, Projects, Performance, Skill Passport, Internship Diary |
| Branch Operations | `/operations` | Classrooms, Labs, Equipment, Resource Allocation, Timetable, Trainer Scheduling, Events, Audit & Inspection |
| Student Development | `/development` | Progress, Early Warnings, Feedback, Skill Development, Jobs & Internships, Recommendations, Interviews, Placements |
| Finance & Fees | `/finance` | Course Fees, Fee Records, Pending Fees, Payments, Fee Collection, Financial Summary |
| Communication | `/communication` | Student/Trainer Notifications, Announcements, Grievances, Support Requests, History |
| Reports | `/reports` | Examination (from Examination module), Student Performance, Attendance, Academic, Course & Batch, Placement, Financial. Date + course filters, CSV download, print/PDF |

Every table has search (covers Student ID), status filter, date-range filter, sortable columns, paging,
CSV export, view / edit / delete (with confirmation), validation and empty/loading states.

## Partner modules (Finance, Account and Examination)

These are separate apps by teammates; their code is not copied here. Open `src/config.js` and set
`FINANCE_URL`, `ACCOUNT_URL` and `EXAM_URL` (defaults point at a local dev server, `http://localhost:5173`):

* `'/partner/finance'` - a page inside this app. Add the route in `src/App.jsx`, e.g.
  `<Route path="partner/finance" element={<PartnerFinance />} />`, and it opens with the sidebar visible.
* `'https://...'` - a full address; the browser is redirected there.
* `''` - not set yet; a "coming soon" page is shown.

Links that use them: sidebar "Finance & Fees", sidebar "Account settings", the dashboard Pending Fees card, Reports > Examination Reports,
and the "Open Examination module" link in Academic > Examinations.

The finance tables inside this project are kept only so the dashboard, reports and fee figures keep working
with demo data; replace them with the Finance module's API when it is ready.

## Key behaviours

* **Auto IDs** - `ST-PUN-2026-0001` (students, year = registration year), `TR-PUN-0001`, `CRS-`, `BAT-`, `PAY-`,
  `FEE-`, `GRV-` ... Never typed by the user, never changed by an edit, never reused after a delete
  (counter is stored separately from records). Shown after registration, in tables and profiles.
* **One date picker** - `src/components/DatePicker.jsx`. Calendar popup, month/year dropdowns, today and
  selected highlight, Clear, min/max (invalid days are disabled), typing `DD-MM-YYYY`, mobile friendly.
  Stored/sent as ISO `YYYY-MM-DD`. `TimeInput` (HH:MM) is used for timetables, exams, interviews, events.
* **Validation** - required fields, 10-digit phone, email, number ranges, DOB not in future, end >= start,
  batch must belong to the course, timetable room/trainer clashes, payment cannot exceed balance, trainer
  load <= 40 hrs/week.
* **No duplicate modules** - Examinations and exam reports are read-only (source: Examination module).
  Account settings are a link out (`ACCOUNT_URL` in `src/config.js`), not a page here.

## Folders

```
src/
  components/  DatePicker, RecordDialog (forms), ConfirmDialog, Charts, Layout, Toast ...
  data/        modules.js (all tables/fields/validation), seeds.js (demo data), analytics.js
  pages/       Dashboard, ModulePage (shared table page), Reports
  services/    api.js   <- ALL data access (localStorage now, REST later)
  utils/       dates.js, csv.js
```

Add a field: add one `F(...)` line in `modules.js`. Add a table: add a `table(...)` entry under a module.
Reset demo data: link at the bottom of the dashboard.

## Connect FastAPI later

1. Copy `.env.example` to `.env`: `VITE_USE_BACKEND=true`, `VITE_API_URL=http://localhost:8000/api/v1`.
2. Store the JWT in `localStorage.erp_token` after login; `api.js` sends `Authorization: Bearer ...`.
3. Each table with an `endpoint` in `modules.js` expects `GET /<endpoint>`, `POST /<endpoint>`,
   `PUT/DELETE /<endpoint>/{id}` returning JSON with the same field names as `modules.js`
   (camelCase, dates as `YYYY-MM-DD`). The server must generate IDs, scope every query to the user's
   branch (never trust a branch id from the browser) and return `{ "detail": "message" }` on errors.
4. Derived tabs (Workload, Pending Fees, Early Warnings, Reports ...) are currently computed in the browser
   from the other tables; replace them with server endpoints when the backend is ready.
