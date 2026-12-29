from contextlib import contextmanager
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
from backend.tests.test_security_and_workflows import SqliteCursorWrapper, _init_sqlite_db, _login


def _seed_extra_rows(conn):
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO student_callback_requests (callback_code, student_id, branch_id, phone, preferred_time, reason, status) "
        "VALUES ('CB-101', 1, 1, '+919800000001', 'Evening', 'Installment query', 'Open')"
    )
    cur.execute(
        "INSERT INTO student_challenges (challenge_code, challenge_type, title, category, difficulty, description, max_score) "
        "VALUES ('CH-01', 'coding', 'Two Sum', 'Algorithms', 'Easy', 'Solve in O(n)', 100)"
    )
    cur.execute(
        "INSERT INTO certificates (certificate_code, student_id, course_id, branch_id, title, issued_on, status) "
        "VALUES ('CERT-01', 1, 1, 1, 'Full Stack Honours', '2026-12-01', 'Issued')"
    )
    cur.execute(
        "INSERT INTO assessments (reference, branch_id, batch_id, title, assessment_type, assessment_date, max_score, status) "
        "VALUES ('ASM-01', 1, 1, 'FastAPI Mock Test', 'Online Test', '2026-12-20', 100, 'Completed')"
    )
    cur.execute(
        "INSERT INTO assessment_results (assessment_id, student_id, score_obtained, remarks) "
        "VALUES (1, 1, 91.5, 'Great work')"
    )
    cur.execute(
        "INSERT INTO notifications (user_id, target_role, branch_id, alert_type, title, message) "
        "VALUES (1, 'Super Admin', 1, 'INFO', 'Test Notice', 'System active')"
    )
    cur.execute(
        "INSERT INTO announcements (reference, branch_id, title, category, audience, message, posted_by, posted_on, status) "
        "VALUES ('ANN-T1', 1, 'Orientation', 'Academic', 'All', 'Join hall A', 'Admin', '2026-12-20', 'Active')"
    )
    cur.execute(
        "INSERT INTO payroll_runs (payroll_code, employee_id, branch_id, period_label, basic_salary, net_payable, status) "
        "VALUES ('PAY-PEND-1', 1, 1, 'Dec 2026', 45000, 45000, 'Pending')"
    )
    conn.commit()


@pytest.fixture()
def full_client(monkeypatch, tmp_path):
    conn = _init_sqlite_db()
    _seed_extra_rows(conn)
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
        db_mod, auth_mod, auth_routes, branches_routes, ba_routes, bo_routes,
        ca_routes, finance_routes, industry_routes, sa_routes, sp_routes,
        students_routes, trainer_routes, ue_routes, reminder_scheduler,
    ):
        if hasattr(mod, "fetch_all"):
            monkeypatch.setattr(mod, "fetch_all", _fetch_all)
        if hasattr(mod, "fetch_one"):
            monkeypatch.setattr(mod, "fetch_one", _fetch_one)
        if hasattr(mod, "db_transaction"):
            monkeypatch.setattr(mod, "db_transaction", _db_tx)

    return TestClient(app)


def test_integration_finance_complete_lifecycle(full_client):
    acc_token = _login(full_client, "accounts@apexacademy.edu")
    sa_token = _login(full_client, "admin@apexacademy.edu")
    acc_h = {"Authorization": f"Bearer {acc_token}"}
    sa_h = {"Authorization": f"Bearer {sa_token}"}

    # Courses GET & POST
    assert full_client.get("/api/finance/courses", headers=acc_h).status_code == 200
    crs = full_client.post(
        "/api/finance/courses",
        headers=acc_h,
        json={"name": "AI Systems", "duration": "6 Months", "tuition_fee": 70000, "lab_fee": 10000, "exam_fee": 5000},
    )
    assert crs.status_code == 200, crs.text

    # Accountant payment -> verify transaction -> mark pending payroll paid -> resolve callback
    pay = full_client.post(
        "/api/finance/fees/students/1/payments",
        headers=acc_h,
        json={"installment_id": 1, "amount": 5000, "concession": 0, "payment_type": "Online", "mode": "UPI", "notes": "Part payment"},
    )
    assert pay.status_code == 200, pay.text
    txns = full_client.get("/api/finance/transactions", headers=acc_h).json()["transactions"]
    assert full_client.patch(f"/api/finance/transactions/{txns[0]['id']}/verify", headers=acc_h).status_code == 200

    payroll_rows = full_client.get("/api/finance/payroll?status=Pending", headers=acc_h).json()["payroll"]
    assert len(payroll_rows) >= 1
    assert full_client.post(f"/api/finance/payroll/{payroll_rows[0]['id']}/mark-paid", headers=acc_h).status_code == 200
    assert full_client.post("/api/finance/callbacks/1/resolve", headers=acc_h).status_code == 200

    # Create Expense -> Super Admin approves -> Accountant marks paid
    exp = full_client.post(
        "/api/finance/expenses",
        headers=acc_h,
        json={"branch_id": 1, "category": "Internet", "vendor": "Airtel", "description": "Fiber", "amount": 3500, "date": "2026-12-26", "payment_mode": "UPI"},
    )
    assert exp.status_code == 200, exp.text
    exp_id = exp.json()["id"]
    aprs = full_client.get("/api/super-admin/approvals?type=Branch+Expense&status=Pending", headers=sa_h).json()["approvals"]
    assert full_client.post(f"/api/super-admin/approvals/{aprs[0]['id']}/decide", headers=sa_h, json={"decision": "Approved"}).status_code == 200
    assert full_client.post(f"/api/finance/expenses/{exp_id}/mark-paid", headers=acc_h).status_code == 200

    # Reminder rule toggle + sandbox WhatsApp single dispatch
    assert full_client.patch("/api/finance/reminders/rules/1", headers=acc_h).status_code == 200
    wa = full_client.post(
        "/api/reminders/send-whatsapp",
        json={"phone": "9823011223", "triggerType": "ON_DUE", "studentName": "Aarav", "amount": 5000, "dueDate": "2026-12-26", "provider": "sandbox"},
    )
    assert wa.status_code == 200

    for rtype in ("financial", "fee-overdue", "payroll", "branch-pnl"):
        assert full_client.get(f"/api/finance/reports?report_type={rtype}", headers=acc_h).status_code == 200
    for etype in ("financial", "fee-overdue", "payroll", "expenses", "transactions"):
        for fmt in ("csv", "pdf", "xlsx"):
            assert full_client.get(f"/api/finance/export/{etype}?format={fmt}", headers=acc_h).status_code == 200


def test_integration_branch_owner_all_v1_resources_and_transfer(full_client):
    owner_token = _login(full_client, "owner.pune@apexacademy.edu")
    sa_token = _login(full_client, "admin@apexacademy.edu")
    oh = {"Authorization": f"Bearer {owner_token}"}
    sh = {"Authorization": f"Bearer {sa_token}"}

    st = full_client.post("/api/v1/students", headers=oh, json={"name": "Riya Verma", "phone": "9823011229", "course": "Full Stack"})
    assert st.status_code == 200, st.text
    sid = st.json()["id"]
    assert full_client.put(f"/api/v1/students/{sid}", headers=oh, json={"name": "Riya V", "phone": "9823011229", "course": "Full Stack"}).status_code == 200

    c = full_client.post("/api/v1/courses", headers=oh, json={"name": "DevOps Pro", "duration": "4 Months", "tuition_fee": 50000})
    assert c.status_code == 200
    cid = c.json()["item"]["id"]
    assert full_client.put(f"/api/v1/courses/{cid}", headers=oh, json={"name": "DevOps Cloud", "duration": "4 Months", "tuition_fee": 55000}).status_code == 200
    assert full_client.delete(f"/api/v1/courses/{cid}", headers=oh).status_code == 200

    b = full_client.post("/api/v1/batches", headers=oh, json={"name": "DEV-2026-A", "course": "Full Stack", "trainer": "Pune Trainer"})
    assert b.status_code == 200
    bid = b.json()["item"]["id"]
    assert full_client.put(f"/api/v1/batches/{bid}", headers=oh, json={"name": "DEV-2026-B", "course": "Full Stack"}).status_code == 200
    assert full_client.delete(f"/api/v1/batches/{bid}", headers=oh).status_code == 200

    assert full_client.post("/api/v1/syllabus", headers=oh, json={"course": "Full Stack", "title": "Docker & CI", "hours": 10}).status_code == 200
    assert full_client.post("/api/v1/trainers", headers=oh, json={"name": "Nikhil Mentor"}).status_code == 200
    assert full_client.post("/api/v1/trainer-allocations", headers=oh, json={"trainer": "Pune Trainer", "batch": "FSP-Morning", "hours_per_week": 16}).status_code == 200
    doc = full_client.post("/api/v1/student-documents", headers=oh, json={"studentCode": "STU-1", "docType": "Aadhaar Card", "fileName": "aadhaar.pdf"})
    assert doc.status_code == 200
    assert full_client.put(f"/api/v1/student-documents/{doc.json()['item']['id']}?status=Verified", headers=oh).status_code == 200

    assert full_client.post("/api/v1/attendance", headers=oh, json={"studentCode": "STU-1", "batch": "FSP-Morning", "status": "Present"}).status_code == 200
    assert full_client.post("/api/v1/assignments", headers=oh, json={"title": "Docker Task", "batch": "FSP-Morning"}).status_code == 200
    assert full_client.post("/api/v1/assessments", headers=oh, json={"title": "Mid-Term Eval", "batch": "FSP-Morning"}).status_code == 200
    assert full_client.post("/api/v1/projects", headers=oh, json={"title": "ERP Capstone", "batch": "FSP-Morning"}).status_code == 200
    assert full_client.post("/api/v1/labs", headers=oh, json={"name": "Cloud Lab 2", "systems_count": 35}).status_code == 200
    assert full_client.post("/api/v1/equipment", headers=oh, json={"name": "Smart Board", "equipment_type": "AV"}).status_code == 200
    assert full_client.post("/api/v1/resource-allocations", headers=oh, json={"resource_name": "Cloud Lab 2", "batch": "FSP-Morning"}).status_code == 200
    assert full_client.post("/api/v1/timetable", headers=oh, json={"subject": "FastAPI Security", "batch": "FSP-Morning"}).status_code == 200
    assert full_client.post("/api/v1/events", headers=oh, json={"title": "Tech Meetup"}).status_code == 200
    assert full_client.post("/api/v1/audits", headers=oh, json={"audit_type": "Safety", "inspector": "Neha K"}).status_code == 200
    assert full_client.post("/api/v1/announcements", headers=oh, json={"title": "Lab Timings", "message": "Open 8am-8pm"}).status_code == 200

    trf = full_client.post("/api/v1/student-transfers", headers=oh, json={"studentCode": "STU-1", "toBranch": "Nashik", "reason": "Relocated"})
    assert trf.status_code == 200
    aprs = full_client.get("/api/super-admin/approvals?type=Student+Transfer&status=Pending", headers=sh).json()["approvals"]
    assert len(aprs) >= 1
    assert full_client.post(f"/api/super-admin/approvals/{aprs[0]['id']}/decide", headers=sh, json={"decision": "Approved", "remarks": "Approved relocation"}).status_code == 200


def test_integration_student_trainer_industry_super_admin_extras(full_client):
    stu_h = {"Authorization": f"Bearer {_login(full_client, 'a@p.edu')}"}
    tr_h = {"Authorization": f"Bearer {_login(full_client, 'trainer@apexacademy.edu')}"}
    co_h = {"Authorization": f"Bearer {_login(full_client, 'hr@technova.com')}"}
    sa_h = {"Authorization": f"Bearer {_login(full_client, 'admin@apexacademy.edu')}"}

    # Student: challenges, marks, certificates, queries, leave cancel, diary create/delete, projects/tasks
    assert full_client.get("/api/students/me/batches", headers=stu_h).status_code == 200
    assert full_client.post("/api/coding-challenges/1/submit", headers=stu_h, json={"language": "python", "solution_text": "def solve(): return 1"}).status_code == 200
    assert full_client.post("/api/aptitude-challenges/1/submit", headers=stu_h, json={"language": "text", "solution_text": "Answer B"}).status_code == 200
    assert full_client.post("/api/interview-challenges/1/submit", headers=stu_h, json={"language": "text", "solution_text": "SOLID principles"}).status_code == 200
    assert len(full_client.get("/api/marks", headers=stu_h).json()["marks"]) >= 1
    assert len(full_client.get("/api/certificates", headers=stu_h).json()["certificates"]) >= 1

    proj = full_client.post("/api/projects", headers=stu_h, json={"title": "Microservice App", "repo_url": "https://github.com/u/repo"})
    assert proj.status_code == 200
    pid = proj.json()["id"]
    assert full_client.post("/api/projects/tasks", headers=stu_h, json={"project_id": pid, "title": "Auth Layer"}).status_code == 200
    assert full_client.post("/api/queries", headers=stu_h, json={"subject": "Lab WiFi", "message": "Slow bandwidth"}).status_code == 200
    q_list = full_client.get("/api/v1/grievances", headers=sa_h).json()["items"]
    assert full_client.put(f"/api/v1/grievances/{q_list[0]['id']}", headers=sa_h, json={"status": "Resolved", "response": "Fixed router"}).status_code == 200

    assert full_client.post("/api/attendance/leaves", headers=stu_h, json={"from_date": "2026-12-29", "to_date": "2026-12-29", "reason": "Personal"}).status_code == 200
    l_id = full_client.get("/api/attendance/leaves", headers=stu_h).json()["leaves"][0]["id"]
    assert full_client.delete(f"/api/attendance/leaves/{l_id}", headers=stu_h).status_code == 200

    d = full_client.post("/api/internship/diary", headers=stu_h, json={"entry_date": "2026-12-25", "title": "Temp", "activity": "Log", "hours": 4}).json()
    assert full_client.delete(f"/api/internship/diary/{d['id']}", headers=stu_h).status_code == 200

    # Trainer: attendance, lessons CRUD, assignments create, project review, diary verify + share-college
    assert full_client.post("/api/trainer/attendance", headers=tr_h, json={"batch_id": 1, "student_id": 1, "class_date": "2026-12-26", "status": "Present"}).status_code == 200
    les = full_client.post("/api/trainer/lessons", headers=tr_h, json={"batch_id": 1, "title": "FastAPI Caching", "lesson_date": "2026-12-27"})
    assert les.status_code == 200
    assert full_client.delete(f"/api/trainer/lessons/{les.json()['id']}", headers=tr_h).status_code == 200
    assert full_client.post("/api/trainer/assignments", headers=tr_h, json={"batch_id": 1, "title": "Cache Task", "due_date": "2027-01-05"}).status_code == 200
    assert full_client.patch(f"/api/trainer/projects/{pid}/review", headers=tr_h, json={"status": "Reviewed", "mentor_comment": "LGTM"}).status_code == 200

    vd = full_client.post("/api/internship/diary", headers=stu_h, json={"entry_date": "2026-12-26", "title": "Verified Entry", "activity": "Deployed", "hours": 8}).json()
    assert full_client.patch(f"/api/trainer/internships/diary/{vd['id']}/review", headers=tr_h, json={"status": "Verified"}).status_code == 200
    assert full_client.post("/api/trainer/internships/share-college", headers=tr_h, json={"entry_ids": [vd["id"]], "college_name": "COEP", "staff_name": "HOD", "staff_email": "hod@coep.edu"}).status_code == 200

    # Industry: company update, job -> app -> interview -> offer -> student accepts
    assert full_client.put("/api/industry/company", headers=co_h, json={"city": "Pune"}).status_code == 200
    opp_id = full_client.post("/api/industry/opportunities", headers=co_h, json={"title": "Python Dev", "compensation": "7 LPA"}).json()["id"]
    app_id = full_client.post("/api/students/me/industry/apply", headers=stu_h, json={"opportunity_id": opp_id}).json()["application_id"]
    assert full_client.post(f"/api/industry/applications/{app_id}/status", headers=co_h, json={"status": "Shortlisted"}).status_code == 200
    assert full_client.post("/api/industry/interviews", headers=co_h, json={"application_id": app_id, "scheduled_date": "2026-12-30"}).status_code == 200
    off_id = full_client.post("/api/industry/offers", headers=co_h, json={"application_id": app_id, "student_id": 1, "role_title": "Python Dev", "compensation": "7 LPA"}).json()["id"]
    assert full_client.post(f"/api/students/me/industry/offers/{off_id}/respond", headers=stu_h, json={"decision": "Accepted"}).status_code == 200

    # Super Admin: branches POST/PUT, users PUT/status PATCH, announcements POST, notifications read
    br = full_client.post("/api/super-admin/branches", headers=sa_h, json={"name": "Nagpur", "city": "Nagpur"})
    assert br.status_code == 200
    brid = br.json()["branch"]["id"]
    assert full_client.put(f"/api/super-admin/branches/{brid}", headers=sa_h, json={"name": "Nagpur Campus", "city": "Nagpur"}).status_code == 200
    users = full_client.get("/api/super-admin/users", headers=sa_h).json()["users"]
    uid = users[0]["id"]
    assert full_client.put(f"/api/super-admin/users/{uid}", headers=sa_h, json={"name": users[0]["name"]}).status_code == 200
    assert full_client.patch(f"/api/super-admin/users/{uid}/status?status=Active", headers=sa_h).status_code == 200
    assert full_client.post("/api/super-admin/announcements", headers=sa_h, json={"title": "Holiday", "message": "Closed Jan 1"}).status_code == 200
    assert full_client.patch("/api/notifications/1/read", headers=sa_h).status_code == 200
    assert full_client.put("/api/notifications/read-all", headers=sa_h).status_code == 200
