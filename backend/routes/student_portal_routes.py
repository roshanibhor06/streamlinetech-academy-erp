import json
import re
import time
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from backend.audit_utils import create_notification
from backend.auth import get_current_user, require_roles, resolve_student_record
from backend.db import db_transaction, fetch_all, fetch_one

router = APIRouter(prefix="/api", tags=["student-portal"])


def _get_own_student(user: dict, student_ref: Optional[str] = None) -> dict:
    stu = resolve_student_record(user)
    if not stu:
        raise HTTPException(status_code=404, detail="Student profile not found for this account.")
    if student_ref and student_ref not in ("me", str(stu["id"]), str(stu["student_code"])):
        if user["role"] not in ("Super Admin", "Accountant"):
            raise HTTPException(status_code=403, detail="Access denied: Students can only access their own records.")
    return stu


class StudentQrPaymentPayload(BaseModel):
    installmentId: Optional[int] = None
    method: str = "UPI"
    amount: float
    upiRef: str = ""


class LeaveCreatePayload(BaseModel):
    leave_type: str = "Medical"
    from_date: str
    to_date: str
    reason: str


class AssignmentSubmitPayload(BaseModel):
    submission_url: str = ""
    notes: str = ""
    file_path: Optional[str] = None


class ProjectCreatePayload(BaseModel):
    title: str
    description: str = ""
    repo_url: str = ""
    due_date: Optional[str] = None


class ProjectTaskCreatePayload(BaseModel):
    project_id: int
    title: str
    milestone: str = "Core Build"
    due_date: Optional[str] = None


class DiaryCreatePayload(BaseModel):
    entry_date: str
    title: str
    activity: str
    hours: float = 6.0
    learning: str = ""
    organization: str = "Streamline Tech Labs"


class QueryCreatePayload(BaseModel):
    subject: str
    category: str = "Academic"
    priority: str = "Medium"
    message: str


class ChallengeSubmitPayload(BaseModel):
    language: str = "python"
    solution_text: str


class JobApplyPayload(BaseModel):
    opportunity_id: int
    resume_url: str = ""
    cover_note: str = ""


class OfferRespondPayload(BaseModel):
    decision: str  # Accepted | Declined


@router.get("/students/me")
def get_my_student_profile(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    branch = fetch_one("SELECT name FROM branches WHERE id = %s", (stu["branch_id"],))
    course = fetch_one("SELECT name, duration FROM courses WHERE id = %s", (stu["course_id"],))
    return {
        "ok": True,
        "student": {
            **stu,
            "branch": branch["name"] if branch else "Pune",
            "course_name": course["name"] if course else "",
            "duration": course["duration"] if course else "",
        },
    }


@router.get("/students/me/batches")
def get_my_batches(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    batches = fetch_all(
        """
        SELECT b.*, c.name AS course_name, br.name AS branch_name, e.name AS trainer_name
        FROM batches b
        JOIN courses c ON c.id = b.course_id
        JOIN branches br ON br.id = b.branch_id
        LEFT JOIN employees e ON e.id = b.trainer_id
        WHERE b.branch_id = %s AND b.course_id = %s
        ORDER BY b.id DESC
        """,
        (stu["branch_id"], stu["course_id"]),
    )
    return {"ok": True, "batches": batches}


@router.get("/dashboard")
def student_dashboard(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    att = fetch_all("SELECT status FROM attendance_records WHERE student_id = %s", (stu["id"],))
    present = sum(1 for a in att if a["status"] in ("Present", "Late"))
    att_pct = round((present / len(att)) * 100) if att else 100
    pending_insts = fetch_all(
        "SELECT * FROM student_installments WHERE student_id = %s AND status != 'Paid' ORDER BY due_date",
        (stu["id"],),
    )
    asgns = fetch_all("SELECT id, title, due_date FROM assignments WHERE branch_id = %s", (stu["branch_id"],))
    return {
        "ok": True,
        "student": stu,
        "attendance_pct": att_pct,
        "pending_installments": pending_insts,
        "assignments_count": len(asgns),
    }


@router.get("/students/{student_ref}/fees/structure")
def my_fee_structure(student_ref: str, user: dict = Depends(require_roles("Student", "Super Admin", "Accountant"))):
    stu = _get_own_student(user, student_ref) if user["role"] == "Student" else fetch_one(
        "SELECT * FROM students WHERE id = %s OR student_code = %s", (student_ref, student_ref)
    )
    if not stu:
        raise HTTPException(status_code=404, detail="Student not found.")
    crs = fetch_one("SELECT * FROM courses WHERE id = %s", (stu["course_id"],))
    return {"ok": True, "student": stu, "course": crs}


@router.get("/students/{student_ref}/fees/installments")
def my_fee_installments(student_ref: str, user: dict = Depends(require_roles("Student", "Super Admin", "Accountant"))):
    stu = _get_own_student(user, student_ref) if user["role"] == "Student" else fetch_one(
        "SELECT * FROM students WHERE id = %s OR student_code = %s", (student_ref, student_ref)
    )
    if not stu:
        raise HTTPException(status_code=404, detail="Student not found.")
    rows = fetch_all("SELECT * FROM student_installments WHERE student_id = %s ORDER BY installment_no, id", (stu["id"],))
    return {"ok": True, "installments": rows}


@router.get("/students/{student_ref}/fees/payments")
def my_fee_payments(student_ref: str, user: dict = Depends(require_roles("Student", "Super Admin", "Accountant"))):
    stu = _get_own_student(user, student_ref) if user["role"] == "Student" else fetch_one(
        "SELECT * FROM students WHERE id = %s OR student_code = %s", (student_ref, student_ref)
    )
    if not stu:
        raise HTTPException(status_code=404, detail="Student not found.")
    rows = fetch_all("SELECT * FROM fee_payments WHERE student_id = %s ORDER BY payment_date DESC, id DESC", (stu["id"],))
    return {"ok": True, "payments": rows}


@router.post("/students/{student_ref}/fees/payments")
def submit_student_qr_payment(
    student_ref: str,
    payload: StudentQrPaymentPayload,
    user: dict = Depends(require_roles("Student")),
):
    stu = _get_own_student(user, student_ref)
    if payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be greater than 0.")
    clean_ref = payload.upiRef.strip()
    if not re.fullmatch(r"[A-Za-z0-9]{10,30}", clean_ref):
        raise HTTPException(
            status_code=400,
            detail="Valid UTR / Transaction ID (10-30 alphanumeric chars) is required before generating a receipt.",
        )
    dup = fetch_one("SELECT id FROM fee_payments WHERE reference_no = %s", (clean_ref,))
    if dup:
        raise HTTPException(status_code=409, detail="This UTR reference has already been used.")

    mode = payload.method if payload.method in ("Cash", "UPI", "Bank Transfer", "Online") else "UPI"
    receipt_no = f"RCP-{int(time.time() * 1000) % 1000000}"
    txn_code = f"TXN-{int(time.time() * 1000) % 1000000}"

    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO fee_payments (receipt_no, student_id, installment_id, branch_id, amount, payment_type, payment_mode, reference_no, payment_date, notes, recorded_by)
            VALUES (%s, %s, %s, %s, %s, 'Online', %s, %s, CURDATE(), 'UPI QR Student Payment', %s)
            """,
            (receipt_no, stu["id"], payload.installmentId, stu["branch_id"], payload.amount, mode, clean_ref, user["id"]),
        )
        pay_id = cur.lastrowid

        if payload.installmentId:
            cur.execute(
                """
                UPDATE student_installments
                SET paid_amount = amount, paid_date = CURDATE(), receipt_no = %s, payment_mode = %s, status = 'Paid'
                WHERE id = %s AND student_id = %s
                """,
                (receipt_no, mode, payload.installmentId, stu["id"]),
            )

        next_paid = float(stu["paid_amount"] or 0) + float(payload.amount)
        net_payable = max(0.0, float(stu["total_fee"] or 0) - float(stu["concession"] or 0))
        next_status = "Paid" if next_paid >= net_payable else "Partial"
        cur.execute("UPDATE students SET paid_amount = %s, fee_status = %s WHERE id = %s", (next_paid, next_status, stu["id"]))

        cur.execute(
            """
            INSERT INTO financial_transactions (txn_code, txn_date, txn_type, branch_id, party_name, amount, payment_mode, reference_no, status, created_by)
            VALUES (%s, CURDATE(), 'Fee', %s, %s, %s, %s, %s, 'Completed', %s)
            """,
            (txn_code, stu["branch_id"], f"{stu['name']} ({stu['student_code']})", payload.amount, mode, clean_ref, user["id"]),
        )

    return {"ok": True, "receipt_no": receipt_no, "txn_code": txn_code, "status": "Paid"}


@router.get("/courses/enrolled")
def get_enrolled_courses(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    rows = fetch_all("SELECT * FROM courses WHERE id = %s", (stu["course_id"],))
    return {"ok": True, "courses": rows}


@router.get("/courses/syllabus")
def get_course_syllabus(user: dict = Depends(require_roles("Student", "Trainer", "Super Admin", "Branch Owner"))):
    if user["role"] == "Student":
        stu = _get_own_student(user)
        rows = fetch_all("SELECT * FROM syllabus_modules WHERE course_id = %s ORDER BY id", (stu["course_id"],))
    else:
        rows = fetch_all("SELECT * FROM syllabus_modules ORDER BY id")
    return {"ok": True, "syllabus": rows}


@router.get("/timetable")
def get_timetable(user: dict = Depends(require_roles("Student", "Trainer", "Super Admin", "Branch Owner"))):
    if user["role"] == "Student":
        stu = _get_own_student(user)
        rows = fetch_all("SELECT * FROM timetable_slots WHERE branch_id = %s ORDER BY class_date DESC, id DESC", (stu["branch_id"],))
    else:
        rows = fetch_all("SELECT * FROM timetable_slots ORDER BY class_date DESC, id DESC")
    return {"ok": True, "timetable": rows}


@router.get("/trainers")
def list_course_trainers(user: dict = Depends(get_current_user)):
    rows = fetch_all(
        "SELECT e.id, e.emp_code, e.name, e.designation, b.name AS branch FROM employees e JOIN branches b ON b.id = e.branch_id WHERE e.is_active = 1 ORDER BY e.id"
    )
    return {"ok": True, "trainers": rows}


@router.get("/attendance")
def my_attendance(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    rows = fetch_all("SELECT * FROM attendance_records WHERE student_id = %s ORDER BY class_date DESC, id DESC", (stu["id"],))
    return {"ok": True, "records": rows}


@router.get("/attendance/leaves")
def my_leaves(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    rows = fetch_all("SELECT * FROM leave_requests WHERE student_id = %s ORDER BY id DESC", (stu["id"],))
    return {"ok": True, "leaves": rows}


@router.post("/attendance/leaves")
def submit_leave(payload: LeaveCreatePayload, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    code = f"LVE-{int(time.time() * 1000) % 1000000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO leave_requests (leave_code, user_id, student_id, branch_id, role_type, leave_type, from_date, to_date, reason, status)
            VALUES (%s, %s, %s, %s, 'Student', %s, %s, %s, %s, 'Pending')
            """,
            (code, user["id"], stu["id"], stu["branch_id"], payload.leave_type, payload.from_date, payload.to_date, payload.reason.strip()),
        )
        lid = cur.lastrowid
        cur.execute(
            """
            INSERT INTO approval_requests (approval_code, request_type, entity_type, entity_id, branch_id, title, details, status, requested_by)
            VALUES (%s, 'Leave', 'leave_requests', %s, %s, %s, %s, 'Pending', %s)
            """,
            (f"APR-{int(time.time() * 1000) % 1000000}", lid, stu["branch_id"], f"Student Leave: {stu['name']}", payload.reason.strip(), user["id"]),
        )
    return {"ok": True, "leave_code": code, "status": "Pending"}


@router.delete("/attendance/leaves/{leave_id}")
def cancel_leave(leave_id: int, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    row = fetch_one("SELECT id, status FROM leave_requests WHERE id = %s AND student_id = %s", (leave_id, stu["id"]))
    if not row:
        raise HTTPException(status_code=404, detail="Leave request not found.")
    if row["status"] != "Pending":
        raise HTTPException(status_code=400, detail="Only pending leave requests can be cancelled.")
    with db_transaction() as (_conn, cur):
        cur.execute("DELETE FROM leave_requests WHERE id = %s", (leave_id,))
    return {"ok": True}


@router.get("/assignments")
def list_student_assignments(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    rows = fetch_all(
        """
        SELECT a.*, s.id AS submission_id, s.status AS submission_status, s.marks_obtained, s.feedback, s.submission_url
        FROM assignments a
        LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = %s
        WHERE a.branch_id = %s
        ORDER BY a.due_date ASC, a.id DESC
        """,
        (stu["id"], stu["branch_id"]),
    )
    return {"ok": True, "assignments": rows}


@router.post("/assignments/{assignment_id}/submission")
@router.post("/assignments/{assignment_id}/submit")
def submit_assignment(assignment_id: int, payload: AssignmentSubmitPayload, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    asgn = fetch_one("SELECT id FROM assignments WHERE id = %s", (assignment_id,))
    if not asgn:
        raise HTTPException(status_code=404, detail="Assignment not found.")
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO assignment_submissions (assignment_id, student_id, submission_url, notes, file_path, status)
            VALUES (%s, %s, %s, %s, %s, 'Submitted')
            """,
            (assignment_id, stu["id"], payload.submission_url.strip(), payload.notes.strip(), payload.file_path),
        )
        sid = cur.lastrowid
    return {"ok": True, "submission_id": sid, "status": "Submitted"}


@router.get("/tests")
def list_tests(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    rows = fetch_all("SELECT * FROM assessments WHERE branch_id = %s ORDER BY assessment_date DESC", (stu["branch_id"],))
    return {"ok": True, "tests": rows}


@router.get("/marks")
def list_marks(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    rows = fetch_all(
        """
        SELECT ar.*, a.title, a.max_score, a.assessment_date
        FROM assessment_results ar
        JOIN assessments a ON a.id = ar.assessment_id
        WHERE ar.student_id = %s
        ORDER BY a.assessment_date DESC
        """,
        (stu["id"],),
    )
    return {"ok": True, "marks": rows}


@router.get("/projects")
def list_my_projects(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    rows = fetch_all("SELECT * FROM projects WHERE student_id = %s OR branch_id = %s ORDER BY id DESC", (stu["id"], stu["branch_id"]))
    return {"ok": True, "projects": rows}


@router.post("/projects")
def create_project(payload: ProjectCreatePayload, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    ref = f"PRJ-{int(time.time() * 1000) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO projects (reference, branch_id, student_id, title, description, repo_url, due_date, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, 'In Progress')
            """,
            (ref, stu["branch_id"], stu["id"], payload.title.strip(), payload.description.strip(), payload.repo_url.strip(), payload.due_date),
        )
        pid = cur.lastrowid
    return {"ok": True, "id": pid, "reference": ref}


@router.get("/projects/tasks")
def list_project_tasks(project_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    if project_id:
        rows = fetch_all("SELECT * FROM project_tasks WHERE project_id = %s ORDER BY id DESC", (project_id,))
    else:
        rows = fetch_all("SELECT * FROM project_tasks WHERE student_id = %s ORDER BY id DESC", (stu["id"],))
    return {"ok": True, "tasks": rows}


@router.post("/projects/tasks")
def create_project_task(payload: ProjectTaskCreatePayload, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO project_tasks (project_id, student_id, title, milestone, due_date, status) VALUES (%s, %s, %s, %s, %s, 'Todo')",
            (payload.project_id, stu["id"], payload.title.strip(), payload.milestone, payload.due_date),
        )
        tid = cur.lastrowid
    return {"ok": True, "id": tid}


@router.get("/internship")
def get_internship_overview(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    diaries = fetch_all("SELECT * FROM internship_diaries WHERE student_id = %s ORDER BY entry_date DESC, id DESC", (stu["id"],))
    offers = fetch_all("SELECT * FROM job_offers WHERE student_id = %s ORDER BY id DESC", (stu["id"],))
    return {"ok": True, "student": stu, "diaries": diaries, "offers": offers}


@router.get("/internship/diary")
def list_diary_entries(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    rows = fetch_all("SELECT * FROM internship_diaries WHERE student_id = %s ORDER BY entry_date DESC, id DESC", (stu["id"],))
    return {"ok": True, "entries": rows}


@router.post("/internship/diary")
def create_diary_entry(payload: DiaryCreatePayload, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO internship_diaries (student_id, branch_id, organization, entry_date, title, activity, hours, learning, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'Pending')
            """,
            (stu["id"], stu["branch_id"], payload.organization.strip(), payload.entry_date, payload.title.strip(), payload.activity.strip(), payload.hours, payload.learning.strip()),
        )
        did = cur.lastrowid
        create_notification(
            cur,
            target_role="Trainer",
            branch_id=int(stu["branch_id"]),
            alert_type="internship",
            title="New Internship Diary Entry",
            message=f"{stu['name']} submitted '{payload.title.strip()}' for verification.",
        )
    return {"ok": True, "id": did, "status": "Pending"}


@router.delete("/internship/diary/{entry_id}")
def delete_diary_entry(entry_id: int, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    row = fetch_one("SELECT id FROM internship_diaries WHERE id = %s AND student_id = %s", (entry_id, stu["id"]))
    if not row:
        raise HTTPException(status_code=404, detail="Diary entry not found.")
    with db_transaction() as (_conn, cur):
        cur.execute("DELETE FROM internship_diaries WHERE id = %s", (entry_id,))
    return {"ok": True}


@router.get("/challenges")
@router.get("/coding-challenges")
@router.get("/aptitude-challenges")
@router.get("/interview-challenges")
def list_challenges(user: dict = Depends(require_roles("Student"))):
    rows = fetch_all("SELECT * FROM student_challenges WHERE is_active = 1 ORDER BY id")
    return {"ok": True, "challenges": rows}


@router.post("/challenges/{challenge_id}/submission")
@router.post("/coding-challenges/{challenge_id}/submit")
@router.post("/aptitude-challenges/{challenge_id}/submit")
@router.post("/interview-challenges/{challenge_id}/submit")
def submit_challenge(challenge_id: int, payload: ChallengeSubmitPayload, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    ch = fetch_one("SELECT id, max_score FROM student_challenges WHERE id = %s", (challenge_id,))
    if not ch:
        raise HTTPException(status_code=404, detail="Challenge not found.")
    score = min(int(ch["max_score"]), max(40, len(payload.solution_text.strip()) % int(ch["max_score"]) + 50))
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO student_challenge_submissions (challenge_id, student_id, language, solution_text, score, status) VALUES (%s, %s, %s, %s, %s, 'Submitted')",
            (challenge_id, stu["id"], payload.language, payload.solution_text, score),
        )
        sid = cur.lastrowid
    return {"ok": True, "submission_id": sid, "score": score}


@router.get("/announcements")
def list_announcements(user: dict = Depends(get_current_user)):
    rows = fetch_all("SELECT * FROM announcements WHERE status = 'Active' ORDER BY pinned DESC, posted_on DESC, id DESC")
    return {"ok": True, "announcements": rows}


@router.get("/queries")
def list_student_queries(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    rows = fetch_all("SELECT * FROM support_queries WHERE student_id = %s ORDER BY id DESC", (stu["id"],))
    return {"ok": True, "queries": rows}


@router.post("/queries")
def create_student_query(payload: QueryCreatePayload, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    ref = f"QRY-{int(time.time() * 1000) % 1000000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO support_queries (reference, user_id, student_id, branch_id, requester_role, category, priority, subject, message, status, raised_on)
            VALUES (%s, %s, %s, %s, 'Student', %s, %s, %s, %s, 'Open', CURDATE())
            """,
            (ref, user["id"], stu["id"], stu["branch_id"], payload.category, payload.priority, payload.subject.strip(), payload.message.strip()),
        )
    return {"ok": True, "reference": ref, "status": "Open"}


@router.get("/certificates")
def list_certificates(user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user)
    rows = fetch_all("SELECT * FROM certificates WHERE student_id = %s ORDER BY issued_on DESC", (stu["id"],))
    return {"ok": True, "certificates": rows}


@router.put("/notifications/read-all")
def mark_all_notifications_read(user: dict = Depends(get_current_user)):
    with db_transaction() as (_conn, cur):
        cur.execute("UPDATE notifications SET is_read = 1 WHERE user_id = %s OR target_role = %s", (user["id"], user["role"]))
    return {"ok": True}


@router.get("/students/{student_ref}/industry/applications")
def my_job_applications(student_ref: str, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user, student_ref)
    rows = fetch_all(
        """
        SELECT ja.*, jo.opp_code, jo.title AS role_title, jo.kind, jo.location, jo.compensation, c.name AS company_name
        FROM job_applications ja
        JOIN job_opportunities jo ON jo.id = ja.opportunity_id
        JOIN companies c ON c.id = jo.company_id
        WHERE ja.student_id = %s
        ORDER BY ja.id DESC
        """,
        (stu["id"],),
    )
    return {"ok": True, "applications": rows}


@router.get("/students/{student_ref}/industry/interviews")
def my_interviews(student_ref: str, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user, student_ref)
    rows = fetch_all(
        """
        SELECT i.*, c.name AS company_name
        FROM interviews i
        JOIN companies c ON c.id = i.company_id
        WHERE i.student_id = %s
        ORDER BY i.scheduled_date DESC
        """,
        (stu["id"],),
    )
    return {"ok": True, "interviews": rows}


@router.get("/students/{student_ref}/industry/offers")
def my_job_offers(student_ref: str, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user, student_ref)
    rows = fetch_all(
        """
        SELECT o.*, c.name AS company_name
        FROM job_offers o
        JOIN companies c ON c.id = o.company_id
        WHERE o.student_id = %s
        ORDER BY o.id DESC
        """,
        (stu["id"],),
    )
    return {"ok": True, "offers": rows}


@router.post("/students/{student_ref}/industry/apply")
def apply_to_job(student_ref: str, payload: JobApplyPayload, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user, student_ref)
    opp = fetch_one("SELECT id, status FROM job_opportunities WHERE id = %s", (payload.opportunity_id,))
    if not opp or opp["status"] != "Open":
        raise HTTPException(status_code=400, detail="Job opportunity is closed or not found.")
    existing = fetch_one("SELECT id FROM job_applications WHERE opportunity_id = %s AND student_id = %s", (payload.opportunity_id, stu["id"]))
    if existing:
        raise HTTPException(status_code=409, detail="You have already applied for this opportunity.")
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO job_applications (opportunity_id, student_id, resume_url, cover_note, status) VALUES (%s, %s, %s, %s, 'Applied')",
            (payload.opportunity_id, stu["id"], payload.resume_url.strip(), payload.cover_note.strip()),
        )
        aid = cur.lastrowid
    return {"ok": True, "application_id": aid, "status": "Applied"}


@router.post("/students/{student_ref}/industry/offers/{offer_id}/respond")
def respond_to_offer(student_ref: str, offer_id: int, payload: OfferRespondPayload, user: dict = Depends(require_roles("Student"))):
    stu = _get_own_student(user, student_ref)
    if payload.decision not in ("Accepted", "Declined"):
        raise HTTPException(status_code=400, detail="Decision must be Accepted or Declined.")
    offer = fetch_one("SELECT id FROM job_offers WHERE id = %s AND student_id = %s", (offer_id, stu["id"]))
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found.")
    with db_transaction() as (_conn, cur):
        cur.execute("UPDATE job_offers SET status = %s WHERE id = %s", (payload.decision, offer_id))
    return {"ok": True, "status": payload.decision}
