from contextlib import contextmanager
from decimal import Decimal
import re
import sqlite3
import bcrypt
from fastapi.testclient import TestClient
import pytest

import backend.auth as auth_mod
import backend.db as db_mod
import backend.routes.auth_routes as auth_routes
import backend.routes.branch_access_routes as ba_routes
import backend.routes.branches_routes as branches_routes
import backend.routes.ca_routes as ca_routes
import backend.routes.finance_routes as finance_routes
import backend.routes.super_admin_routes as sa_routes
import backend.services.reminder_scheduler as reminder_scheduler
from backend.main import app


def _translate_sql(sql: str) -> str:
    s = sql.replace("%s", "?")
    s = re.sub(r"GREATEST\(([^,]+),\s*([^)]+)\)", r"MAX(\1, \2)", s, flags=re.IGNORECASE)
    s = re.sub(r"NOW\(\)", "CURRENT_TIMESTAMP", s, flags=re.IGNORECASE)
    s = re.sub(r"CURDATE\(\)", "DATE('now')", s, flags=re.IGNORECASE)
    s = re.sub(r"DATE_FORMAT\(([^,]+),\s*'%Y-%m'\)", r"strftime('%Y-%m', \1)", s, flags=re.IGNORECASE)
    if "ON DUPLICATE KEY UPDATE" in s:
        s = re.sub(
            r"INSERT INTO branch_access_grants .*?ON DUPLICATE KEY UPDATE.*",
            """INSERT INTO branch_access_grants (branch_owner_id, branch_id, request_id, approved_by, approved_at, expires_at, is_active)
               VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, ?, 1)
               ON CONFLICT(branch_owner_id, branch_id) DO UPDATE SET
                 request_id=excluded.request_id,
                 approved_by=excluded.approved_by,
                 approved_at=CURRENT_TIMESTAMP,
                 expires_at=excluded.expires_at,
                 is_active=1""",
            s,
            flags=re.DOTALL | re.IGNORECASE,
        )
    return s


class SqliteCursorWrapper:
    def __init__(self, cur):
        self._cur = cur

    def execute(self, sql, params=None):
        translated = _translate_sql(sql)
        if params is None:
            return self._cur.execute(translated)
        return self._cur.execute(translated, tuple(params))

    def executemany(self, sql, seq):
        translated = _translate_sql(sql)
        return self._cur.executemany(translated, seq)

    def fetchone(self):
        row = self._cur.fetchone()
        return dict(row) if row is not None else None

    def fetchall(self):
        return [dict(r) for r in self._cur.fetchall()]

    @property
    def lastrowid(self):
        return self._cur.lastrowid


def _init_sqlite_db():
    conn = sqlite3.connect(":memory:", check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.executescript(
        """
        CREATE TABLE branches (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          code TEXT UNIQUE NOT NULL,
          name TEXT UNIQUE NOT NULL,
          city TEXT NOT NULL,
          manager_name TEXT,
          phone TEXT,
          address TEXT,
          is_active INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_code TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT,
          role TEXT NOT NULL,
          primary_branch_id INTEGER,
          auth_provider TEXT DEFAULT 'Email',
          two_factor_enabled INTEGER DEFAULT 0,
          two_factor_method TEXT DEFAULT 'Email OTP',
          is_active INTEGER DEFAULT 1
        );
        CREATE TABLE user_branches (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          branch_id INTEGER NOT NULL,
          UNIQUE(user_id, branch_id)
        );
        CREATE TABLE courses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          course_code TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          duration TEXT NOT NULL,
          tuition_fee REAL DEFAULT 0,
          lab_fee REAL DEFAULT 0,
          exam_fee REAL DEFAULT 0
        );
        CREATE TABLE students (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          student_code TEXT UNIQUE NOT NULL,
          user_id INTEGER,
          name TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT NOT NULL,
          branch_id INTEGER NOT NULL,
          course_id INTEGER NOT NULL,
          total_fee REAL NOT NULL,
          concession REAL DEFAULT 0,
          paid_amount REAL DEFAULT 0,
          fee_status TEXT DEFAULT 'Pending',
          enrollment_date TEXT NOT NULL
        );
        CREATE TABLE student_installments (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          student_id INTEGER NOT NULL,
          installment_no INTEGER NOT NULL,
          label TEXT NOT NULL,
          amount REAL NOT NULL,
          paid_amount REAL DEFAULT 0,
          due_date TEXT NOT NULL,
          paid_date TEXT,
          receipt_no TEXT,
          payment_mode TEXT,
          status TEXT DEFAULT 'Pending'
        );
        CREATE TABLE fee_payments (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          receipt_no TEXT UNIQUE NOT NULL,
          student_id INTEGER NOT NULL,
          installment_id INTEGER,
          branch_id INTEGER NOT NULL,
          amount REAL NOT NULL,
          payment_type TEXT DEFAULT 'Online',
          payment_mode TEXT NOT NULL,
          reference_no TEXT UNIQUE NOT NULL,
          payment_date TEXT NOT NULL,
          notes TEXT,
          recorded_by INTEGER NOT NULL
        );
        CREATE TABLE reminder_rules (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          rule_code TEXT UNIQUE NOT NULL,
          trigger_type TEXT UNIQUE NOT NULL,
          trigger_label TEXT NOT NULL,
          action_label TEXT NOT NULL,
          channel TEXT NOT NULL,
          days_offset INTEGER DEFAULT 0,
          description TEXT NOT NULL,
          enabled INTEGER DEFAULT 1,
          sent_count INTEGER DEFAULT 0
        );
        CREATE TABLE reminder_dispatch_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          log_code TEXT UNIQUE NOT NULL,
          rule_id INTEGER,
          student_id INTEGER,
          branch_id INTEGER NOT NULL,
          channel TEXT NOT NULL,
          recipient TEXT NOT NULL,
          rule_label TEXT NOT NULL,
          message_content TEXT NOT NULL,
          status TEXT NOT NULL,
          provider_name TEXT NOT NULL,
          provider_ref TEXT,
          error_message TEXT,
          dispatched_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE student_callback_requests (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          callback_code TEXT UNIQUE NOT NULL,
          student_id INTEGER NOT NULL,
          branch_id INTEGER NOT NULL,
          phone TEXT NOT NULL,
          preferred_time TEXT NOT NULL,
          reason TEXT NOT NULL,
          status TEXT DEFAULT 'Open'
        );
        CREATE TABLE employees (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          emp_code TEXT UNIQUE NOT NULL,
          user_id INTEGER,
          name TEXT NOT NULL,
          designation TEXT NOT NULL,
          branch_id INTEGER NOT NULL,
          bank_account_masked TEXT
        );
        CREATE TABLE payroll_runs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          payroll_code TEXT UNIQUE NOT NULL,
          employee_id INTEGER NOT NULL,
          branch_id INTEGER NOT NULL,
          period_label TEXT NOT NULL,
          basic_salary REAL NOT NULL,
          allowances REAL DEFAULT 0,
          bonuses REAL DEFAULT 0,
          deductions REAL DEFAULT 0,
          leave_deduction REAL DEFAULT 0,
          salary_advance REAL DEFAULT 0,
          net_payable REAL NOT NULL,
          status TEXT DEFAULT 'Pending',
          paid_date TEXT
        );
        CREATE TABLE branch_expenses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          expense_code TEXT UNIQUE NOT NULL,
          branch_id INTEGER NOT NULL,
          category TEXT NOT NULL,
          vendor_name TEXT NOT NULL,
          description TEXT NOT NULL,
          amount REAL NOT NULL,
          expense_date TEXT NOT NULL,
          payment_mode TEXT DEFAULT 'UPI',
          status TEXT DEFAULT 'Pending',
          receipt_name TEXT,
          submitted_by INTEGER NOT NULL
        );
        CREATE TABLE financial_transactions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          txn_code TEXT UNIQUE NOT NULL,
          txn_date TEXT NOT NULL,
          txn_type TEXT NOT NULL,
          branch_id INTEGER NOT NULL,
          party_name TEXT NOT NULL,
          amount REAL NOT NULL,
          payment_mode TEXT NOT NULL,
          reference_no TEXT NOT NULL,
          status TEXT DEFAULT 'Completed',
          created_by INTEGER NOT NULL
        );
        CREATE TABLE ca_details (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          ca_code TEXT UNIQUE NOT NULL,
          user_id INTEGER,
          name TEXT NOT NULL,
          firm_name TEXT NOT NULL,
          reg_number TEXT UNIQUE NOT NULL,
          email TEXT NOT NULL,
          phone TEXT NOT NULL,
          branch_id INTEGER,
          notes TEXT,
          status TEXT NOT NULL DEFAULT 'PENDING',
          requested_by INTEGER NOT NULL,
          reviewed_by INTEGER,
          review_remark TEXT,
          reviewed_at TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE ca_monthly_submissions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          submission_code TEXT UNIQUE NOT NULL,
          ca_id INTEGER NOT NULL,
          branch_id INTEGER,
          period_label TEXT NOT NULL,
          remarks TEXT,
          delivery_status TEXT DEFAULT 'Sent',
          submitted_by INTEGER NOT NULL,
          submitted_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE branch_access_requests (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          request_code TEXT UNIQUE NOT NULL,
          branch_owner_id INTEGER NOT NULL,
          target_branch_id INTEGER NOT NULL,
          reason TEXT,
          status TEXT NOT NULL DEFAULT 'PENDING',
          reviewed_by INTEGER,
          review_remark TEXT,
          reviewed_at TEXT,
          expires_at TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE branch_access_grants (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          branch_owner_id INTEGER NOT NULL,
          branch_id INTEGER NOT NULL,
          request_id INTEGER,
          approved_by INTEGER NOT NULL,
          approved_at TEXT DEFAULT CURRENT_TIMESTAMP,
          expires_at TEXT,
          is_active INTEGER DEFAULT 1,
          UNIQUE(branch_owner_id, branch_id)
        );
        CREATE TABLE approval_requests (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          approval_code TEXT UNIQUE NOT NULL,
          request_type TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id INTEGER NOT NULL,
          branch_id INTEGER,
          title TEXT NOT NULL,
          details TEXT,
          amount REAL,
          status TEXT NOT NULL DEFAULT 'Pending',
          requested_by INTEGER NOT NULL,
          reviewed_by INTEGER,
          remarks TEXT,
          reviewed_at TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE financial_audit_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          log_code TEXT UNIQUE NOT NULL,
          actor_id INTEGER,
          actor_name TEXT NOT NULL,
          actor_role TEXT NOT NULL,
          action TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id TEXT NOT NULL,
          branch_id INTEGER,
          old_values_json TEXT,
          new_values_json TEXT,
          audit_flag TEXT DEFAULT 'Normal',
          attachment_ref TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE notifications (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER,
          target_role TEXT,
          branch_id INTEGER,
          alert_type TEXT NOT NULL,
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          is_read INTEGER DEFAULT 0,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """
    )

    pw_hash = bcrypt.hashpw(b"password123", bcrypt.gensalt()).decode("utf-8")
    cur = conn.cursor()
    cur.executemany(
        "INSERT INTO branches (code, name, city, manager_name) VALUES (?, ?, ?, ?)",
        [
            ("PNQ", "Pune", "Pune", "Neha Kulkarni"),
            ("NSK", "Nashik", "Nashik", "Kavita Shinde"),
            ("BLR", "Bangalore", "Bangalore", "Arjun Shetty"),
        ],
    )
    cur.executemany(
        "INSERT INTO users (user_code, name, email, password_hash, role, primary_branch_id) VALUES (?, ?, ?, ?, ?, ?)",
        [
            ("USR-01", "Soham Deshpande", "admin@apexacademy.edu", pw_hash, "Super Admin", None),
            ("USR-02", "Rajeshwari Patil", "accounts@apexacademy.edu", pw_hash, "Accountant", 1),
            ("USR-03", "Vikramaditya Rao", "owner.pune@apexacademy.edu", pw_hash, "Branch Owner", 1),
            ("USR-04", "CA Arvind Deshpande", "audit.desk@deshpandeca.in", pw_hash, "CA", None),
        ],
    )
    # Accountant assigned to Pune (1) & Nashik (2), NOT Bangalore (3)
    cur.executemany("INSERT INTO user_branches (user_id, branch_id) VALUES (?, ?)", [(2, 1), (2, 2), (3, 1)])
    cur.execute("INSERT INTO courses (course_code, name, duration, tuition_fee) VALUES ('CRS-01', 'Full Stack', '6M', 85000)")
    cur.executemany(
        """INSERT INTO students (student_code, name, email, phone, branch_id, course_id, total_fee, concession, paid_amount, fee_status, enrollment_date)
           VALUES (?, ?, ?, ?, ?, 1, ?, 0, ?, ?, '2026-09-01')""",
        [
            ("STU-1", "Aarav Pune", "a@p.edu", "+919800000001", 1, 85000, 50000, "Partial"),
            ("STU-2", "Sneha Nashik", "s@n.edu", "+919800000002", 2, 110000, 110000, "Paid"),
            ("STU-3", "Rohan Bangalore", "r@b.edu", "+919800000003", 3, 75000, 40000, "Overdue"),
        ],
    )
    cur.executemany(
        "INSERT INTO employees (emp_code, name, designation, branch_id) VALUES (?, ?, 'Trainer', ?)",
        [("EMP-1", "Pune Trainer", 1), ("EMP-2", "Nashik Trainer", 2), ("EMP-3", "BLR Trainer", 3)],
    )
    cur.executemany(
        "INSERT INTO payroll_runs (payroll_code, employee_id, branch_id, period_label, basic_salary, net_payable, status) VALUES (?, ?, ?, 'Nov 2026', ?, ?, 'Paid')",
        [("PAY-1", 1, 1, 50000, 50000), ("PAY-2", 2, 2, 40000, 40000), ("PAY-3", 3, 3, 70000, 70000)],
    )
    cur.executemany(
        "INSERT INTO branch_expenses (expense_code, branch_id, category, vendor_name, description, amount, expense_date, status, submitted_by) VALUES (?, ?, 'Infrastructure', 'Vendor', 'Expense', ?, '2026-11-20', 'Paid', 2)",
        [("EXP-1", 1, 10000), ("EXP-2", 2, 15000), ("EXP-3", 3, 99000)],
    )
    cur.executemany(
        "INSERT INTO financial_transactions (txn_code, txn_date, txn_type, branch_id, party_name, amount, payment_mode, reference_no, created_by) VALUES (?, '2026-11-20', 'Fee', ?, 'Party', ?, 'UPI', ?, 2)",
        [("TXN-1", 1, 50000, "REF-1"), ("TXN-2", 2, 110000, "REF-2"), ("TXN-3", 3, 40000, "REF-3")],
    )
    cur.execute(
        "INSERT INTO reminder_rules (rule_code, trigger_type, trigger_label, action_label, channel, days_offset, description) VALUES ('RULE-1', 'BEFORE_DUE', '3 days before due date', 'WhatsApp Reminder', 'WhatsApp', -3, '3-day notice')"
    )
    cur.execute(
        """INSERT INTO student_installments (student_id, installment_no, label, amount, paid_amount, due_date, status)
           VALUES (1, 1, 'Installment 1 (Pune)', 25000, 0, '2026-12-22', 'Pending'),
                  (3, 1, 'Installment 1 (Bangalore)', 35000, 0, '2026-11-28', 'Overdue')"""
    )
    cur.execute(
        "INSERT INTO ca_details (ca_code, user_id, name, firm_name, reg_number, email, phone, branch_id, status, requested_by) VALUES ('CA-001', 4, 'CA Arvind Deshpande', 'Deshpande & Co', 'FRN-114920W', 'audit.desk@deshpandeca.in', '+919822560900', NULL, 'APPROVED', 2)"
    )
    conn.commit()
    return conn


@pytest.fixture()
def client(monkeypatch):
    conn = _init_sqlite_db()

    def _fetch_all(sql, params=None):
        cur = SqliteCursorWrapper(conn.cursor())
        cur.execute(sql, params)
        return cur.fetchall()

    def _fetch_one(sql, params=None):
        cur = SqliteCursorWrapper(conn.cursor())
        cur.execute(sql, params)
        return cur.fetchone()

    @contextmanager
    def _db_tx():
        cur = SqliteCursorWrapper(conn.cursor())
        try:
            yield conn, cur
            conn.commit()
        except Exception:
            conn.rollback()
            raise

    for mod in (
        db_mod,
        auth_mod,
        auth_routes,
        branches_routes,
        ba_routes,
        ca_routes,
        finance_routes,
        sa_routes,
        reminder_scheduler,
    ):
        if hasattr(mod, "fetch_all"):
            monkeypatch.setattr(mod, "fetch_all", _fetch_all)
        if hasattr(mod, "fetch_one"):
            monkeypatch.setattr(mod, "fetch_one", _fetch_one)
        if hasattr(mod, "db_transaction"):
            monkeypatch.setattr(mod, "db_transaction", _db_tx)

    return TestClient(app)


def _login(client: TestClient, email: str, password: str = "password123") -> str:
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["token"]


def test_ca_blocked_until_approved_and_audit_logged(client):
    acc_token = _login(client, "accounts@apexacademy.edu")
    sa_token = _login(client, "admin@apexacademy.edu")

    # 1. Accountant adds new CA Details -> saved as PENDING
    create_resp = client.post(
        "/api/ca/details",
        headers={"Authorization": f"Bearer {acc_token}"},
        json={
            "name": "CA Priya Kulkarni",
            "firm_name": "Kulkarni & Associates",
            "reg_number": "FRN-998877W",
            "email": "priya.ca@firm.in",
            "phone": "+919823099887",
            "branch_id": 2,
        },
    )
    assert create_resp.status_code == 200, create_resp.text
    ca_detail = create_resp.json()["ca_detail"]
    assert ca_detail["status"] == "PENDING"

    # 2. Pending CA logs in -> blocked (403) on CA submission endpoints
    ca_token = _login(client, "priya.ca@firm.in")
    blocked_list = client.get("/api/ca/submissions", headers={"Authorization": f"Bearer {ca_token}"})
    assert blocked_list.status_code == 403

    blocked_submit = client.post(
        "/api/ca/submissions",
        headers={"Authorization": f"Bearer {ca_token}"},
        json={"period_label": "December 2026"},
    )
    assert blocked_submit.status_code == 403

    # Accountant cannot submit on behalf of a PENDING CA either
    acc_blocked_submit = client.post(
        "/api/ca/submissions",
        headers={"Authorization": f"Bearer {acc_token}"},
        json={"ca_id": ca_detail["id"], "period_label": "December 2026"},
    )
    assert acc_blocked_submit.status_code == 403

    # 3. Super Admin sees 'New CA Details' in Approvals dashboard and approves it
    aprs = client.get(
        "/api/super-admin/approvals?type=New+CA+Details&status=Pending",
        headers={"Authorization": f"Bearer {sa_token}"},
    )
    assert aprs.status_code == 200
    ca_apr = aprs.json()["approvals"][0]

    decide = client.post(
        f"/api/super-admin/approvals/{ca_apr['id']}/decide",
        headers={"Authorization": f"Bearer {sa_token}"},
        json={"decision": "Approved", "remarks": "ICAI membership verified"},
    )
    assert decide.status_code == 200
    assert decide.json()["approval"]["status"] == "Approved"

    # 4. Now CA is APPROVED and can submit monthly CA report
    allowed_submit = client.post(
        "/api/ca/submissions",
        headers={"Authorization": f"Bearer {ca_token}"},
        json={"period_label": "December 2026", "remarks": "Filed GST & TDS"},
    )
    assert allowed_submit.status_code == 200, allowed_submit.text

    # 5. Audit logs contain CREATE_CA_DETAILS, APPROVED_CA_DETAILS, SUBMIT_CA_REPORT
    audits = client.get("/api/audit-logs", headers={"Authorization": f"Bearer {sa_token}"}).json()["audit_logs"]
    actions = [a["action"] for a in audits]
    assert "CREATE_CA_DETAILS" in actions
    assert "APPROVED_CA_DETAILS" in actions
    assert "SUBMIT_CA_REPORT" in actions


def test_accountant_branch_filtering_and_isolation(client):
    acc_token = _login(client, "accounts@apexacademy.edu")

    # Branches list returns ONLY assigned branches (Pune=1, Nashik=2), NOT Bangalore(3)
    branches = client.get("/api/branches", headers={"Authorization": f"Bearer {acc_token}"}).json()["branches"]
    assert [b["name"] for b in branches] == ["Pune", "Nashik"]

    # All Branches aggregates ONLY Pune (50k) + Nashik (110k) = 160k (excludes Bangalore's 40k)
    all_dash = client.get("/api/finance/dashboard", headers={"Authorization": f"Bearer {acc_token}"}).json()
    assert all_dash["kpis"]["total_fees_collected"] == 160000
    assert [b["branch_name"] for b in all_dash["branch_summary"]] == ["Pune", "Nashik"]

    # Specific assigned branch (Pune=1) shows only Pune
    pune_dash = client.get("/api/finance/dashboard?branch_id=1", headers={"Authorization": f"Bearer {acc_token}"}).json()
    assert pune_dash["kpis"]["total_fees_collected"] == 50000

    # Unassigned branch (Bangalore=3) MUST return 403 Forbidden
    blr_dash = client.get("/api/finance/dashboard?branch_id=3", headers={"Authorization": f"Bearer {acc_token}"})
    assert blr_dash.status_code == 403

    # Removed Budget Utilization report returns 404
    budget_rep = client.get("/api/finance/reports?report_type=budget-util", headers={"Authorization": f"Bearer {acc_token}"})
    assert budget_rep.status_code == 404

    # Reminders endpoint returns rules/logs/callbacks without consent fields
    rem = client.get("/api/finance/reminders", headers={"Authorization": f"Bearer {acc_token}"}).json()
    assert "consent" not in rem


def test_branch_owner_cross_branch_blocked_until_approved(client):
    owner_token = _login(client, "owner.pune@apexacademy.edu")
    sa_token = _login(client, "admin@apexacademy.edu")

    # 1. Default Finance Overview returns own branch (Pune=1), read-only
    own_dash = client.get("/api/finance/dashboard", headers={"Authorization": f"Bearer {owner_token}"})
    assert own_dash.status_code == 200
    assert own_dash.json()["read_only"] is True
    assert own_dash.json()["branch_ids"] == [1]

    # Branch Owner cannot mutate financial records
    write_attempt = client.post(
        "/api/finance/expenses",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={
            "branch_id": 1,
            "category": "Utilities",
            "vendor": "Test",
            "description": "Test",
            "amount": 1000,
            "date": "2026-12-19",
        },
    )
    assert write_attempt.status_code == 403

    # 2. Selecting another branch (Nashik=2) before approval -> 403 Forbidden
    denied = client.get("/api/finance/dashboard?branch_id=2", headers={"Authorization": f"Bearer {owner_token}"})
    assert denied.status_code == 403

    # 3. Request cross-branch access -> PENDING
    req_resp = client.post(
        "/api/branch-access/requests",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"target_branch_id": 2, "reason": "Quarterly branch audit review"},
    )
    assert req_resp.status_code == 200
    assert req_resp.json()["status"] == "PENDING"

    # Still blocked while PENDING
    pending_denied = client.get("/api/finance/dashboard?branch_id=2", headers={"Authorization": f"Bearer {owner_token}"})
    assert pending_denied.status_code == 403
    assert pending_denied.json()["detail"]["request_status"] == "PENDING"

    # 4. Super Admin rejects Nashik -> stays blocked
    aprs = client.get(
        "/api/super-admin/approvals?type=Branch+Access+Request&status=Pending",
        headers={"Authorization": f"Bearer {sa_token}"},
    ).json()["approvals"]
    nashik_apr = aprs[0]
    client.post(
        f"/api/super-admin/approvals/{nashik_apr['id']}/decide",
        headers={"Authorization": f"Bearer {sa_token}"},
        json={"decision": "Rejected", "remarks": "Not authorized for Nashik"},
    )
    rejected_denied = client.get("/api/finance/dashboard?branch_id=2", headers={"Authorization": f"Bearer {owner_token}"})
    assert rejected_denied.status_code == 403
    assert rejected_denied.json()["detail"]["request_status"] == "REJECTED"

    # 5. Branch Owner requests Bangalore (3) -> Super Admin approves -> access granted!
    client.post(
        "/api/branch-access/requests",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"target_branch_id": 3, "reason": "Bangalore expansion sync"},
    )
    blr_aprs = client.get(
        "/api/super-admin/approvals?type=Branch+Access+Request&status=Pending",
        headers={"Authorization": f"Bearer {sa_token}"},
    ).json()["approvals"]
    client.post(
        f"/api/super-admin/approvals/{blr_aprs[0]['id']}/decide",
        headers={"Authorization": f"Bearer {sa_token}"},
        json={"decision": "Approved", "remarks": "Approved for Q4 review"},
    )

    granted_dash = client.get("/api/finance/dashboard?branch_id=3", headers={"Authorization": f"Bearer {owner_token}"})
    assert granted_dash.status_code == 200
    assert granted_dash.json()["branch_ids"] == [3]
    assert granted_dash.json()["kpis"]["total_fees_collected"] == 40000


def test_bulk_due_date_whatsapp_and_branch_isolation(client):
    acc_token = _login(client, "accounts@apexacademy.edu")

    # 1. Accountant sees ONLY Pune due installment, NOT Bangalore overdue installment
    cand_resp = client.get(
        "/api/finance/reminders/due-candidates?scope=all_due",
        headers={"Authorization": f"Bearer {acc_token}"},
    )
    assert cand_resp.status_code == 200
    cands = cand_resp.json()["candidates"]
    assert len(cands) == 1
    assert cands[0]["branch_name"] == "Pune"
    assert cands[0]["student_name"] == "Aarav Pune"

    # Unassigned branch_id=3 blocked with 403
    denied_cand = client.get(
        "/api/finance/reminders/due-candidates?branch_id=3",
        headers={"Authorization": f"Bearer {acc_token}"},
    )
    assert denied_cand.status_code == 403

    # 2. Bulk send routing to a particular test number in sandbox mode writes MySQL/SQLite log & audit trail
    bulk_resp = client.post(
        "/api/finance/reminders/send-bulk",
        headers={"Authorization": f"Bearer {acc_token}"},
        json={
            "scope": "all_due",
            "override_phone": "+918830650253",
            "provider": "sandbox",
        },
    )
    assert bulk_resp.status_code == 200
    body = bulk_resp.json()
    assert body["matched"] == 1
    assert body["sent"] == 1
    assert body["failed"] == 0
    assert body["overriddenRecipient"] == "+918830650253"
    assert body["results"][0]["recipient"] == "+918830650253"

    # Confirm dispatch log and audit entry were persisted
    logs = client.get("/api/finance/reminders", headers={"Authorization": f"Bearer {acc_token}"}).json()["logs"]
    assert any(l["recipient"] == "+918830650253" for l in logs)

    sa_token = _login(client, "admin@apexacademy.edu")
    audits = client.get("/api/audit-logs", headers={"Authorization": f"Bearer {sa_token}"}).json()["audit_logs"]
    assert any(a["action"] == "BULK_WHATSAPP_REMINDERS" for a in audits)
