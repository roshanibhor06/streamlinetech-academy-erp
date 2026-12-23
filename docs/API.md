# Streamline Tech Academy ERP — Python + MySQL API Documentation

Base URL: `http://127.0.0.1:4000` (proxied via Vite `/api`)

All protected endpoints require `Authorization: Bearer <jwt_token>`.

---

## 1. Health & Authentication

### `GET /api/health`
Returns server status, SMTP configuration, and WhatsApp configuration.

### `POST /api/auth/login`
**Body:** `{ "email": "accounts@apexacademy.edu", "password": "password123" }`  
**Response:** `{ "ok": true, "token": "<jwt>", "user": { "id", "name", "email", "role", "primary_branch_id", "assigned_branch_ids", "ca_record" } }`

### `GET /api/auth/me`
Returns authenticated user context.

### `POST /api/2fa/send-email-otp` & `POST /api/2fa/verify-email-otp`
Sends and verifies 6-digit Email OTPs via SMTP.

---

## 2. Branches

### `GET /api/branches`
- **Super Admin:** Returns all active branches (`Pune`, `Nashik`, `Bangalore`).
- **Accountant:** Returns only branches assigned to that accountant (`user_branches`).
- **Branch Owner:** Returns all active branches annotated with `is_own_branch`, `has_access`, and `access_status` (`OWN` | `GRANTED` | `PENDING` | `REJECTED` | `NONE`).

---

## 3. Finance Endpoints (Branch-Scoped)

All finance endpoints enforce branch-level isolation in SQL (`WHERE branch_id IN (...)`):
- **Accountant:** Passing an unassigned `branch_id` returns **`403 Forbidden`**. Omitting `branch_id` (`All Branches`) aggregates **only** assigned branches.
- **Branch Owner:** Read-only (`POST` write endpoints return **`403 Forbidden`**). Accessing any branch other than `primary_branch_id` without an active `branch_access_grants` record returns **`403 Forbidden`** (`BRANCH_ACCESS_NONE` / `BRANCH_ACCESS_PENDING` / `BRANCH_ACCESS_REJECTED`).

### `GET /api/finance/dashboard?branch_id=<id>`
Returns KPIs, branch-wise financial summary, recent transactions, and upcoming installments.

### `GET /api/finance/fees/students?branch_id=<id>&q=<search>&status=<status>`
Returns students and installment schedules scoped by branch.

### `POST /api/finance/fees/students/{student_id}/payments`
*Roles: `Super Admin`, `Accountant` only.* Records fee payment/concession/refund inside an ACID transaction and logs to `financial_transactions` + `financial_audit_logs`.

### `GET /api/finance/payroll?branch_id=<id>&status=<status>`
Returns payroll runs scoped by branch.

### `POST /api/finance/payroll/{payroll_id}/mark-paid`
*Roles: `Super Admin`, `Accountant` only.* Marks salary paid and records ledger outflow.

### `GET /api/finance/expenses?branch_id=<id>&status=<status>&category=<cat>`
Returns branch expenses scoped by branch.

### `POST /api/finance/expenses`
*Roles: `Super Admin`, `Accountant` only.* Submits an expense and creates a `Branch Expense` approval request.

### `GET /api/finance/transactions?branch_id=<id>&txn_type=<type>&mode=<mode>&q=<search>`
Returns ledger transactions scoped by branch.

### `GET /api/finance/reports?report_type=<type>&branch_id=<id>`
Supported `report_type` values: `financial`, `fee-overdue`, `payroll`, `branch-pnl`.  
*(Note: `budget-util` / Budget Utilization has been removed and returns `404`.)*

### `GET /api/finance/reminders?branch_id=<id>`
*Roles: `Super Admin`, `Accountant`.* Returns reminder rules, dispatch logs, callback queue, and active WhatsApp gateway/scheduler status (Student Reminder Consent Preferences removed).

### `GET /api/finance/reminders/due-candidates?branch_id=<id>&scope=<all_due|due_rules|upcoming_3_and_today|overdue>`
*Roles: `Super Admin`, `Accountant`.* Lists unpaid due-date student installments scoped strictly by branch, classified by `BEFORE_DUE`, `ON_DUE`, `AFTER_DUE`, or `UPCOMING_DUE`.

### `POST /api/finance/reminders/send-bulk`
*Roles: `Super Admin`, `Accountant`.* Body: `{ "branch_id": null, "scope": "all_due", "installment_ids": [1, 2], "override_phone": "+91...", "force_live": true, "provider": "callmebot" | "meta" | "twilio" | "sandbox" }`. Sends bulk due-date WhatsApp messages via the selected free/live provider (optionally routed to one particular `override_phone`), records logs in `reminder_dispatch_logs`, and writes an audit trail entry.

### `POST /api/reminders/send-whatsapp`
Dispatches a single WhatsApp fee reminder (`BEFORE_DUE` 3 days before due date or `ON_DUE` on due date) via CallMeBot Free, Meta Cloud API, Twilio, or Sandbox without any consent check.

### `GET /api/reminders/whatsapp-status/{sid}`
Looks up live Twilio delivery status for a message SID (`SM...` / `MM...`).

---

## 4. CA Details & Monthly CA Submissions (Approval-Gated)

### `GET /api/ca/details`
*Roles: `Super Admin`, `Accountant`, `CA`.* Lists CA details with `PENDING` / `APPROVED` / `REJECTED` status and `review_remark`.

### `POST /api/ca/details`
*Roles: `Super Admin`, `Accountant`.* Registers new CA details with `status = 'PENDING'`, creates a `New CA Details` request in `approval_requests`, notifies Super Admin, and logs to audit trail.

### `GET /api/ca/submissions` & `POST /api/ca/submissions`
*Roles: `Super Admin`, `Accountant`, `CA`.*
- **Backend Enforcement:** If a `CA` user has status `PENDING` or `REJECTED` (or if an Accountant submits for an unapproved `ca_id`), the API returns **`403 Forbidden`**. Only `APPROVED` CAs can submit/view monthly CA reports.

---

## 5. Branch Owner Cross-Branch Access

### `GET /api/branch-access/my-requests`
*Role: `Branch Owner`.* Lists the owner's access requests and active grants.

### `POST /api/branch-access/requests`
*Role: `Branch Owner`.* Body: `{ "target_branch_id": 2, "reason": "..." }`. Creates a `PENDING` `branch_access_requests` record + `Branch Access Request` approval entry for Super Admin, notifies Super Admin, and logs to audit trail.

---

## 6. Super Admin Unified Approvals & Audit

### `GET /api/super-admin/approvals?type=<type>&status=<status>&date_from=YYYY-MM-DD&date_to=YYYY-MM-DD&q=<search>`
*Role: `Super Admin`.* Unified inbox including `New CA Details`, `Branch Access Request`, `Branch Expense`, `Trainer Claim`, and `Leave`. Any other `request_type` stored in `approval_requests` (e.g. a `Student Transfer` forwarded from the Branch Owner UI once it is created server-side) is also listable and filterable by `type`.

### `POST /api/super-admin/approvals/{approval_id}/decide`
*Role: `Super Admin`.* Body: `{ "decision": "Approved" | "Rejected", "remarks": "optional", "expires_at": "optional ISO datetime" }`.
- Updates target entity (`ca_details` or `branch_access_requests` + `branch_access_grants` or `branch_expenses`).
- Sends notification to requester/owner and records an immutable audit log entry.

### `GET /api/audit-logs?branch_id=<id>`
*Roles: `Super Admin`, `Accountant`.* Returns financial and access audit logs.

---

## 7. Notifications

### `GET /api/notifications`
*Any authenticated role (Super Admin, Accountant, Branch Owner, ...).* Returns the 30 most recent notifications addressed to the user directly (`user_id`) or to the user's role (`target_role`):
`{ "ok": true, "notifications": [ { "id", "alert_type", "title", "message", "is_read", "branch_id", "created_at" } ] }`.
The Branch Owner module's Notifications page renders these rows alongside its locally derived branch alerts (overdue fees, low attendance, grievances, support requests, pending transfers, open audits) and announcements.

### `PATCH /api/notifications/{notification_id}/read`
Marks a notification as read for the owning user or role target. The Branch Owner Notifications page calls this on click / "Mark all read" whenever an auth token is present; failures are ignored so the local read-state still applies.

