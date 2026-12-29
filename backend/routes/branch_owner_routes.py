import time
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from backend.audit_utils import create_notification, write_audit_log
from backend.auth import require_roles, resolve_finance_branch_scope
from backend.db import db_transaction, fetch_all, fetch_one

router = APIRouter(prefix="/api/v1", tags=["branch-owner-operations"])


def _bo_read_scope(user: dict, branch_id: Optional[int]) -> list[int]:
    if user["role"] == "Super Admin":
        if branch_id is not None:
            return [int(branch_id)]
        rows = fetch_all("SELECT id FROM branches WHERE is_active = 1 ORDER BY id")
        return [int(r["id"]) for r in rows]
    return resolve_finance_branch_scope(user, branch_id)


def _bo_write_branch(user: dict, branch_id: Optional[int]) -> int:
    if user["role"] == "Super Admin":
        if branch_id:
            return int(branch_id)
        row = fetch_one("SELECT id FROM branches WHERE is_active = 1 ORDER BY id LIMIT 1")
        if not row:
            raise HTTPException(status_code=400, detail="No active branch found.")
        return int(row["id"])
    primary = user.get("primary_branch_id")
    if not primary:
        raise HTTPException(status_code=403, detail="No primary branch assigned.")
    if branch_id is not None and int(branch_id) != int(primary):
        raise HTTPException(status_code=403, detail="Branch Owner can only modify records in their own primary branch.")
    return int(primary)


def _in_clause(column: str, branch_ids: list[int]):
    ph = ",".join(["%s"] * len(branch_ids))
    return f"{column} IN ({ph})", tuple(branch_ids)


def _resolve_course_id(course_id: Optional[int], course_name: Optional[str]) -> int:
    if course_id:
        row = fetch_one("SELECT id FROM courses WHERE id = %s", (course_id,))
        if row:
            return int(row["id"])
    if course_name:
        row = fetch_one("SELECT id FROM courses WHERE name = %s OR course_code = %s LIMIT 1", (course_name, course_name))
        if row:
            return int(row["id"])
    row = fetch_one("SELECT id FROM courses WHERE is_active = 1 ORDER BY id LIMIT 1")
    if not row:
        raise HTTPException(status_code=400, detail="No active course found.")
    return int(row["id"])


def _resolve_batch_id(batch_id: Optional[int], batch_name: Optional[str], branch_id: int) -> Optional[int]:
    if batch_id:
        return int(batch_id)
    if batch_name:
        row = fetch_one(
            "SELECT id FROM batches WHERE (name = %s OR batch_code = %s) AND branch_id = %s LIMIT 1",
            (batch_name, batch_name, branch_id),
        )
        if row:
            return int(row["id"])
        row2 = fetch_one("SELECT id FROM batches WHERE name = %s OR batch_code = %s LIMIT 1", (batch_name, batch_name))
        if row2:
            return int(row2["id"])
    return None


def _resolve_student_id(student_id: Optional[int], student_code: Optional[str]) -> int:
    if student_id:
        row = fetch_one("SELECT id FROM students WHERE id = %s", (student_id,))
        if row:
            return int(row["id"])
    if student_code:
        row = fetch_one("SELECT id FROM students WHERE student_code = %s OR name = %s LIMIT 1", (student_code, student_code))
        if row:
            return int(row["id"])
    raise HTTPException(status_code=404, detail="Student not found.")


def _resolve_trainer_id(trainer_id: Optional[int], trainer_name: Optional[str]) -> Optional[int]:
    if trainer_id:
        return int(trainer_id)
    if trainer_name:
        row = fetch_one(
            "SELECT id FROM employees WHERE name = %s OR emp_code = %s LIMIT 1",
            (trainer_name, trainer_name),
        )
        if row:
            return int(row["id"])
    return None


# ---------------- Dashboard Summary ----------------
@router.get("/dashboard")
def branch_owner_dashboard(
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Super Admin", "Branch Owner")),
):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("branch_id", branch_ids)

    stu_count = fetch_one(f"SELECT COUNT(*) AS cnt FROM students WHERE {clause}", params)
    emp_count = fetch_one(f"SELECT COUNT(*) AS cnt FROM employees WHERE {clause} AND is_active = 1", params)
    batch_count = fetch_one(f"SELECT COUNT(*) AS cnt FROM batches WHERE {clause} AND status IN ('Running','Upcoming')", params)
    course_count = fetch_one("SELECT COUNT(*) AS cnt FROM courses WHERE is_active = 1")
    fee_row = fetch_one(
        f"""
        SELECT COALESCE(SUM(CASE WHEN txn_type = 'Fee' AND status = 'Completed' THEN amount ELSE 0 END), 0) AS collected,
               COALESCE(SUM(CASE WHEN txn_type = 'Expense' AND status IN ('Completed','Pending') THEN amount ELSE 0 END), 0) AS expenses
        FROM financial_transactions WHERE {clause}
        """,
        params,
    )
    due_row = fetch_one(
        f"""
        SELECT COALESCE(SUM(fi.amount - fi.paid_amount), 0) AS pending
        FROM student_installments fi
        JOIN students s ON s.id = fi.student_id
        WHERE s.{clause} AND fi.status IN ('Pending','Partial','Overdue')
        """,
        params,
    )
    att_row = fetch_one(
        f"""
        SELECT COUNT(*) AS total,
               SUM(CASE WHEN status IN ('Present','Late') THEN 1 ELSE 0 END) AS present
        FROM attendance_records WHERE {clause}
        """,
        params,
    )
    queries_row = fetch_one(f"SELECT COUNT(*) AS cnt FROM support_queries WHERE {clause} AND status IN ('Open','In Review')", params)
    events = fetch_all(
        f"SELECT id, title, event_date, start_time, venue, status FROM branch_events WHERE {clause} ORDER BY event_date ASC LIMIT 6",
        params,
    )
    att_pct = round(100.0 * float(att_row["present"] or 0) / float(att_row["total"] or 1), 1) if att_row and att_row["total"] else 0.0

    return {
        "ok": True,
        "branch_ids": branch_ids,
        "kpis": {
            "total_students": int(stu_count["cnt"] or 0),
            "active_trainers": int(emp_count["cnt"] or 0),
            "running_batches": int(batch_count["cnt"] or 0),
            "total_courses": int(course_count["cnt"] or 0),
            "fees_collected": float(fee_row["collected"] or 0),
            "fees_pending": float(due_row["pending"] or 0),
            "branch_expenses": float(fee_row["expenses"] or 0),
            "attendance_rate": att_pct,
            "open_grievances": int(queries_row["cnt"] or 0),
        },
        "upcoming_events": events,
    }


# ---------------- Courses & Syllabus ----------------
class CoursePayload(BaseModel):
    code: Optional[str] = None
    name: str
    duration: str = "6 Months"
    tuition_fee: Optional[float] = None
    lab_fee: float = 0.0
    exam_fee: float = 0.0
    total_fee: float = 0.0
    is_active: bool = True


@router.get("/courses")
def list_courses(_user: dict = Depends(require_roles("Super Admin", "Branch Owner", "Accountant"))):
    rows = fetch_all(
        """
        SELECT id, course_code AS code, name, duration, tuition_fee, lab_fee, exam_fee, total_fee, is_active,
               CASE WHEN is_active = 1 THEN 'Active' ELSE 'Inactive' END AS status
        FROM courses
        ORDER BY id DESC
        """
    )
    return {"ok": True, "items": rows}


@router.post("/courses")
def create_course(payload: CoursePayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Course name is required.")
    code = (payload.code or f"CRS-{int(time.time()) % 100000}").strip().upper()
    tuition = payload.tuition_fee if payload.tuition_fee is not None else max(0.0, payload.total_fee - payload.lab_fee - payload.exam_fee)
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO courses (course_code, name, duration, tuition_fee, lab_fee, exam_fee, is_active) VALUES (%s, %s, %s, %s, %s, %s, %s)",
            (code, name, payload.duration, tuition, payload.lab_fee, payload.exam_fee, 1 if payload.is_active else 0),
        )
        cid = cur.lastrowid
        write_audit_log(cur, actor=user, action="CREATE_COURSE", entity_type="courses", entity_id=code, new_values={"name": name, "tuition_fee": tuition})
    return {"ok": True, "item": fetch_one("SELECT id, course_code AS code, name, duration, total_fee, is_active FROM courses WHERE id = %s", (cid,))}


@router.put("/courses/{course_id}")
def update_course(course_id: int, payload: CoursePayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    existing = fetch_one("SELECT * FROM courses WHERE id = %s", (course_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Course not found.")
    tuition = payload.tuition_fee if payload.tuition_fee is not None else max(0.0, payload.total_fee - payload.lab_fee - payload.exam_fee)
    with db_transaction() as (_conn, cur):
        cur.execute(
            "UPDATE courses SET name = %s, duration = %s, tuition_fee = %s, lab_fee = %s, exam_fee = %s, is_active = %s WHERE id = %s",
            (payload.name.strip(), payload.duration, tuition, payload.lab_fee, payload.exam_fee, 1 if payload.is_active else 0, course_id),
        )
        write_audit_log(cur, actor=user, action="UPDATE_COURSE", entity_type="courses", entity_id=existing["course_code"], new_values={"name": payload.name})
    return {"ok": True, "item": fetch_one("SELECT id, course_code AS code, name, duration, total_fee, is_active FROM courses WHERE id = %s", (course_id,))}


@router.delete("/courses/{course_id}")
def delete_course(course_id: int, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    existing = fetch_one("SELECT * FROM courses WHERE id = %s", (course_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Course not found.")
    with db_transaction() as (_conn, cur):
        cur.execute("UPDATE courses SET is_active = 0 WHERE id = %s", (course_id,))
        write_audit_log(cur, actor=user, action="DEACTIVATE_COURSE", entity_type="courses", entity_id=existing["course_code"])
    return {"ok": True}


class SyllabusPayload(BaseModel):
    course_id: Optional[int] = None
    course: Optional[str] = None
    branch_id: Optional[int] = None
    title: str
    topics: Optional[str] = None
    hours: float = 4.0
    completion_pct: int = 0
    status: str = "Pending"


@router.get("/syllabus")
def list_syllabus(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("sm.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT sm.*, c.name AS course, b.name AS branch
        FROM syllabus_modules sm
        JOIN courses c ON c.id = sm.course_id
        LEFT JOIN branches b ON b.id = sm.branch_id
        WHERE (sm.branch_id IS NULL OR {clause})
        ORDER BY sm.id DESC
        """,
        params,
    )
    return {"ok": True, "items": rows}


@router.post("/syllabus")
def create_syllabus(payload: SyllabusPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    cid = _resolve_course_id(payload.course_id, payload.course)
    code = f"SYL-{int(time.time()) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO syllabus_modules (module_code, branch_id, course_id, title, topics, hours, completion_pct, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (code, bid, cid, payload.title.strip(), payload.topics, payload.hours, payload.completion_pct, payload.status),
        )
        sid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM syllabus_modules WHERE id = %s", (sid,))}


# ---------------- Batches ----------------
class BatchPayload(BaseModel):
    name: str
    course_id: Optional[int] = None
    course: Optional[str] = None
    branch_id: Optional[int] = None
    trainer_id: Optional[int] = None
    trainer: Optional[str] = None
    capacity: int = 30
    schedule_time: Optional[str] = "09:30 AM - 11:30 AM"
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    status: str = "Running"


@router.get("/batches")
def list_batches(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("bt.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT bt.*, c.name AS course, b.name AS branch, COALESCE(e.name, 'Unassigned') AS trainer
        FROM batches bt
        JOIN courses c ON c.id = bt.course_id
        JOIN branches b ON b.id = bt.branch_id
        LEFT JOIN employees e ON e.id = bt.trainer_id
        WHERE {clause}
        ORDER BY bt.id DESC
        """,
        params,
    )
    return {"ok": True, "items": rows}


@router.post("/batches")
def create_batch(payload: BatchPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    cid = _resolve_course_id(payload.course_id, payload.course)
    tid = _resolve_trainer_id(payload.trainer_id, payload.trainer)
    code = f"BAT-{int(time.time()) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO batches (batch_code, branch_id, course_id, name, trainer_id, capacity, schedule_time, start_date, end_date, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (code, bid, cid, payload.name.strip(), tid, payload.capacity, payload.schedule_time, payload.start_date or date.today().isoformat(), payload.end_date, payload.status),
        )
        bat_id = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM batches WHERE id = %s", (bat_id,))}


@router.put("/batches/{batch_id}")
def update_batch(batch_id: int, payload: BatchPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    existing = fetch_one("SELECT * FROM batches WHERE id = %s", (batch_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Batch not found.")
    _bo_write_branch(user, existing["branch_id"])
    cid = _resolve_course_id(payload.course_id, payload.course)
    tid = _resolve_trainer_id(payload.trainer_id, payload.trainer)
    with db_transaction() as (_conn, cur):
        cur.execute(
            "UPDATE batches SET course_id = %s, name = %s, trainer_id = %s, capacity = %s, schedule_time = %s, status = %s WHERE id = %s",
            (cid, payload.name.strip(), tid, payload.capacity, payload.schedule_time, payload.status, batch_id),
        )
    return {"ok": True, "item": fetch_one("SELECT * FROM batches WHERE id = %s", (batch_id,))}


@router.delete("/batches/{batch_id}")
def delete_batch(batch_id: int, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    existing = fetch_one("SELECT * FROM batches WHERE id = %s", (batch_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Batch not found.")
    _bo_write_branch(user, existing["branch_id"])
    with db_transaction() as (_conn, cur):
        cur.execute("DELETE FROM batches WHERE id = %s", (batch_id,))
    return {"ok": True}


# ---------------- Trainers & Allocations ----------------
class TrainerPayload(BaseModel):
    name: str
    designation: str = "Trainer"
    bank_account_masked: Optional[str] = None
    branch_id: Optional[int] = None
    is_active: bool = True


@router.get("/trainers")
def list_trainers(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("e.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT e.id, e.emp_code AS trainerCode, e.name, u.email, e.designation AS expertise,
               CASE WHEN e.is_active = 1 THEN 'Active' ELSE 'Inactive' END AS status,
               b.name AS branch, e.branch_id
        FROM employees e
        JOIN branches b ON b.id = e.branch_id
        LEFT JOIN users u ON u.id = e.user_id
        WHERE {clause} AND (LOWER(e.designation) LIKE '%%trainer%%' OR LOWER(e.designation) LIKE '%%mentor%%' OR LOWER(e.designation) LIKE '%%faculty%%')
        ORDER BY e.id DESC
        """,
        params,
    )
    return {"ok": True, "items": rows}


@router.post("/trainers")
def create_trainer(payload: TrainerPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    code = f"TR-{int(time.time()) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO employees (emp_code, name, designation, branch_id, bank_account_masked, is_active)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (code, payload.name.strip(), payload.designation, bid, payload.bank_account_masked, 1 if payload.is_active else 0),
        )
        eid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT id, emp_code AS trainerCode, name, designation AS expertise, is_active FROM employees WHERE id = %s", (eid,))}


class TrainerAllocationPayload(BaseModel):
    trainer_id: Optional[int] = None
    trainer: Optional[str] = None
    batch_id: Optional[int] = None
    batch: Optional[str] = None
    branch_id: Optional[int] = None
    hours_per_week: int = 12
    from_date: Optional[str] = None
    to_date: Optional[str] = None
    status: str = "Active"


@router.get("/trainer-allocations")
def list_trainer_allocations(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("ta.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT ta.*, e.name AS trainer, bt.name AS batch, b.name AS branch
        FROM trainer_allocations ta
        JOIN employees e ON e.id = ta.trainer_id
        JOIN batches bt ON bt.id = ta.batch_id
        JOIN branches b ON b.id = ta.branch_id
        WHERE {clause}
        ORDER BY ta.id DESC
        """,
        params,
    )
    return {"ok": True, "items": rows}


@router.post("/trainer-allocations")
def create_trainer_allocation(payload: TrainerAllocationPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    tid = _resolve_trainer_id(payload.trainer_id, payload.trainer)
    bat_id = _resolve_batch_id(payload.batch_id, payload.batch, bid)
    if not tid or not bat_id:
        raise HTTPException(status_code=400, detail="Valid trainer and batch are required.")
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO trainer_allocations (branch_id, trainer_id, batch_id, hours_per_week, from_date, to_date, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (bid, tid, bat_id, payload.hours_per_week, payload.from_date or date.today().isoformat(), payload.to_date, payload.status),
        )
        aid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM trainer_allocations WHERE id = %s", (aid,))}


# ---------------- Student Documents & Transfers ----------------
class StudentDocumentPayload(BaseModel):
    student_id: Optional[int] = None
    studentCode: Optional[str] = None
    docType: str = "Aadhaar Card"
    fileName: str
    filePath: Optional[str] = None
    status: str = "Pending"


@router.get("/student-documents")
def list_student_documents(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("sd.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT sd.*, s.student_code AS studentCode, s.name AS studentName
        FROM student_documents sd
        JOIN students s ON s.id = sd.student_id
        WHERE {clause}
        ORDER BY sd.id DESC
        """,
        params,
    )
    return {"ok": True, "items": rows}


@router.post("/student-documents")
def create_student_document(payload: StudentDocumentPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    sid = _resolve_student_id(payload.student_id, payload.studentCode)
    stu = fetch_one("SELECT id, branch_id FROM students WHERE id = %s", (sid,))
    bid = _bo_write_branch(user, stu["branch_id"])
    code = f"DOC-{int(time.time()) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO student_documents (doc_code, branch_id, student_id, document_type, file_name, file_path, uploaded_on, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (code, bid, sid, payload.docType, payload.fileName, payload.filePath, date.today().isoformat(), payload.status),
        )
        did = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM student_documents WHERE id = %s", (did,))}


@router.put("/student-documents/{doc_id}")
def update_student_document(doc_id: int, status: str = Query(...), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    doc = fetch_one("SELECT * FROM student_documents WHERE id = %s", (doc_id,))
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    _bo_write_branch(user, doc["branch_id"])
    with db_transaction() as (_conn, cur):
        cur.execute("UPDATE student_documents SET status = %s WHERE id = %s", (status, doc_id))
    return {"ok": True}


class StudentTransferPayload(BaseModel):
    student_id: Optional[int] = None
    studentCode: Optional[str] = None
    toBranch: str
    reason: str


@router.get("/student-transfers")
def list_student_transfers(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("st.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT st.*, s.student_code AS studentCode, s.name AS studentName, b.name AS fromBranch
        FROM student_transfers st
        JOIN students s ON s.id = st.student_id
        JOIN branches b ON b.id = st.branch_id
        WHERE {clause}
        ORDER BY st.id DESC
        """,
        params,
    )
    return {"ok": True, "items": rows}


@router.post("/student-transfers")
def create_student_transfer(payload: StudentTransferPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    sid = _resolve_student_id(payload.student_id, payload.studentCode)
    stu = fetch_one("SELECT id, branch_id, name, student_code FROM students WHERE id = %s", (sid,))
    bid = _bo_write_branch(user, stu["branch_id"])
    ref = f"TRF-{int(time.time()) % 100000}"
    apr_code = f"APR-TRF-{int(time.time()) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO student_transfers (reference, branch_id, student_id, to_branch, reason, requested_on, status)
            VALUES (%s, %s, %s, %s, %s, %s, 'Pending')
            """,
            (ref, bid, sid, payload.toBranch.strip(), payload.reason.strip(), date.today().isoformat()),
        )
        tid = cur.lastrowid
        cur.execute(
            """
            INSERT INTO approval_requests (approval_code, request_type, entity_type, entity_id, branch_id, title, details, amount, status, requested_by)
            VALUES (%s, 'Student Transfer', 'student_transfers', %s, %s, %s, %s, NULL, 'Pending', %s)
            """,
            (apr_code, tid, bid, f"Transfer {stu['name']} -> {payload.toBranch}", payload.reason.strip(), user["id"]),
        )
        create_notification(
            cur,
            target_role="Super Admin",
            branch_id=bid,
            alert_type="TRANSFER_REQUEST",
            title=f"Student Transfer Request ({stu['student_code']})",
            message=f"{stu['name']} requested transfer to {payload.toBranch}.",
        )
    return {"ok": True, "item": fetch_one("SELECT * FROM student_transfers WHERE id = %s", (tid,))}


# ---------------- Attendance, Assignments, Assessments, Projects ----------------
class BoAttendancePayload(BaseModel):
    student_id: Optional[int] = None
    studentCode: Optional[str] = None
    batch_id: Optional[int] = None
    batch: Optional[str] = None
    class_date: Optional[str] = None
    status: str = "Present"
    remarks: Optional[str] = None


@router.get("/attendance")
def list_attendance(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("ar.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT ar.*, s.student_code AS studentCode, s.name AS studentName, bt.name AS batch
        FROM attendance_records ar
        JOIN students s ON s.id = ar.student_id
        LEFT JOIN batches bt ON bt.id = ar.batch_id
        WHERE {clause}
        ORDER BY ar.class_date DESC, ar.id DESC
        LIMIT 200
        """,
        params,
    )
    return {"ok": True, "items": rows}


@router.post("/attendance")
def create_attendance(payload: BoAttendancePayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    sid = _resolve_student_id(payload.student_id, payload.studentCode)
    stu = fetch_one("SELECT id, branch_id FROM students WHERE id = %s", (sid,))
    bid = _bo_write_branch(user, stu["branch_id"])
    bat_id = _resolve_batch_id(payload.batch_id, payload.batch, bid)
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO attendance_records (branch_id, batch_id, student_id, class_date, status, marked_by, remarks)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (bid, bat_id, sid, payload.class_date or date.today().isoformat(), payload.status, user["id"], payload.remarks),
        )
        aid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM attendance_records WHERE id = %s", (aid,))}


class BoAssignmentPayload(BaseModel):
    title: str
    description: Optional[str] = None
    branch_id: Optional[int] = None
    batch_id: Optional[int] = None
    batch: Optional[str] = None
    due_date: Optional[str] = None
    max_marks: int = 100
    status: str = "Active"


@router.get("/assignments")
def list_assignments(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("a.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT a.*, bt.name AS batch, b.name AS branch
        FROM assignments a
        LEFT JOIN batches bt ON bt.id = a.batch_id
        JOIN branches b ON b.id = a.branch_id
        WHERE {clause}
        ORDER BY a.id DESC
        """,
        params,
    )
    return {"ok": True, "items": rows}


@router.post("/assignments")
def create_assignment(payload: BoAssignmentPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    bat_id = _resolve_batch_id(payload.batch_id, payload.batch, bid)
    ref = f"ASG-{int(time.time()) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO assignments (reference, branch_id, batch_id, title, description, assigned_on, due_date, max_marks, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (ref, bid, bat_id, payload.title.strip(), payload.description, date.today().isoformat(), payload.due_date or date.today().isoformat(), payload.max_marks, payload.status),
        )
        aid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM assignments WHERE id = %s", (aid,))}


@router.get("/assessments")
@router.get("/performance")
def list_assessments(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("a.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT a.*, bt.name AS batch, b.name AS branch
        FROM assessments a
        LEFT JOIN batches bt ON bt.id = a.batch_id
        JOIN branches b ON b.id = a.branch_id
        WHERE {clause}
        ORDER BY a.assessment_date DESC, a.id DESC
        """,
        params,
    )
    return {"ok": True, "items": rows}


class BoAssessmentPayload(BaseModel):
    title: str
    assessment_type: str = "Online Test"
    branch_id: Optional[int] = None
    batch_id: Optional[int] = None
    batch: Optional[str] = None
    assessment_date: Optional[str] = None
    max_score: int = 100
    status: str = "Scheduled"


@router.post("/assessments")
@router.post("/performance")
def create_assessment(payload: BoAssessmentPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    bat_id = _resolve_batch_id(payload.batch_id, payload.batch, bid)
    ref = f"ASM-{int(time.time()) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO assessments (reference, branch_id, batch_id, title, assessment_type, assessment_date, max_score, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (ref, bid, bat_id, payload.title.strip(), payload.assessment_type, payload.assessment_date or date.today().isoformat(), payload.max_score, payload.status),
        )
        aid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM assessments WHERE id = %s", (aid,))}


@router.get("/projects")
def list_bo_projects(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("p.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT p.*, s.student_code AS studentCode, s.name AS studentName, bt.name AS batch
        FROM projects p
        LEFT JOIN students s ON s.id = p.student_id
        LEFT JOIN batches bt ON bt.id = p.batch_id
        WHERE {clause}
        ORDER BY p.id DESC
        """,
        params,
    )
    return {"ok": True, "items": rows}


class BoProjectPayload(BaseModel):
    title: str
    description: Optional[str] = None
    branch_id: Optional[int] = None
    batch_id: Optional[int] = None
    batch: Optional[str] = None
    student_id: Optional[int] = None
    due_date: Optional[str] = None
    status: str = "In Progress"


@router.post("/projects")
def create_bo_project(payload: BoProjectPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    bat_id = _resolve_batch_id(payload.batch_id, payload.batch, bid)
    ref = f"PRJ-{int(time.time()) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO projects (reference, branch_id, batch_id, student_id, title, description, due_date, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (ref, bid, bat_id, payload.student_id, payload.title.strip(), payload.description, payload.due_date, payload.status),
        )
        pid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM projects WHERE id = %s", (pid,))}


# ---------------- Infrastructure: Classrooms, Labs, Equipment, Allocations ----------------
class ClassroomPayload(BaseModel):
    code: Optional[str] = None
    name: str
    branch_id: Optional[int] = None
    floor: Optional[str] = "1st Floor"
    capacity: int = 30
    projector: str = "Yes"
    status: str = "Available"


@router.get("/classrooms")
def list_classrooms(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("c.branch_id", branch_ids)
    rows = fetch_all(f"SELECT c.*, b.name AS branch FROM classrooms c JOIN branches b ON b.id = c.branch_id WHERE {clause} ORDER BY c.id DESC", params)
    return {"ok": True, "items": rows}


@router.post("/classrooms")
def create_classroom(payload: ClassroomPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    code = (payload.code or f"CLS-{int(time.time()) % 100000}").upper()
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO classrooms (branch_id, code, name, floor, capacity, projector, status) VALUES (%s, %s, %s, %s, %s, %s, %s)",
            (bid, code, payload.name.strip(), payload.floor, payload.capacity, payload.projector, payload.status),
        )
        cid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM classrooms WHERE id = %s", (cid,))}


class LabPayload(BaseModel):
    code: Optional[str] = None
    name: str
    branch_id: Optional[int] = None
    systems_count: int = 30
    faulty_count: int = 0
    software: Optional[str] = None
    status: str = "Available"


@router.get("/labs")
def list_labs(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("l.branch_id", branch_ids)
    rows = fetch_all(f"SELECT l.*, b.name AS branch FROM labs l JOIN branches b ON b.id = l.branch_id WHERE {clause} ORDER BY l.id DESC", params)
    return {"ok": True, "items": rows}


@router.post("/labs")
def create_lab(payload: LabPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    code = (payload.code or f"LAB-{int(time.time()) % 100000}").upper()
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO labs (branch_id, code, name, systems_count, faulty_count, software, status) VALUES (%s, %s, %s, %s, %s, %s, %s)",
            (bid, code, payload.name.strip(), payload.systems_count, payload.faulty_count, payload.software, payload.status),
        )
        lid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM labs WHERE id = %s", (lid,))}


class EquipmentPayload(BaseModel):
    code: Optional[str] = None
    name: str
    branch_id: Optional[int] = None
    equipment_type: str = "Hardware"
    quantity: int = 1
    location: Optional[str] = None
    purchased_on: Optional[str] = None
    status: str = "Working"


@router.get("/equipment")
def list_equipment(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("eq.branch_id", branch_ids)
    rows = fetch_all(f"SELECT eq.*, b.name AS branch FROM equipment eq JOIN branches b ON b.id = eq.branch_id WHERE {clause} ORDER BY eq.id DESC", params)
    return {"ok": True, "items": rows}


@router.post("/equipment")
def create_equipment(payload: EquipmentPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    code = (payload.code or f"EQP-{int(time.time()) % 100000}").upper()
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO equipment (branch_id, code, name, equipment_type, quantity, location, purchased_on, status) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
            (bid, code, payload.name.strip(), payload.equipment_type, payload.quantity, payload.location, payload.purchased_on or date.today().isoformat(), payload.status),
        )
        eid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM equipment WHERE id = %s", (eid,))}


class ResourceAllocationPayload(BaseModel):
    branch_id: Optional[int] = None
    resource_type: str = "Lab"
    resource_name: str
    batch_id: Optional[int] = None
    batch: Optional[str] = None
    allocation_date: Optional[str] = None
    from_time: str = "09:30"
    to_time: str = "11:30"
    status: str = "Allocated"


@router.get("/resource-allocations")
def list_resource_allocations(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("ra.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT ra.*, bt.name AS batch, b.name AS branch
        FROM resource_allocations ra
        LEFT JOIN batches bt ON bt.id = ra.batch_id
        JOIN branches b ON b.id = ra.branch_id
        WHERE {clause}
        ORDER BY ra.allocation_date DESC, ra.id DESC
        """,
        params,
    )
    return {"ok": True, "items": rows}


@router.post("/resource-allocations")
def create_resource_allocation(payload: ResourceAllocationPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    bat_id = _resolve_batch_id(payload.batch_id, payload.batch, bid)
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO resource_allocations (branch_id, resource_type, resource_name, batch_id, allocation_date, from_time, to_time, status) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
            (bid, payload.resource_type, payload.resource_name.strip(), bat_id, payload.allocation_date or date.today().isoformat(), payload.from_time, payload.to_time, payload.status),
        )
        rid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM resource_allocations WHERE id = %s", (rid,))}


# ---------------- Timetable, Events, Audits, Announcements, Grievances ----------------
class TimetablePayload(BaseModel):
    branch_id: Optional[int] = None
    class_date: Optional[str] = None
    from_time: str = "09:30"
    to_time: str = "11:30"
    batch_id: Optional[int] = None
    batch: Optional[str] = None
    trainer_id: Optional[int] = None
    trainer: Optional[str] = None
    room_name: Optional[str] = "Lab 1"
    subject: str
    status: str = "Scheduled"


@router.get("/timetable")
@router.get("/trainer-schedule")
def list_timetable(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("tt.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT tt.*, bt.name AS batch, e.name AS trainer, b.name AS branch
        FROM timetable_slots tt
        LEFT JOIN batches bt ON bt.id = tt.batch_id
        LEFT JOIN employees e ON e.id = tt.trainer_id
        JOIN branches b ON b.id = tt.branch_id
        WHERE {clause}
        ORDER BY tt.class_date DESC, tt.from_time ASC
        """,
        params,
    )
    return {"ok": True, "items": rows}


@router.post("/timetable")
def create_timetable_slot(payload: TimetablePayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    bat_id = _resolve_batch_id(payload.batch_id, payload.batch, bid)
    tid = _resolve_trainer_id(payload.trainer_id, payload.trainer)
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO timetable_slots (branch_id, class_date, from_time, to_time, batch_id, trainer_id, room_name, subject, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (bid, payload.class_date or date.today().isoformat(), payload.from_time, payload.to_time, bat_id, tid, payload.room_name, payload.subject.strip(), payload.status),
        )
        sid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM timetable_slots WHERE id = %s", (sid,))}


class EventPayload(BaseModel):
    branch_id: Optional[int] = None
    title: str
    event_date: Optional[str] = None
    start_time: Optional[str] = "11:00"
    venue: Optional[str] = "Main Auditorium"
    status: str = "Upcoming"


@router.get("/events")
def list_events(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("ev.branch_id", branch_ids)
    rows = fetch_all(f"SELECT ev.*, b.name AS branch FROM branch_events ev JOIN branches b ON b.id = ev.branch_id WHERE {clause} ORDER BY ev.event_date DESC", params)
    return {"ok": True, "items": rows}


@router.post("/events")
def create_event(payload: EventPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO branch_events (branch_id, title, event_date, start_time, venue, status) VALUES (%s, %s, %s, %s, %s, %s)",
            (bid, payload.title.strip(), payload.event_date or date.today().isoformat(), payload.start_time, payload.venue, payload.status),
        )
        eid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM branch_events WHERE id = %s", (eid,))}


class AuditRecordPayload(BaseModel):
    branch_id: Optional[int] = None
    audit_type: str = "Academic Compliance"
    inspector: str
    audit_date: Optional[str] = None
    next_due: Optional[str] = None
    findings: Optional[str] = None
    status: str = "Cleared"


@router.get("/audits")
def list_branch_audits(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("ba.branch_id", branch_ids)
    rows = fetch_all(f"SELECT ba.*, b.name AS branch FROM branch_audits ba JOIN branches b ON b.id = ba.branch_id WHERE {clause} ORDER BY ba.audit_date DESC", params)
    return {"ok": True, "items": rows}


@router.post("/audits")
def create_branch_audit(payload: AuditRecordPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    ref = f"AUD-{int(time.time()) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO branch_audits (branch_id, reference, audit_type, inspector, audit_date, next_due, findings, status) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
            (bid, ref, payload.audit_type, payload.inspector.strip(), payload.audit_date or date.today().isoformat(), payload.next_due, payload.findings, payload.status),
        )
        aid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM branch_audits WHERE id = %s", (aid,))}


class AnnouncementPayload(BaseModel):
    branch_id: Optional[int] = None
    title: str
    category: str = "General"
    audience: str = "All"
    message: str
    pinned: bool = False
    status: str = "Active"


@router.get("/announcements")
@router.get("/student-notifications")
@router.get("/trainer-notifications")
def list_bo_announcements(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("a.branch_id", branch_ids)
    rows = fetch_all(f"SELECT a.*, b.name AS branch FROM announcements a LEFT JOIN branches b ON b.id = a.branch_id WHERE (a.branch_id IS NULL OR {clause}) ORDER BY a.id DESC", params)
    return {"ok": True, "items": rows}


@router.post("/announcements")
@router.post("/student-notifications")
@router.post("/trainer-notifications")
def create_bo_announcement(payload: AnnouncementPayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    bid = _bo_write_branch(user, payload.branch_id)
    ref = f"ANN-{int(time.time()) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO announcements (reference, branch_id, title, category, audience, message, pinned, posted_by, posted_on, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (ref, bid, payload.title.strip(), payload.category, payload.audience, payload.message.strip(), 1 if payload.pinned else 0, user["name"], date.today().isoformat(), payload.status),
        )
        aid = cur.lastrowid
    return {"ok": True, "item": fetch_one("SELECT * FROM announcements WHERE id = %s", (aid,))}


class GrievanceUpdatePayload(BaseModel):
    status: str = "Resolved"
    response: str


@router.get("/grievances")
@router.get("/support-queries")
def list_grievances(branch_id: Optional[int] = Query(default=None), user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    branch_ids = _bo_read_scope(user, branch_id)
    clause, params = _in_clause("sq.branch_id", branch_ids)
    rows = fetch_all(
        f"""
        SELECT sq.*, s.student_code AS studentCode, s.name AS studentName, b.name AS branch
        FROM support_queries sq
        LEFT JOIN students s ON s.id = sq.student_id
        LEFT JOIN branches b ON b.id = sq.branch_id
        WHERE (sq.branch_id IS NULL OR {clause})
        ORDER BY sq.id DESC
        """,
        params,
    )
    return {"ok": True, "items": rows}


@router.put("/grievances/{query_id}")
@router.put("/support-queries/{query_id}")
def respond_grievance(query_id: int, payload: GrievanceUpdatePayload, user: dict = Depends(require_roles("Super Admin", "Branch Owner"))):
    row = fetch_one("SELECT * FROM support_queries WHERE id = %s", (query_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Query/Grievance not found.")
    if row.get("branch_id"):
        _bo_write_branch(user, row["branch_id"])
    with db_transaction() as (_conn, cur):
        cur.execute(
            "UPDATE support_queries SET status = %s, response = %s, responded_by = %s, responded_at = NOW() WHERE id = %s",
            (payload.status, payload.response.strip(), user["name"], query_id),
        )
        if row.get("user_id"):
            create_notification(
                cur,
                user_id=row["user_id"],
                branch_id=row.get("branch_id"),
                alert_type="SUPPORT_RESPONSE",
                title=f"Support Ticket {payload.status}",
                message=f"{row['subject']}: {payload.response.strip()}",
            )
    return {"ok": True, "item": fetch_one("SELECT * FROM support_queries WHERE id = %s", (query_id,))}
