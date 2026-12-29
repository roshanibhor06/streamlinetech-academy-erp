import bcrypt
from backend.db import db_transaction, fetch_one
from backend.migrate import run_migrations


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def run_seed():
    run_migrations()
    existing = fetch_one("SELECT COUNT(*) AS cnt FROM branches")
    if existing and existing["cnt"] > 0:
        unified_res = seed_unified_modules()
        return {"seeded": False, "message": "Core already seeded.", **unified_res}

    pw_hash = hash_password("password123")

    with db_transaction() as (_conn, cur):
        # 1. Branches: Pune, Nashik, Bangalore
        cur.execute(
            """
            INSERT INTO branches (code, name, city, manager_name, address, phone, email) VALUES
            ('PNQ', 'Pune', 'Pune', 'Neha Kulkarni', 'FC Road, Shivajinagar, Pune', '+91 20 4000 1001', 'pune@streamlinetech.edu'),
            ('NSK', 'Nashik', 'Nashik', 'Kavita Shinde', 'College Road, Nashik', '+91 253 400 3003', 'nashik@streamlinetech.edu'),
            ('BLR', 'Bangalore', 'Bangalore', 'Arjun Shetty', 'Indiranagar, Bangalore', '+91 80 4123 7700', 'bangalore@streamlinetech.edu')
            """
        )
        cur.execute("SELECT id, name FROM branches")
        b_map = {r["name"]: r["id"] for r in cur.fetchall()}

        # 2. Users (Super Admin, Accountant assigned to Pune & Nashik, Branch Owners, Student, Trainer, CA)
        cur.executemany(
            """
            INSERT INTO users (user_code, name, email, password_hash, role, primary_branch_id, auth_provider, two_factor_enabled)
            VALUES (%s, %s, %s, %s, %s, %s, 'Email', 0)
            """,
            [
                ("USR-01", "Soham Deshpande", "admin@apexacademy.edu", pw_hash, "Super Admin", None),
                ("USR-02", "Rajeshwari Patil", "accounts@apexacademy.edu", pw_hash, "Accountant", b_map["Pune"]),
                ("USR-03", "Vikramaditya Rao", "owner.pune@apexacademy.edu", pw_hash, "Branch Owner", b_map["Pune"]),
                ("USR-04", "Aarav Kulkarni", "aarav.kulkarni@academy.edu", pw_hash, "Student", b_map["Pune"]),
                ("USR-05", "Prof. Siddharth Gokhale", "siddharth.trainer@apexacademy.edu", pw_hash, "Trainer", b_map["Pune"]),
                ("USR-06", "CA Arvind Deshpande", "audit.desk@deshpandeca.in", pw_hash, "CA", None),
                ("USR-07", "CA Meera Joshi (Pending)", "pending.ca@firm.in", pw_hash, "CA", None),
                ("USR-08", "Kavita Shinde", "owner.nashik@apexacademy.edu", pw_hash, "Branch Owner", b_map["Nashik"]),
            ],
        )
        cur.execute("SELECT id, user_code FROM users")
        u_map = {r["user_code"]: r["id"] for r in cur.fetchall()}

        # Accountant assigned to all 3 branches: Pune, Nashik, Bangalore
        cur.executemany(
            "INSERT INTO user_branches (user_id, branch_id) VALUES (%s, %s)",
            [
                (u_map["USR-02"], b_map["Pune"]),
                (u_map["USR-02"], b_map["Nashik"]),
                (u_map["USR-02"], b_map["Bangalore"]),
                (u_map["USR-03"], b_map["Pune"]),
                (u_map["USR-08"], b_map["Nashik"]),
            ],
        )

        # 3. Courses
        cur.executemany(
            """
            INSERT INTO courses (course_code, name, duration, tuition_fee, lab_fee, exam_fee)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            [
                ("CRS-01", "Full Stack Web Development", "6 Months", 70000, 10000, 5000),
                ("CRS-02", "Data Science & AI", "8 Months", 90000, 15000, 5000),
                ("CRS-03", "Cloud & DevOps Engineering", "5 Months", 60000, 12000, 3000),
                ("CRS-04", "UI/UX Product Design", "4 Months", 48000, 8000, 4000),
            ],
        )
        cur.execute("SELECT id, name FROM courses")
        c_map = {r["name"]: r["id"] for r in cur.fetchall()}

        # 4. Students & Installments across Pune, Nashik, Bangalore
        students_data = [
            ("STU-2026-001", u_map["USR-04"], "Aarav Kulkarni", "aarav.kulkarni@academy.edu", "+91 98230 11223", "Pune", "Full Stack Web Development", 85000, 5000, 55000, "Partial"),
            ("STU-2026-002", None, "Sneha Deshmukh", "sneha.deshmukh@academy.edu", "+91 98190 44556", "Nashik", "Data Science & AI", 110000, 0, 110000, "Paid"),
            ("STU-2026-003", None, "Rohan Nair", "rohan.nair@academy.edu", "+91 97400 77889", "Bangalore", "Cloud & DevOps Engineering", 75000, 0, 40000, "Overdue"),
            ("STU-2026-004", None, "Priya Sharma", "priya.sharma@academy.edu", "+91 98220 33441", "Pune", "UI/UX Product Design", 60000, 3000, 30000, "Partial"),
            ("STU-2026-005", None, "Vikram Joshi", "vikram.joshi@academy.edu", "+91 99201 55667", "Nashik", "Data Science & AI", 110000, 10000, 45000, "Overdue"),
            ("STU-2026-006", None, "Ananya Verma", "ananya.verma@academy.edu", "+91 96111 99002", "Bangalore", "Full Stack Web Development", 85000, 0, 0, "Pending"),
        ]
        stu_map = {}
        for scode, uid, name, email, phone, bname, cname, total, conc, paid, status in students_data:
            cur.execute(
                """
                INSERT INTO students (student_code, user_id, name, email, phone, branch_id, course_id, total_fee, concession, paid_amount, fee_status, enrollment_date)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, '2026-09-01')
                """,
                (scode, uid, name, email, phone, b_map[bname], c_map[cname], total, conc, paid, status),
            )
            stu_map[scode] = cur.lastrowid

        cur.executemany(
            """
            INSERT INTO student_installments (student_id, installment_no, label, amount, paid_amount, due_date, paid_date, receipt_no, payment_mode, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                (stu_map["STU-2026-001"], 1, "Installment 1 (Admission)", 30000, 30000, "2026-09-10", "2026-09-08", "RCP-1041", "UPI", "Paid"),
                (stu_map["STU-2026-001"], 2, "Installment 2 (Mid-Term)", 25000, 25000, "2026-11-10", "2026-11-09", "RCP-1182", "Online", "Paid"),
                (stu_map["STU-2026-001"], 3, "Installment 3 (Final)", 25000, 0, "2026-12-22", None, None, None, "Pending"),
                (stu_map["STU-2026-002"], 1, "Installment 1 (Admission)", 110000, 110000, "2026-08-15", "2026-08-14", "RCP-1009", "Bank Transfer", "Paid"),
                (stu_map["STU-2026-003"], 1, "Installment 1 (Admission)", 40000, 40000, "2026-09-20", "2026-09-19", "RCP-1054", "UPI", "Paid"),
                (stu_map["STU-2026-003"], 2, "Installment 2 (Final)", 35000, 0, "2026-11-28", None, None, None, "Overdue"),
                (stu_map["STU-2026-004"], 1, "Installment 1 (Admission)", 30000, 30000, "2026-10-05", "2026-10-04", "RCP-1089", "Cash", "Paid"),
                (stu_map["STU-2026-004"], 2, "Installment 2 (Final)", 27000, 0, "2026-12-19", None, None, None, "Pending"),
                (stu_map["STU-2026-005"], 1, "Installment 1 (Admission)", 45000, 45000, "2026-09-01", "2026-09-01", "RCP-1022", "Bank Transfer", "Paid"),
                (stu_map["STU-2026-005"], 2, "Installment 2 (Final)", 55000, 0, "2026-11-20", None, None, None, "Overdue"),
            ],
        )

        # 5. Reminder Rules (No Consent table)
        cur.executemany(
            """
            INSERT INTO reminder_rules (rule_code, trigger_type, trigger_label, action_label, channel, days_offset, description, enabled, sent_count)
            VALUES (%s, %s, %s, %s, %s, %s, %s, 1, %s)
            """,
            [
                ("RULE-1", "BEFORE_DUE", "3 days before due date", "WhatsApp Message Reminder", "WhatsApp", -3, "Sends a personalized WhatsApp payment reminder 72 hours (3 days) prior to due date.", 148),
                ("RULE-2", "ON_DUE", "On due date", "WhatsApp Due-Day Reminder", "WhatsApp", 0, "Sends an automated WhatsApp payment reminder with exact pending fee amount on the due date.", 64),
                ("RULE-3", "AFTER_DUE", "After due date", "Overdue Alert", "WhatsApp + Email", 1, "Escalates overdue installments every 3 days with late-fee notice and branch contact.", 39),
                ("RULE-4", "PAYMENT_RECEIVED", "Payment received", "Auto-stop Sequence", "System", 0, "Immediately halts all scheduled WhatsApp & SMS reminders once fee payment clears.", 210),
                ("RULE-5", "MESSAGE_RETRY", "Delivery failed", "Retry in 4 hours", "WhatsApp Retry", 0, "Retries failed WhatsApp or SMS deliveries up to 2 times before queuing human callback.", 27),
            ],
        )

        # 6. Employees & Payroll
        emps = [
            ("EMP-101", u_map["USR-05"], "Prof. Siddharth Gokhale", "Lead Full Stack Trainer", "Pune", "HDFC **** 4821", 55000, 12000, 5000, 3200, 0, 0, "Paid", "2026-11-30"),
            ("EMP-102", None, "Meera Krishnan", "AI & Data Science Mentor", "Bangalore", "ICICI **** 9104", 62000, 14000, 4000, 3600, 2000, 0, "Paid", "2026-11-30"),
            ("EMP-103", u_map["USR-02"], "Rajeshwari Patil", "Senior Branch Accountant", "Pune", "SBI **** 3372", 42000, 8000, 2500, 2100, 0, 5000, "Pending", None),
            ("EMP-104", None, "Karan Malhotra", "Cloud & DevOps Instructor", "Nashik", "AXIS **** 7740", 58000, 11000, 3000, 3100, 1500, 0, "Pending", None),
            ("EMP-105", None, "Neha Kulkarni", "Student Counselor & Admin", "Nashik", "HDFC **** 6155", 30000, 6000, 1500, 1500, 0, 2000, "Paid", "2026-11-30"),
        ]
        for ecode, uid, name, desig, bname, acct, basic, allow, bonus, ded, lded, adv, status, pdate in emps:
            cur.execute(
                "INSERT INTO employees (emp_code, user_id, name, designation, branch_id, bank_account_masked) VALUES (%s, %s, %s, %s, %s, %s)",
                (ecode, uid, name, desig, b_map[bname], acct),
            )
            eid = cur.lastrowid
            cur.execute(
                """
                INSERT INTO payroll_runs (payroll_code, employee_id, branch_id, period_label, basic_salary, allowances, bonuses, deductions, leave_deduction, salary_advance, status, paid_date)
                VALUES (%s, %s, %s, 'Nov 2026', %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (f"PAY-202611-{ecode}", eid, b_map[bname], basic, allow, bonus, ded, lded, adv, status, pdate),
            )

        # 7. Branch Expenses & Transactions
        cur.executemany(
            """
            INSERT INTO branch_expenses (expense_code, branch_id, category, vendor_name, description, amount, expense_date, payment_mode, status, receipt_name, submitted_by)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                ("EXP-301", b_map["Pune"], "Infrastructure", "TechEdge AV Solutions", "Classroom Smartboard Upgrade", 48000, "2026-11-18", "Bank Transfer", "Paid", "INV-TE-8821.pdf", u_map["USR-02"]),
                ("EXP-302", b_map["Nashik"], "Utilities", "MSEDCL Nashik", "Monthly Electricity & AC Power Bill", 32500, "2026-11-24", "Online", "Approved", "ELEC-NSK-NOV.pdf", u_map["USR-02"]),
                ("EXP-303", b_map["Bangalore"], "Internet", "ACT Enterprise", "1 Gbps Leased Fiber Line", 14500, "2026-11-26", "UPI", "Paid", "ACT-BLR-1126.pdf", u_map["USR-01"]),
                ("EXP-304", b_map["Pune"], "Marketing", "GrowthPulse Media", "Winter Bootcamp Meta & Google Ads", 28000, "2026-11-29", "Online", "Pending", "GPM-ADV-402.pdf", u_map["USR-02"]),
            ],
        )

        cur.executemany(
            """
            INSERT INTO financial_transactions (txn_code, txn_date, txn_type, branch_id, party_name, amount, payment_mode, reference_no, status, created_by)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                ("TXN-9001", "2026-11-09", "Fee", b_map["Pune"], "Aarav Kulkarni (STU-2026-001)", 25000, "Online", "PG-RZP-881231", "Completed", u_map["USR-02"]),
                ("TXN-9002", "2026-11-30", "Salary", b_map["Pune"], "Prof. Siddharth Gokhale", 68800, "Bank Transfer", "NEFT-SAL-88201", "Completed", u_map["USR-02"]),
                ("TXN-9003", "2026-11-30", "Salary", b_map["Bangalore"], "Meera Krishnan", 74400, "Bank Transfer", "NEFT-SAL-88202", "Completed", u_map["USR-01"]),
                ("TXN-9004", "2026-11-26", "Expense", b_map["Bangalore"], "ACT Enterprise (Internet)", 14500, "UPI", "UPI-633910421", "Completed", u_map["USR-01"]),
                ("TXN-9005", "2026-11-18", "Expense", b_map["Pune"], "TechEdge AV Solutions", 48000, "Bank Transfer", "RTGS-449012", "Completed", u_map["USR-02"]),
                ("TXN-9006", "2026-11-30", "Salary", b_map["Nashik"], "Neha Kulkarni", 34000, "Bank Transfer", "NEFT-SAL-88203", "Completed", u_map["USR-02"]),
            ],
        )

        # 8. CA Details (1 APPROVED, 1 PENDING) + Submissions
        cur.execute(
            """
            INSERT INTO ca_details (ca_code, user_id, name, firm_name, reg_number, email, phone, branch_id, status, requested_by, reviewed_by, review_remark, reviewed_at)
            VALUES
            ('CA-001', %s, 'CA Arvind Deshpande', 'CA Arvind Deshpande & Associates', 'FRN-114920W', 'audit.desk@deshpandeca.in', '+91 98225 60900', NULL, 'APPROVED', %s, %s, 'Verified primary firm', NOW()),
            ('CA-002', %s, 'CA Meera Joshi', 'Joshi & Partners LLP', 'FRN-228410W', 'pending.ca@firm.in', '+91 98231 55400', %s, 'PENDING', %s, NULL, NULL, NULL)
            """,
            (u_map["USR-06"], u_map["USR-02"], u_map["USR-01"], u_map["USR-07"], b_map["Nashik"], u_map["USR-02"]),
        )
        cur.execute("SELECT id, ca_code FROM ca_details")
        ca_map = {r["ca_code"]: r["id"] for r in cur.fetchall()}

        cur.execute(
            """
            INSERT INTO ca_monthly_submissions (submission_code, ca_id, branch_id, period_label, remarks, delivery_status, submitted_by)
            VALUES ('CA-SUB-10', %s, NULL, 'October 2026', 'Verified & GST GSTR-1 filed on 11 Nov', 'CA Acknowledged', %s)
            """,
            (ca_map["CA-001"], u_map["USR-02"]),
        )

        # 9. Unified Approval Requests (including New CA Details & Branch Expense)
        cur.execute(
            """
            INSERT INTO approval_requests (approval_code, request_type, entity_type, entity_id, branch_id, title, details, amount, status, requested_by)
            VALUES
            ('APR-701', 'Branch Expense', 'branch_expense', 4, %s, 'Winter Bootcamp Meta & Google Ads', 'Expense ID EXP-304 | Invoice GPM-ADV-402.pdf', 28000.00, 'Pending', %s),
            ('APR-702', 'New CA Details', 'ca_details', %s, %s, 'New CA Registration: CA Meera Joshi (Joshi & Partners LLP)', 'Membership: FRN-228410W | pending.ca@firm.in', NULL, 'Pending', %s)
            """,
            (b_map["Pune"], u_map["USR-02"], ca_map["CA-002"], b_map["Nashik"], u_map["USR-02"]),
        )

        cur.execute(
            """
            INSERT INTO financial_audit_logs (log_code, actor_id, actor_name, actor_role, action, entity_type, entity_id, branch_id, audit_flag)
            VALUES ('AUD-401', %s, 'Soham Deshpande', 'Super Admin', 'APPROVED', 'ca_details', 'CA-001', NULL, 'Normal')
            """,
            (u_map["USR-01"],),
        )

    unified_res = seed_unified_modules()
    return {"seeded": True, **unified_res}


def seed_unified_modules():
    existing_batches = fetch_one("SELECT COUNT(*) AS cnt FROM batches")
    if existing_batches and existing_batches["cnt"] > 0:
        return {"unified_seeded": False}

    pw_hash = hash_password("password123")
    with db_transaction() as (_conn, cur):
        cur.execute("SELECT id, name FROM branches")
        b_map = {r["name"]: r["id"] for r in cur.fetchall()}
        cur.execute("SELECT id, name FROM courses")
        c_map = {r["name"]: r["id"] for r in cur.fetchall()}
        cur.execute("SELECT id, emp_code FROM employees")
        e_map = {r["emp_code"]: r["id"] for r in cur.fetchall()}
        cur.execute("SELECT id, student_code FROM students")
        s_map = {r["student_code"]: r["id"] for r in cur.fetchall()}
        cur.execute("SELECT id, user_code FROM users")
        u_map = {r["user_code"]: r["id"] for r in cur.fetchall()}

        if "USR-09" not in u_map:
            cur.execute(
                """
                INSERT INTO users (user_code, name, email, password_hash, role, primary_branch_id, auth_provider, two_factor_enabled)
                VALUES ('USR-09', 'TechNova Solutions Pvt. Ltd.', 'hr@technova.com', %s, 'Company', NULL, 'Email', 0)
                """,
                (pw_hash,),
            )
            u_map["USR-09"] = cur.lastrowid

        pune_id = b_map.get("Pune")
        nashik_id = b_map.get("Nashik")
        blr_id = b_map.get("Bangalore")
        fswd_id = c_map.get("Full Stack Web Development") or next(iter(c_map.values()))
        ds_id = c_map.get("Data Science & AI") or fswd_id
        trainer_id = e_map.get("EMP-101")
        stu1_id = s_map.get("STU-2026-001")
        sa_id = u_map.get("USR-01")
        tr_user_id = u_map.get("USR-05")

        cur.executemany(
            """
            INSERT IGNORE INTO batches (batch_code, branch_id, course_id, name, trainer_id, capacity, schedule_time, start_date, end_date, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                ("BAT-PNQ-201", pune_id, fswd_id, "FSP-2026-A (Morning)", trainer_id, 35, "09:00 AM - 12:00 PM", "2026-09-01", "2027-02-28", "Running"),
                ("BAT-NSK-202", nashik_id, ds_id, "DS-2026-B (Afternoon)", e_map.get("EMP-104"), 30, "02:00 PM - 05:00 PM", "2026-09-15", "2027-05-15", "Running"),
                ("BAT-BLR-203", blr_id, ds_id, "BLR-AI-Weekend", e_map.get("EMP-102"), 28, "10:00 AM - 04:00 PM", "2026-10-01", "2027-04-30", "Running"),
            ],
        )
        cur.execute("SELECT id, batch_code FROM batches")
        bat_map = {r["batch_code"]: r["id"] for r in cur.fetchall()}
        bat1_id = bat_map.get("BAT-PNQ-201")

        cur.executemany(
            """
            INSERT IGNORE INTO syllabus_modules (module_code, branch_id, course_id, title, topics, hours, completion_pct, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                ("SYL-01", pune_id, fswd_id, "React & Modern Frontend", "Hooks, Context, Routing, API integration", 24, 100, "Completed"),
                ("SYL-02", pune_id, fswd_id, "Python FastAPI & MySQL", "REST APIs, JWT Auth, Transactions, Migrations", 28, 75, "In Progress"),
                ("SYL-03", nashik_id, ds_id, "Applied ML & Python", "Pandas, Scikit-Learn, Evaluation Pipelines", 32, 60, "In Progress"),
            ],
        )

        cur.executemany(
            """
            INSERT IGNORE INTO lessons (lesson_code, branch_id, batch_id, trainer_id, title, lesson_date, duration_mins, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                ("LES-101", pune_id, bat1_id, trainer_id, "Building REST APIs with FastAPI & MySQL", "2026-12-20", 120, "Completed"),
                ("LES-102", pune_id, bat1_id, trainer_id, "JWT Authentication & RBAC Scoping", "2026-12-27", 90, "Planned"),
            ],
        )

        if stu1_id:
            cur.executemany(
                """
                INSERT IGNORE INTO attendance_records (branch_id, batch_id, student_id, class_date, status, marked_by, remarks)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                [
                    (pune_id, bat1_id, stu1_id, "2026-12-18", "Present", tr_user_id, "On time"),
                    (pune_id, bat1_id, stu1_id, "2026-12-19", "Present", tr_user_id, "Lab completed"),
                ],
            )

        cur.executemany(
            """
            INSERT IGNORE INTO assignments (reference, branch_id, batch_id, trainer_id, title, description, assigned_on, due_date, max_marks, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                ("ASG-101", pune_id, bat1_id, trainer_id, "REST API for Inventory", "Build CRUD endpoints using FastAPI and MySQL", "2026-12-01", "2026-12-28", 100, "Active"),
                ("ASG-102", pune_id, bat1_id, trainer_id, "React State & Forms", "Build validated multi-step fee checkout UI", "2026-12-05", "2026-12-30", 50, "Active"),
            ],
        )

        cur.executemany(
            """
            INSERT IGNORE INTO projects (reference, branch_id, batch_id, student_id, title, description, repo_url, due_date, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                ("PRJ-101", pune_id, bat1_id, stu1_id, "Inventory Management System", "Full-stack React + FastAPI + MySQL warehouse app", "https://github.com/streamline/inventory-erp", "2027-01-15", "In Progress"),
            ],
        )

        cur.executemany(
            """
            INSERT IGNORE INTO student_challenges (challenge_code, challenge_type, title, category, difficulty, description, max_score)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            [
                ("CH-COD-01", "coding", "Two Sum & Ledger Balance Matcher", "Algorithms", "Easy", "Match balanced debit/credit pairs in O(n) time.", 100),
                ("CH-APT-01", "aptitude", "SQL Joins & Quantitative Reasoning", "Aptitude", "Medium", "15 timed SQL and logical reasoning problems.", 100),
                ("CH-INT-01", "interview", "FastAPI Architecture System Design", "Interview Prep", "Hard", "Design multi-tenant RBAC and transaction audit logging.", 100),
            ],
        )

        cur.executemany(
            """
            INSERT IGNORE INTO trainer_claims (claim_code, trainer_id, user_id, branch_id, batch_name, title, claim_date, amount, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                ("CLM-401", trainer_id, tr_user_id, pune_id, "FSP-2026-A", "Guest Workshop Travel & Lab Materials", "2026-11-26", 3200.00, "Approved"),
                ("CLM-402", trainer_id, tr_user_id, pune_id, "FSP-2026-A", "Weekend Hackathon Mentorship Honorarium", "2026-12-01", 4500.00, "Pending"),
            ],
        )

        cur.executemany(
            """
            INSERT IGNORE INTO classrooms (branch_id, code, name, floor, capacity, projector, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            [
                (pune_id, "CLS-101", "Lecture Hall A", "First", 40, "Yes", "Available"),
                (nashik_id, "CLS-201", "Seminar Room 1", "Ground", 35, "Yes", "Occupied"),
            ],
        )
        cur.executemany(
            """
            INSERT IGNORE INTO labs (branch_id, code, name, systems_count, faulty_count, software, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            [
                (pune_id, "LAB-101", "Full Stack Lab 1", 32, 1, "VS Code, Python 3.14, MySQL 8, Node.js", "Available"),
                (blr_id, "LAB-301", "AI & Cloud Lab", 28, 0, "Python, Docker, Jupyter, MySQL", "Available"),
            ],
        )
        cur.executemany(
            """
            INSERT IGNORE INTO equipment (branch_id, code, name, equipment_type, quantity, location, purchased_on, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                (pune_id, "EQ-001", "BenQ 4K Smart Projector", "AV Hardware", 4, "Lecture Hall A", "2026-04-10", "Working"),
            ],
        )

        cur.execute(
            """
            INSERT IGNORE INTO companies (company_code, user_id, name, sector, city, hr_name, hr_email, hr_phone, website, about, status)
            VALUES ('CMP-01', %s, 'TechNova Solutions Pvt. Ltd.', 'Cloud & SaaS', 'Pune', 'Anjali Kulkarni', 'hr@technova.com', '+91 20 6611 9000', 'https://technova.example.com', 'Hiring partner across Pune, Nashik, and Bangalore.', 'Active')
            """,
            (u_map["USR-09"],),
        )
        cur.execute("SELECT id FROM companies WHERE company_code = 'CMP-01'")
        comp_row = cur.fetchone()
        comp_id = comp_row["id"] if comp_row else None

        if comp_id:
            cur.executemany(
                """
                INSERT IGNORE INTO job_opportunities (opp_code, company_id, branch_id, title, kind, work_mode, location, compensation, openings_count, deadline, status)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                [
                    ("OPP-101", comp_id, pune_id, "Full Stack Engineering Intern", "Internship", "Hybrid", "Pune", "₹22,000 / month", 6, "2027-01-20", "Open"),
                    ("OPP-102", comp_id, blr_id, "Junior Full Stack Engineer", "Full-Time", "On-site", "Bangalore", "6.5 LPA", 4, "2027-02-01", "Open"),
                ],
            )
            cur.executemany(
                """
                INSERT IGNORE INTO corporate_invoices (invoice_code, company_id, branch_id, program_title, invoice_date, due_date, amount, payment_mode, status)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                [
                    ("CORP-INV-801", comp_id, pune_id, "Campus-to-Cloud Upskilling Sponsorship", "2026-11-10", "2026-11-30", 225000.00, "Bank Transfer", "Paid"),
                    ("CORP-INV-802", comp_id, blr_id, "Data Science Apprentice Assessment Fee", "2026-11-28", "2027-01-15", 95000.00, "Bank Transfer", "Pending"),
                ],
            )
            if stu1_id:
                cur.execute(
                    """
                    INSERT IGNORE INTO internship_diaries (student_id, company_id, branch_id, organization, entry_date, title, activity, hours, learning, status)
                    VALUES (%s, %s, %s, 'TechNova Solutions', '2026-12-18', 'Implemented RBAC Middleware', 'Built branch-scoped FastAPI dependency and pytest specs.', 7.50, 'ACID transactions & JWT guards', 'Pending')
                    """,
                    (stu1_id, comp_id, pune_id),
                )

        cur.executemany(
            """
            INSERT IGNORE INTO announcements (reference, branch_id, title, category, audience, message, pinned, posted_by, posted_on, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                ("ANN-001", pune_id, "Weekend Revision Session", "Academic", "Students", "React & MySQL revision session on Saturday at 10:00 AM.", 1, "Prof. Siddharth Gokhale", "2026-12-20", "Active"),
                ("ANN-002", None, "Winter Placement Week", "Event", "All", "Pune, Nashik, and Bangalore placement drives begin Jan 5.", 1, "Soham Deshpande", "2026-12-22", "Active"),
            ],
        )

        if stu1_id:
            cur.execute(
                """
                INSERT IGNORE INTO support_queries (reference, user_id, student_id, branch_id, requester_role, category, priority, subject, message, status, raised_on)
                VALUES ('QRY-101', %s, %s, %s, 'Student', 'Academic', 'Medium', 'Assignment Extension Request', 'Requesting 2 days extension for REST API assignment.', 'Open', '2026-12-21')
                """,
                (u_map.get("USR-04") or sa_id, stu1_id, pune_id),
            )

    return {"unified_seeded": True}


if __name__ == "__main__":
    print("Seed:", run_seed())
