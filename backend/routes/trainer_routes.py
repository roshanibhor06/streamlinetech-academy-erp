import json
import time
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from backend.audit_utils import create_notification, write_audit_log
from backend.auth import require_roles
from backend.db import db_transaction, fetch_all, fetch_one

router = APIRouter(prefix="/api/trainer", tags=["trainer"])


def _trainer_branch_filter(user: dict, branch_id: Optional[int]) -> Optional[int]:
    if user["role"] == "Super Admin":
        return branch_id
    return branch_id or user.get("primary_branch_id")


class AttendanceMarkPayload(BaseModel):
    batch_id: Optional[int] = None
    student_id: int
    class_date: str
    status: Literal["Present", "Absent", "Late"] = "Present"
    remarks: str = ""


class LessonCreatePayload(BaseModel):
    batch_id: int
    title: str
    lesson_date: Optional[str] = None
    duration_mins: int = 90
    resource_url: str = ""
    notes: str = ""
    status: Literal["Planned", "Completed", "Cancelled"] = "Planned"


class AssignmentCreatePayload(BaseModel):
    batch_id: Optional[int] = None
    title: str
    description: str = ""
    due_date: str
    max_marks: int = 100


class GradeSubmissionPayload(BaseModel):
    marks_obtained: int
    feedback: str = ""


class ProjectReviewPayload(BaseModel):
    status: Literal["In Progress", "Submitted", "Reviewed", "Completed"] = "Reviewed"
    mentor_comment: str = ""


class DiaryReviewPayload(BaseModel):
    status: Literal["Verified", "Needs Revision"]
    mentor_comment: str = ""


class DiaryCollegeSharePayload(BaseModel):
    entry_ids: list[int]
    college_name: str
    staff_name: str
    staff_email: str
    notes: str = ""


class TrainerClaimCreatePayload(BaseModel):
    batch_name: str = ""
    title: str
    claim_date: Optional[str] = None
    amount: float


@router.get("/dashboard")
def trainer_dashboard(
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Trainer", "Super Admin", "Branch Owner")),
):
    bid = _trainer_branch_filter(user, branch_id)
    where = "WHERE branch_id = %s" if bid else ""
    params = (bid,) if bid else ()
    batches = fetch_all(f"SELECT * FROM batches {where} ORDER BY id DESC", params)
    students = fetch_all(f"SELECT id, student_code, name, email, fee_status FROM students {where}", params)
    pending_diaries = fetch_all(
        f"SELECT COUNT(*) AS cnt FROM internship_diaries {'WHERE branch_id = %s AND' if bid else 'WHERE'} status = 'Pending'",
        params,
    )
    return {
        "ok": True,
        "batches_count": len(batches),
        "students_count": len(students),
        "pending_diaries_count": int(pending_diaries[0]["cnt"]) if pending_diaries else 0,
        "batches": batches,
    }


@router.get("/students")
def list_trainer_students(
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Trainer", "Super Admin", "Branch Owner")),
):
    bid = _trainer_branch_filter(user, branch_id)
    if bid:
        rows = fetch_all(
            "SELECT s.id, s.student_code, s.name, s.email, s.phone, b.name AS branch, c.name AS course FROM students s JOIN branches b ON b.id = s.branch_id JOIN courses c ON c.id = s.course_id WHERE s.branch_id = %s ORDER BY s.id",
            (bid,),
        )
    else:
        rows = fetch_all(
            "SELECT s.id, s.student_code, s.name, s.email, s.phone, b.name AS branch, c.name AS course FROM students s JOIN branches b ON b.id = s.branch_id JOIN courses c ON c.id = s.course_id ORDER BY s.id"
        )
    return {"ok": True, "students": rows}


@router.get("/batches")
def list_trainer_batches(
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Trainer", "Super Admin", "Branch Owner")),
):
    bid = _trainer_branch_filter(user, branch_id)
    if bid:
        rows = fetch_all("SELECT * FROM batches WHERE branch_id = %s ORDER BY id DESC", (bid,))
    else:
        rows = fetch_all("SELECT * FROM batches ORDER BY id DESC")
    return {"ok": True, "batches": rows}


@router.get("/attendance")
def list_attendance(
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Trainer", "Super Admin", "Branch Owner")),
):
    bid = _trainer_branch_filter(user, branch_id)
    if bid:
        rows = fetch_all(
            "SELECT a.*, s.name AS student_name, s.student_code FROM attendance_records a JOIN students s ON s.id = a.student_id WHERE a.branch_id = %s ORDER BY a.class_date DESC, a.id DESC",
            (bid,),
        )
    else:
        rows = fetch_all(
            "SELECT a.*, s.name AS student_name, s.student_code FROM attendance_records a JOIN students s ON s.id = a.student_id ORDER BY a.class_date DESC, a.id DESC"
        )
    return {"ok": True, "attendance": rows}


@router.post("/attendance")
def mark_attendance(payload: AttendanceMarkPayload, user: dict = Depends(require_roles("Trainer", "Super Admin"))):
    stu = fetch_one("SELECT id, branch_id, name FROM students WHERE id = %s", (payload.student_id,))
    if not stu:
        raise HTTPException(status_code=404, detail="Student not found.")
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO attendance_records (branch_id, batch_id, student_id, class_date, status, marked_by, remarks) VALUES (%s, %s, %s, %s, %s, %s, %s)",
            (stu["branch_id"], payload.batch_id, stu["id"], payload.class_date, payload.status, user["id"], payload.remarks.strip()),
        )
        aid = cur.lastrowid
    return {"ok": True, "id": aid, "status": payload.status}


@router.get("/lessons")
def list_lessons(
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Trainer", "Super Admin", "Branch Owner")),
):
    bid = _trainer_branch_filter(user, branch_id)
    if bid:
        rows = fetch_all("SELECT * FROM lessons WHERE branch_id = %s ORDER BY id DESC", (bid,))
    else:
        rows = fetch_all("SELECT * FROM lessons ORDER BY id DESC")
    return {"ok": True, "lessons": rows}


@router.post("/lessons")
def create_lesson(payload: LessonCreatePayload, user: dict = Depends(require_roles("Trainer", "Super Admin"))):
    batch = fetch_one("SELECT id, branch_id, trainer_id FROM batches WHERE id = %s", (payload.batch_id,))
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found.")
    code = f"LES-{int(time.time() * 1000) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO lessons (lesson_code, branch_id, batch_id, trainer_id, title, lesson_date, duration_mins, resource_url, notes, status) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
            (code, batch["branch_id"], batch["id"], batch.get("trainer_id"), payload.title.strip(), payload.lesson_date, payload.duration_mins, payload.resource_url.strip(), payload.notes.strip(), payload.status),
        )
        lid = cur.lastrowid
    return {"ok": True, "id": lid, "lesson_code": code}


@router.delete("/lessons/{lesson_id}")
def delete_lesson(lesson_id: int, user: dict = Depends(require_roles("Trainer", "Super Admin"))):
    with db_transaction() as (_conn, cur):
        cur.execute("DELETE FROM lessons WHERE id = %s", (lesson_id,))
    return {"ok": True}


@router.get("/assignments")
def list_trainer_assignments(
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Trainer", "Super Admin", "Branch Owner")),
):
    bid = _trainer_branch_filter(user, branch_id)
    if bid:
        rows = fetch_all("SELECT * FROM assignments WHERE branch_id = %s ORDER BY id DESC", (bid,))
    else:
        rows = fetch_all("SELECT * FROM assignments ORDER BY id DESC")
    subs = fetch_all(
        "SELECT s.*, st.name AS student_name, st.student_code FROM assignment_submissions s JOIN students st ON st.id = s.student_id ORDER BY s.id DESC"
    )
    return {"ok": True, "assignments": rows, "submissions": subs}


@router.post("/assignments")
def create_assignment(payload: AssignmentCreatePayload, user: dict = Depends(require_roles("Trainer", "Super Admin"))):
    bid = user.get("primary_branch_id") or 1
    if payload.batch_id:
        b = fetch_one("SELECT branch_id FROM batches WHERE id = %s", (payload.batch_id,))
        if b:
            bid = b["branch_id"]
    ref = f"ASG-{int(time.time() * 1000) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO assignments (reference, branch_id, batch_id, title, description, assigned_on, due_date, max_marks, status) VALUES (%s, %s, %s, %s, %s, CURDATE(), %s, %s, 'Active')",
            (ref, bid, payload.batch_id, payload.title.strip(), payload.description.strip(), payload.due_date, payload.max_marks),
        )
        aid = cur.lastrowid
    return {"ok": True, "id": aid, "reference": ref}


@router.post("/assignments/submissions/{submission_id}/grade")
def grade_assignment_submission(
    submission_id: int,
    payload: GradeSubmissionPayload,
    user: dict = Depends(require_roles("Trainer", "Super Admin")),
):
    sub = fetch_one("SELECT id, student_id FROM assignment_submissions WHERE id = %s", (submission_id,))
    if not sub:
        raise HTTPException(status_code=404, detail="Submission not found.")
    with db_transaction() as (_conn, cur):
        cur.execute(
            "UPDATE assignment_submissions SET marks_obtained = %s, feedback = %s, graded_by = %s, status = 'Graded' WHERE id = %s",
            (payload.marks_obtained, payload.feedback.strip(), user["id"], submission_id),
        )
    return {"ok": True, "status": "Graded"}


@router.get("/projects")
def list_trainer_projects(user: dict = Depends(require_roles("Trainer", "Super Admin", "Branch Owner"))):
    rows = fetch_all(
        "SELECT p.*, s.name AS student_name, b.name AS branch_name FROM projects p LEFT JOIN students s ON s.id = p.student_id JOIN branches b ON b.id = p.branch_id ORDER BY p.id DESC"
    )
    return {"ok": True, "projects": rows}


@router.post("/projects/{project_id}/review")
@router.patch("/projects/{project_id}/review")
def review_project(project_id: int, payload: ProjectReviewPayload, user: dict = Depends(require_roles("Trainer", "Super Admin"))):
    with db_transaction() as (_conn, cur):
        cur.execute(
            "UPDATE projects SET status = %s, mentor_comment = %s WHERE id = %s",
            (payload.status, payload.mentor_comment.strip(), project_id),
        )
    return {"ok": True, "status": payload.status}


@router.get("/internships/diary")
def list_trainer_diaries(user: dict = Depends(require_roles("Trainer", "Super Admin", "Branch Owner"))):
    rows = fetch_all(
        "SELECT d.*, s.name AS student_name, s.student_code FROM internship_diaries d JOIN students s ON s.id = d.student_id ORDER BY d.entry_date DESC, d.id DESC"
    )
    shares = fetch_all("SELECT * FROM diary_college_shares ORDER BY id DESC")
    return {"ok": True, "entries": rows, "shares": shares}


@router.post("/internships/diary/{entry_id}/review")
@router.patch("/internships/diary/{entry_id}/review")
def review_diary_entry(entry_id: int, payload: DiaryReviewPayload, user: dict = Depends(require_roles("Trainer", "Super Admin"))):
    row = fetch_one("SELECT id, student_id, branch_id, title FROM internship_diaries WHERE id = %s", (entry_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Diary entry not found.")
    with db_transaction() as (_conn, cur):
        cur.execute(
            "UPDATE internship_diaries SET status = %s, mentor_comment = %s, verified_by = %s, verified_at = NOW() WHERE id = %s",
            (payload.status, payload.mentor_comment.strip(), user["id"], entry_id),
        )
        create_notification(
            cur,
            target_role="Student",
            branch_id=int(row["branch_id"]),
            alert_type="internship",
            title=f"Internship Diary {payload.status}",
            message=f"Mentor marked '{row['title']}' as {payload.status}.",
        )
    return {"ok": True, "status": payload.status}


@router.post("/internships/share-college")
def share_verified_diaries(payload: DiaryCollegeSharePayload, user: dict = Depends(require_roles("Trainer", "Super Admin"))):
    if not payload.entry_ids:
        raise HTTPException(status_code=400, detail="Select at least one verified diary entry.")
    ph = ",".join(["%s"] * len(payload.entry_ids))
    verified = fetch_all(
        f"SELECT id, student_id FROM internship_diaries WHERE id IN ({ph}) AND status = 'Verified'",
        tuple(payload.entry_ids),
    )
    if not verified:
        raise HTTPException(status_code=400, detail="Only Verified diary entries can be shared with college staff.")
    share_code = f"SHR-{int(time.time() * 1000) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO diary_college_shares (share_code, student_id, college_name, staff_name, staff_email, entry_ids_json, notes, shared_by, shared_on, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, CURDATE(), 'Sent')
            """,
            (share_code, verified[0]["student_id"], payload.college_name.strip(), payload.staff_name.strip(), payload.staff_email.strip(), json.dumps([v["id"] for v in verified]), payload.notes.strip(), user.get("name") or "Trainer"),
        )
    return {"ok": True, "share_code": share_code, "shared_count": len(verified)}


@router.get("/claims")
def list_trainer_claims(user: dict = Depends(require_roles("Trainer", "Super Admin", "Accountant"))):
    if user["role"] in ("Trainer", "Trainer / Mentor"):
        rows = fetch_all("SELECT * FROM trainer_claims WHERE user_id = %s ORDER BY id DESC", (user["id"],))
    else:
        rows = fetch_all("SELECT * FROM trainer_claims ORDER BY id DESC")
    return {"ok": True, "claims": rows}


@router.post("/claims")
def submit_trainer_claim(payload: TrainerClaimCreatePayload, user: dict = Depends(require_roles("Trainer", "Super Admin"))):
    if payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Claim amount must be greater than 0.")
    bid = user.get("primary_branch_id") or 1
    emp = fetch_one("SELECT id FROM employees WHERE user_id = %s LIMIT 1", (user["id"],))
    claim_code = f"CLM-{int(time.time() * 1000) % 100000}"
    apr_code = f"APR-{int(time.time() * 1000) % 1000000}"
    claim_date = (payload.claim_date or "").strip() or time.strftime("%Y-%m-%d")
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO trainer_claims (claim_code, trainer_id, user_id, branch_id, batch_name, title, claim_date, amount, status) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'Pending')",
            (claim_code, emp["id"] if emp else None, user["id"], bid, payload.batch_name.strip(), payload.title.strip(), claim_date, payload.amount),
        )
        cid = cur.lastrowid
        cur.execute(
            "INSERT INTO approval_requests (approval_code, request_type, entity_type, entity_id, branch_id, title, details, amount, status, requested_by) VALUES (%s, 'Trainer Claim', 'trainer_claims', %s, %s, %s, %s, %s, 'Pending', %s)",
            (apr_code, cid, bid, f"Trainer Claim: {payload.title.strip()}", f"Batch: {payload.batch_name}", payload.amount, user["id"]),
        )
        write_audit_log(
            cur,
            actor=user,
            action="SUBMIT_TRAINER_CLAIM",
            entity_type="trainer_claims",
            entity_id=claim_code,
            branch_id=int(bid),
            new_values={"amount": payload.amount, "title": payload.title},
        )
    return {"ok": True, "claim_code": claim_code, "status": "Pending"}
