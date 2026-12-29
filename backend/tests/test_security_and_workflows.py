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
import backend.routes.branch_owner_routes as bo_routes
import backend.routes.branches_routes as branches_routes
import backend.routes.ca_routes as ca_routes
import backend.routes.finance_routes as finance_routes
import backend.routes.industry_routes as industry_routes
import backend.routes.student_portal_routes as sp_routes
import backend.routes.students_routes as students_routes
import backend.routes.super_admin_routes as sa_routes
import backend.routes.trainer_routes as trainer_routes
import backend.routes.upload_export_routes as ue_routes
import backend.services.reminder_scheduler as reminder_scheduler
from backend.main import app


def _translate_sql(sql: str) -> str:
    s = sql.replace("%s", "?")
    s = re.sub(r"INSERT\s+IGNORE\s+INTO", "INSERT OR IGNORE INTO", s, flags=re.IGNORECASE)
    s = re.sub(r"GREATEST\(([^,]+),\s*([^)]+)\)", r"MAX(\1, \2)", s, flags=re.IGNORECASE)
    s = re.sub(r"NOW\(\)", "CURRENT_TIMESTAMP", s, flags=re.IGNORECASE)
    s = re.sub(r"CURDATE\(\)", "DATE('now')", s, flags=re.IGNORECASE)
    s = re.sub(r"DATE_FORMAT\(([^,]+),\s*'%%?Y-%%?m'\)", r"strftime('%Y-%m', \1)", s, flags=re.IGNORECASE)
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
          email TEXT,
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
          is_active INTEGER DEFAULT 1,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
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
          exam_fee REAL DEFAULT 0,
          total_fee REAL GENERATED ALWAYS AS (tuition_fee + lab_fee + exam_fee) STORED,
          is_active INTEGER NOT NULL DEFAULT 1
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
          status TEXT DEFAULT 'Open',
          resolved_by INTEGER,
          resolved_at TEXT
        );
        CREATE TABLE employees (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          emp_code TEXT UNIQUE NOT NULL,
          user_id INTEGER,
          name TEXT NOT NULL,
          designation TEXT NOT NULL,
          branch_id INTEGER NOT NULL,
          bank_account_masked TEXT,
          is_active INTEGER NOT NULL DEFAULT 1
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
        CREATE TABLE batches (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          batch_code TEXT UNIQUE NOT NULL,
          branch_id INTEGER NOT NULL,
          course_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          trainer_id INTEGER,
          capacity INTEGER DEFAULT 30,
          schedule_time TEXT,
          start_date TEXT,
          end_date TEXT,
          status TEXT DEFAULT 'Running',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE syllabus_modules (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          module_code TEXT UNIQUE NOT NULL,
          branch_id INTEGER,
          course_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          topics TEXT,
          hours REAL DEFAULT 4.0,
          completion_pct INTEGER DEFAULT 0,
          status TEXT DEFAULT 'Pending',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE lessons (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          lesson_code TEXT UNIQUE NOT NULL,
          branch_id INTEGER NOT NULL,
          batch_id INTEGER NOT NULL,
          trainer_id INTEGER,
          title TEXT NOT NULL,
          lesson_date TEXT,
          duration_mins INTEGER DEFAULT 90,
          resource_url TEXT,
          notes TEXT,
          status TEXT DEFAULT 'Planned',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE student_documents (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          doc_code TEXT UNIQUE NOT NULL,
          branch_id INTEGER NOT NULL,
          student_id INTEGER NOT NULL,
          document_type TEXT NOT NULL,
          file_name TEXT NOT NULL,
          file_path TEXT,
          uploaded_on TEXT NOT NULL,
          status TEXT DEFAULT 'Pending',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE student_transfers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          reference TEXT UNIQUE NOT NULL,
          branch_id INTEGER NOT NULL,
          student_id INTEGER NOT NULL,
          to_branch TEXT NOT NULL,
          reason TEXT,
          requested_on TEXT NOT NULL,
          status TEXT DEFAULT 'Pending',
          reviewed_by INTEGER,
          review_remark TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE trainer_allocations (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          branch_id INTEGER NOT NULL,
          trainer_id INTEGER NOT NULL,
          batch_id INTEGER NOT NULL,
          hours_per_week INTEGER DEFAULT 12,
          from_date TEXT,
          to_date TEXT,
          status TEXT DEFAULT 'Active',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE attendance_records (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          branch_id INTEGER NOT NULL,
          batch_id INTEGER,
          student_id INTEGER NOT NULL,
          class_date TEXT NOT NULL,
          status TEXT DEFAULT 'Present',
          marked_by INTEGER,
          remarks TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE leave_requests (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          leave_code TEXT UNIQUE NOT NULL,
          user_id INTEGER,
          student_id INTEGER,
          branch_id INTEGER NOT NULL,
          role_type TEXT DEFAULT 'Student',
          leave_type TEXT DEFAULT 'Medical',
          from_date TEXT NOT NULL,
          to_date TEXT NOT NULL,
          reason TEXT NOT NULL,
          status TEXT DEFAULT 'Pending',
          reviewed_by INTEGER,
          remarks TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE assignments (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          reference TEXT UNIQUE NOT NULL,
          branch_id INTEGER NOT NULL,
          batch_id INTEGER,
          trainer_id INTEGER,
          title TEXT NOT NULL,
          description TEXT,
          assigned_on TEXT NOT NULL,
          due_date TEXT NOT NULL,
          max_marks INTEGER DEFAULT 100,
          status TEXT DEFAULT 'Active',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE assignment_submissions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          assignment_id INTEGER NOT NULL,
          student_id INTEGER NOT NULL,
          submission_url TEXT,
          notes TEXT,
          file_path TEXT,
          marks_obtained INTEGER,
          feedback TEXT,
          graded_by INTEGER,
          status TEXT DEFAULT 'Submitted',
          submitted_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE assessments (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          reference TEXT UNIQUE NOT NULL,
          branch_id INTEGER NOT NULL,
          batch_id INTEGER,
          title TEXT NOT NULL,
          assessment_type TEXT DEFAULT 'Online Test',
          assessment_date TEXT NOT NULL,
          max_score INTEGER DEFAULT 100,
          status TEXT DEFAULT 'Scheduled',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE assessment_results (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          assessment_id INTEGER NOT NULL,
          student_id INTEGER NOT NULL,
          score_obtained REAL DEFAULT 0,
          remarks TEXT,
          evaluated_by INTEGER,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE projects (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          reference TEXT UNIQUE NOT NULL,
          branch_id INTEGER NOT NULL,
          batch_id INTEGER,
          student_id INTEGER,
          title TEXT NOT NULL,
          description TEXT,
          repo_url TEXT,
          due_date TEXT,
          mentor_comment TEXT,
          status TEXT DEFAULT 'In Progress',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE project_tasks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          project_id INTEGER NOT NULL,
          student_id INTEGER,
          title TEXT NOT NULL,
          milestone TEXT,
          pr_url TEXT,
          due_date TEXT,
          status TEXT DEFAULT 'Todo',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE student_challenges (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          challenge_code TEXT UNIQUE NOT NULL,
          challenge_type TEXT DEFAULT 'coding',
          title TEXT NOT NULL,
          category TEXT DEFAULT 'Full Stack',
          difficulty TEXT DEFAULT 'Medium',
          description TEXT,
          max_score INTEGER DEFAULT 100,
          is_active INTEGER DEFAULT 1,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE student_challenge_submissions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          challenge_id INTEGER NOT NULL,
          student_id INTEGER NOT NULL,
          language TEXT,
          solution_text TEXT,
          score INTEGER DEFAULT 0,
          status TEXT DEFAULT 'Submitted',
          submitted_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE certificates (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          certificate_code TEXT UNIQUE NOT NULL,
          student_id INTEGER NOT NULL,
          course_id INTEGER NOT NULL,
          branch_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          issued_on TEXT NOT NULL,
          file_path TEXT,
          status TEXT DEFAULT 'Issued',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE trainer_claims (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          claim_code TEXT UNIQUE NOT NULL,
          trainer_id INTEGER,
          user_id INTEGER,
          branch_id INTEGER NOT NULL,
          batch_name TEXT,
          title TEXT NOT NULL,
          claim_date TEXT NOT NULL,
          amount REAL NOT NULL,
          status TEXT DEFAULT 'Pending',
          reviewed_by INTEGER,
          remarks TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE classrooms (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          branch_id INTEGER NOT NULL,
          code TEXT NOT NULL,
          name TEXT NOT NULL,
          floor TEXT,
          capacity INTEGER DEFAULT 30,
          projector TEXT DEFAULT 'Yes',
          status TEXT DEFAULT 'Available',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE labs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          branch_id INTEGER NOT NULL,
          code TEXT NOT NULL,
          name TEXT NOT NULL,
          systems_count INTEGER DEFAULT 30,
          faulty_count INTEGER DEFAULT 0,
          software TEXT,
          status TEXT DEFAULT 'Available',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE equipment (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          branch_id INTEGER NOT NULL,
          code TEXT NOT NULL,
          name TEXT NOT NULL,
          equipment_type TEXT NOT NULL,
          quantity INTEGER DEFAULT 1,
          location TEXT,
          purchased_on TEXT,
          status TEXT DEFAULT 'Working',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE resource_allocations (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          branch_id INTEGER NOT NULL,
          resource_type TEXT NOT NULL,
          resource_name TEXT NOT NULL,
          batch_id INTEGER,
          allocation_date TEXT NOT NULL,
          from_time TEXT NOT NULL,
          to_time TEXT NOT NULL,
          status TEXT DEFAULT 'Allocated',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE timetable_slots (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          branch_id INTEGER NOT NULL,
          class_date TEXT NOT NULL,
          from_time TEXT NOT NULL,
          to_time TEXT NOT NULL,
          batch_id INTEGER,
          trainer_id INTEGER,
          room_name TEXT,
          subject TEXT NOT NULL,
          status TEXT DEFAULT 'Scheduled',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE branch_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          branch_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          event_date TEXT NOT NULL,
          start_time TEXT,
          venue TEXT,
          status TEXT DEFAULT 'Upcoming',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE branch_audits (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          branch_id INTEGER NOT NULL,
          reference TEXT UNIQUE NOT NULL,
          audit_type TEXT NOT NULL,
          inspector TEXT NOT NULL,
          audit_date TEXT NOT NULL,
          next_due TEXT,
          findings TEXT,
          status TEXT DEFAULT 'Cleared',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE companies (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          company_code TEXT UNIQUE NOT NULL,
          user_id INTEGER UNIQUE,
          name TEXT NOT NULL,
          sector TEXT,
          city TEXT,
          hr_name TEXT,
          hr_email TEXT,
          hr_phone TEXT,
          website TEXT,
          about TEXT,
          status TEXT DEFAULT 'Active',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE job_opportunities (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          opp_code TEXT UNIQUE NOT NULL,
          company_id INTEGER NOT NULL,
          branch_id INTEGER,
          title TEXT NOT NULL,
          kind TEXT DEFAULT 'Full-Time',
          work_mode TEXT DEFAULT 'Hybrid',
          location TEXT DEFAULT 'Pune',
          compensation TEXT NOT NULL,
          required_skills_json TEXT,
          openings_count INTEGER DEFAULT 1,
          deadline TEXT,
          status TEXT DEFAULT 'Open',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE job_applications (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          opportunity_id INTEGER NOT NULL,
          student_id INTEGER NOT NULL,
          resume_url TEXT,
          cover_note TEXT,
          trainer_endorsed INTEGER DEFAULT 0,
          status TEXT DEFAULT 'Applied',
          applied_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE interviews (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          application_id INTEGER NOT NULL,
          student_id INTEGER NOT NULL,
          company_id INTEGER NOT NULL,
          round_name TEXT DEFAULT 'Technical Round',
          scheduled_date TEXT NOT NULL,
          scheduled_time TEXT,
          mode TEXT DEFAULT 'Online',
          meeting_link TEXT,
          feedback TEXT,
          status TEXT DEFAULT 'Scheduled',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE job_offers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          offer_code TEXT UNIQUE NOT NULL,
          application_id INTEGER,
          opportunity_id INTEGER,
          company_id INTEGER NOT NULL,
          student_id INTEGER NOT NULL,
          branch_id INTEGER,
          role_title TEXT NOT NULL,
          offer_type TEXT DEFAULT 'Full-Time',
          compensation TEXT NOT NULL,
          joining_date TEXT,
          location TEXT,
          notes TEXT,
          status TEXT DEFAULT 'Offered',
          released_on TEXT NOT NULL,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE corporate_invoices (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          invoice_code TEXT UNIQUE NOT NULL,
          company_id INTEGER NOT NULL,
          branch_id INTEGER NOT NULL,
          program_title TEXT NOT NULL,
          invoice_date TEXT NOT NULL,
          due_date TEXT NOT NULL,
          amount REAL NOT NULL,
          payment_mode TEXT,
          status TEXT DEFAULT 'Pending',
          paid_at TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE internship_diaries (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          student_id INTEGER NOT NULL,
          company_id INTEGER,
          branch_id INTEGER NOT NULL,
          organization TEXT DEFAULT 'Streamline Tech Labs',
          entry_date TEXT NOT NULL,
          title TEXT NOT NULL,
          activity TEXT NOT NULL,
          hours REAL DEFAULT 6.0,
          learning TEXT,
          evidence_path TEXT,
          status TEXT DEFAULT 'Pending',
          mentor_comment TEXT,
          verified_by INTEGER,
          verified_at TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE diary_college_shares (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          share_code TEXT UNIQUE NOT NULL,
          student_id INTEGER NOT NULL,
          college_name TEXT NOT NULL,
          staff_name TEXT NOT NULL,
          staff_email TEXT NOT NULL,
          entry_ids_json TEXT NOT NULL,
          notes TEXT,
          shared_by TEXT NOT NULL,
          shared_on TEXT NOT NULL,
          status TEXT DEFAULT 'Sent',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE announcements (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          reference TEXT UNIQUE NOT NULL,
          branch_id INTEGER,
          title TEXT NOT NULL,
          category TEXT DEFAULT 'General',
          audience TEXT DEFAULT 'All',
          message TEXT NOT NULL,
          pinned INTEGER DEFAULT 0,
          posted_by TEXT NOT NULL,
          posted_on TEXT NOT NULL,
          expires_on TEXT,
          status TEXT DEFAULT 'Active',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE support_queries (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          reference TEXT UNIQUE NOT NULL,
          user_id INTEGER,
          student_id INTEGER,
          branch_id INTEGER,
          requester_role TEXT DEFAULT 'Student',
          category TEXT DEFAULT 'Academic',
          priority TEXT DEFAULT 'Medium',
          subject TEXT NOT NULL,
          message TEXT NOT NULL,
          channel TEXT DEFAULT 'Portal',
          response TEXT,
          responded_by TEXT,
          status TEXT DEFAULT 'Open',
          raised_on TEXT NOT NULL,
          responded_at TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE uploaded_files (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          file_code TEXT UNIQUE NOT NULL,
          uploaded_by INTEGER,
          entity_type TEXT DEFAULT 'general',
          entity_id TEXT,
          original_name TEXT NOT NULL,
          stored_name TEXT UNIQUE NOT NULL,
          content_type TEXT,
          size_bytes INTEGER DEFAULT 0,
          storage_path TEXT NOT NULL,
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
            ("USR-05", "Siddharth Gokhale", "trainer@apexacademy.edu", pw_hash, "Trainer", 1),
            ("USR-06", "Aarav Pune", "a@p.edu", pw_hash, "Student", 1),
            ("USR-09", "TechNova HR", "hr@technova.com", pw_hash, "Company", None),
        ],
    )
    # Accountant assigned to Pune (1) & Nashik (2), NOT Bangalore (3)
    cur.executemany("INSERT INTO user_branches (user_id, branch_id) VALUES (?, ?)", [(2, 1), (2, 2), (3, 1), (5, 1), (6, 1)])
    cur.execute("INSERT INTO courses (course_code, name, duration, tuition_fee) VALUES ('CRS-01', 'Full Stack', '6M', 85000)")
    cur.executemany(
        """INSERT INTO students (student_code, user_id, name, email, phone, branch_id, course_id, total_fee, concession, paid_amount, fee_status, enrollment_date)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, 0, ?, ?, '2026-09-01')""",
        [
            ("STU-1", 6, "Aarav Pune", "a@p.edu", "+919800000001", 1, 85000, 50000, "Partial"),
            ("STU-2", None, "Sneha Nashik", "s@n.edu", "+919800000002", 2, 110000, 110000, "Paid"),
            ("STU-3", None, "Rohan Bangalore", "r@b.edu", "+919800000003", 3, 75000, 40000, "Overdue"),
        ],
    )
    cur.executemany(
        "INSERT INTO employees (emp_code, user_id, name, designation, branch_id) VALUES (?, ?, ?, 'Trainer', ?)",
        [("EMP-1", 5, "Pune Trainer", 1), ("EMP-2", None, "Nashik Trainer", 2), ("EMP-3", None, "BLR Trainer", 3)],
    )
    cur.execute("INSERT INTO batches (batch_code, branch_id, course_id, name, trainer_id) VALUES ('BAT-1', 1, 1, 'FSP-Morning', 1)")
    cur.execute("INSERT INTO assignments (reference, branch_id, batch_id, trainer_id, title, assigned_on, due_date, max_marks) VALUES ('ASG-1', 1, 1, 1, 'Build FastAPI API', '2026-12-01', '2026-12-30', 100)")
    cur.execute("INSERT INTO companies (company_code, user_id, name, hr_email) VALUES ('CMP-1', 7, 'TechNova', 'hr@technova.com')")
    cur.execute("INSERT INTO corporate_invoices (invoice_code, company_id, branch_id, program_title, invoice_date, due_date, amount, status) VALUES ('CINV-1', 1, 1, 'Hiring Cohort', '2026-12-01', '2026-12-30', 50000, 'Pending')")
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
def client(monkeypatch, tmp_path):
    conn = _init_sqlite_db()
    monkeypatch.setattr(ue_routes, "UPLOAD_DIR", tmp_path)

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
        bo_routes,
        ca_routes,
        finance_routes,
        industry_routes,
        sa_routes,
        sp_routes,
        students_routes,
        trainer_routes,
        ue_routes,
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


def test_registration_rbac_and_uploads_exports(client):
    # 1. Public registration provisions User + Student profile cleanly
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Meera Joshi",
            "email": "meera@student.in",
            "password": "password123",
            "role": "Student",
            "branch": "Pune",
            "phone": "+919900112233",
        },
    )
    assert reg.status_code == 200, reg.text
    meera_token = reg.json()["token"]
    assert client.get("/api/students/me", headers={"Authorization": f"Bearer {meera_token}"}).status_code == 200
    assert client.get("/api/finance/dashboard", headers={"Authorization": f"Bearer {meera_token}"}).status_code == 403

    # 2. Accountant file upload + XLSX / PDF / CSV exports & PDF receipt download
    acc_token = _login(client, "accounts@apexacademy.edu")
    up = client.post(
        "/api/uploads?entity_type=expense&entity_id=EXP-01",
        headers={"Authorization": f"Bearer {acc_token}"},
        files={"file": ("bill.pdf", b"%PDF-1.4\n%test bill", "application/pdf")},
    )
    assert up.status_code == 200, up.text
    stored_name = up.json()["stored_name"]
    assert client.get(f"/api/uploads/{stored_name}").status_code == 200

    xlsx_resp = client.get("/api/finance/export/transactions?format=xlsx", headers={"Authorization": f"Bearer {acc_token}"})
    assert xlsx_resp.status_code == 200
    assert xlsx_resp.content[:2] == b"PK"

    pdf_resp = client.get("/api/finance/export/financial?format=pdf", headers={"Authorization": f"Bearer {acc_token}"})
    assert pdf_resp.status_code == 200
    assert pdf_resp.content.startswith(b"%PDF-1.4")


def test_student_trainer_industry_workflows(client):
    stu_token = _login(client, "a@p.edu")
    tr_token = _login(client, "trainer@apexacademy.edu")
    co_token = _login(client, "hr@technova.com")
    sa_token = _login(client, "admin@apexacademy.edu")

    # 1. Student QR payment + PDF receipt download + leave + assignment submission + internship diary
    pay = client.post(
        "/api/students/me/fees/payments",
        headers={"Authorization": f"Bearer {stu_token}"},
        json={"installmentId": 1, "amount": 1.0, "method": "UPI", "upiRef": "UTR9988776655"},
    )
    assert pay.status_code == 200, pay.text
    receipt_no = pay.json()["receipt_no"]
    rcp_pdf = client.get(f"/api/finance/receipts/{receipt_no}/pdf", headers={"Authorization": f"Bearer {stu_token}"})
    assert rcp_pdf.status_code == 200
    assert rcp_pdf.content.startswith(b"%PDF-1.4")

    leave = client.post(
        "/api/attendance/leaves",
        headers={"Authorization": f"Bearer {stu_token}"},
        json={"leave_type": "Medical", "from_date": "2026-12-27", "to_date": "2026-12-28", "reason": "Fever"},
    )
    assert leave.status_code == 200, leave.text

    sub = client.post(
        "/api/assignments/1/submit",
        headers={"Authorization": f"Bearer {stu_token}"},
        json={"submission_url": "https://github.com/student/api", "notes": "Completed"},
    )
    assert sub.status_code == 200, sub.text

    diary = client.post(
        "/api/internship/diary",
        headers={"Authorization": f"Bearer {stu_token}"},
        json={"entry_date": "2026-12-26", "title": "API Testing", "activity": "Wrote FastAPI tests", "hours": 6},
    )
    assert diary.status_code == 200, diary.text

    # 2. Trainer grades assignment, verifies diary, marks attendance, submits claim -> Super Admin approves
    grade = client.post(
        f"/api/trainer/assignments/submissions/{sub.json()['submission_id']}/grade",
        headers={"Authorization": f"Bearer {tr_token}"},
        json={"marks_obtained": 95, "feedback": "Clean code"},
    )
    assert grade.status_code == 200, grade.text

    verify_d = client.patch(
        f"/api/trainer/internships/diary/{diary.json()['id']}/review",
        headers={"Authorization": f"Bearer {tr_token}"},
        json={"status": "Verified", "mentor_comment": "Verified"},
    )
    assert verify_d.status_code == 200, verify_d.text

    claim = client.post(
        "/api/trainer/claims",
        headers={"Authorization": f"Bearer {tr_token}"},
        json={"batch_name": "FSP-Morning", "title": "Lab Hardware", "amount": 2500},
    )
    assert claim.status_code == 200, claim.text

    pending = client.get("/api/super-admin/approvals?status=Pending", headers={"Authorization": f"Bearer {sa_token}"}).json()["approvals"]
    for apr in pending:
        dec = client.post(
            f"/api/super-admin/approvals/{apr['id']}/decide",
            headers={"Authorization": f"Bearer {sa_token}"},
            json={"decision": "Approved", "remarks": "Verified"},
        )
        assert dec.status_code == 200, dec.text

    # 3. Industry posts job, Student applies, Industry releases offer & pays corporate invoice
    job = client.post(
        "/api/industry/opportunities",
        headers={"Authorization": f"Bearer {co_token}"},
        json={"title": "Backend Intern", "kind": "Internship", "location": "Pune", "compensation": "₹20,000/mo"},
    )
    assert job.status_code == 200, job.text
    opp_id = job.json()["id"]

    app_resp = client.post(
        "/api/students/me/industry/apply",
        headers={"Authorization": f"Bearer {stu_token}"},
        json={"opportunity_id": opp_id, "cover_note": "Strong Python + MySQL skills"},
    )
    assert app_resp.status_code == 200, app_resp.text

    offer = client.post(
        "/api/industry/offers",
        headers={"Authorization": f"Bearer {co_token}"},
        json={"student_id": 1, "opportunity_id": opp_id, "role_title": "Backend Intern", "compensation": "₹20,000/mo"},
    )
    assert offer.status_code == 200, offer.text

    inv_pay = client.post("/api/industry/invoices/1/pay", headers={"Authorization": f"Bearer {co_token}"})
    assert inv_pay.status_code == 200, inv_pay.text
    assert inv_pay.json()["status"] == "Paid"


def test_branch_owner_and_super_admin_operations(client):
    owner_token = _login(client, "owner.pune@apexacademy.edu")
    sa_token = _login(client, "admin@apexacademy.edu")

    # Branch Owner operations scoped cleanly
    dash = client.get("/api/v1/dashboard", headers={"Authorization": f"Bearer {owner_token}"})
    assert dash.status_code == 200, dash.text
    assert dash.json()["branch_ids"] == [1]

    cls = client.post(
        "/api/v1/classrooms",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"name": "Hall B", "floor": "2nd Floor", "capacity": 45},
    )
    assert cls.status_code == 200, cls.text
    assert client.get("/api/v1/classrooms?branch_id=2", headers={"Authorization": f"Bearer {owner_token}"}).status_code == 403

    # Super Admin dashboard, user creation & branch overview
    sa_dash = client.get("/api/super-admin/dashboard", headers={"Authorization": f"Bearer {sa_token}"})
    assert sa_dash.status_code == 200, sa_dash.text
    assert sa_dash.json()["overview"]["total_branches"] == 3

    new_u = client.post(
        "/api/super-admin/users",
        headers={"Authorization": f"Bearer {sa_token}"},
        json={"name": "Kiran BLR", "email": "kiran.blr@apexacademy.edu", "password": "password123", "role": "Trainer", "branch_id": 3},
    )
    assert new_u.status_code == 200, new_u.text
    assert len(client.get("/api/super-admin/users", headers={"Authorization": f"Bearer {sa_token}"}).json()["users"]) >= 8
