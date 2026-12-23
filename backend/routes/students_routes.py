from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from backend.auth import require_roles
from backend.db import db_transaction, fetch_all, fetch_one


router = APIRouter(prefix="/api/v1/students", tags=["students"])


class StudentCreate(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    course: Optional[str] = None
    course_id: Optional[int] = None
    course_code: Optional[str] = None
    registrationDate: Optional[date] = None
    admissionDate: Optional[date] = None


class StudentUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    course: Optional[str] = None
    course_id: Optional[int] = None
    course_code: Optional[str] = None
    registrationDate: Optional[date] = None
    admissionDate: Optional[date] = None


def _branch_scope(user: dict) -> int:
    if user["role"] == "Super Admin":
        return 0
    branch_id = user.get("primary_branch_id")
    if not branch_id:
        raise HTTPException(status_code=403, detail="No assigned branch.")
    return int(branch_id)


def _resolve_course(payload):
    course_id = getattr(payload, "course_id", None)
    course_code = getattr(payload, "course_code", None)
    course_name = getattr(payload, "course", None)

    if course_id:
        course = fetch_one(
            "SELECT id, course_code, name, total_fee FROM courses WHERE id = %s AND is_active = 1",
            (course_id,),
        )
    elif course_code:
        course = fetch_one(
            "SELECT id, course_code, name, total_fee FROM courses WHERE course_code = %s AND is_active = 1",
            (course_code,),
        )
    elif course_name:
        course = fetch_one(
            "SELECT id, course_code, name, total_fee FROM courses WHERE name = %s AND is_active = 1",
            (course_name,),
        )
    else:
        course = None

    if not course:
        raise HTTPException(status_code=400, detail="Valid course is required.")
    return course


def _branch_code(branch_id: int) -> str:
    branch = fetch_one("SELECT code, name FROM branches WHERE id = %s", (branch_id,))
    if not branch:
        raise HTTPException(status_code=404, detail="Branch not found.")
    code = str(branch.get("code") or "").strip()
    if code:
        return code.upper()
    name = str(branch.get("name") or "").replace(" Main", "").strip()
    words = name.split()
    return ("".join(w[0] for w in words) if len(words) > 1 else name[:3]).upper()


def _next_student_code(branch_id: int) -> str:
    branch_code = _branch_code(branch_id)
    year = date.today().year
    head = f"ST-{branch_code}-{year}-"
    rows = fetch_all(
        "SELECT student_code FROM students WHERE branch_id = %s AND student_code LIKE %s ORDER BY student_code",
        (branch_id, f"{head}%"),
    )
    used = {str(r["student_code"]) for r in rows}
    number = 1
    while f"{head}{number:04d}" in used:
        number += 1
    return f"{head}{number:04d}"


def _student_row(row):
    if not row:
        return None
    return {
        "id": row["id"],
        "studentCode": row["student_code"],
        "name": row["name"],
        "email": row["email"],
        "phone": row["phone"],
        "branch_id": row["branch_id"],
        "branch": row["branch"],
        "course_id": row["course_id"],
        "course": row["course"],
        "registrationDate": row["enrollment_date"],
        "admissionDate": row["enrollment_date"],
        "status": "Active",
    }


@router.get("")
def list_students(
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Super Admin", "Branch Owner")),
):
    scope = _branch_scope(user)
    if scope:
        if branch_id is not None and int(branch_id) != scope:
            raise HTTPException(status_code=403, detail="Access denied for this branch.")
        selected_branch = scope
    elif branch_id is not None:
        selected_branch = int(branch_id)
    else:
        selected_branch = None

    clause = ""
    params = ()
    if selected_branch:
        clause = "WHERE s.branch_id = %s"
        params = (selected_branch,)

    rows = fetch_all(
        f"""
        SELECT s.id, s.student_code, s.name, s.email, s.phone, s.branch_id,
               b.name AS branch, s.course_id, c.name AS course, s.enrollment_date
        FROM students s
        JOIN branches b ON b.id = s.branch_id
        JOIN courses c ON c.id = s.course_id
        {clause}
        ORDER BY s.id DESC
        """,
        params,
    )
    return [_student_row(r) for r in rows]


@router.post("")
def create_student(
    payload: StudentCreate,
    user: dict = Depends(require_roles("Super Admin", "Branch Owner")),
):
    scope = _branch_scope(user)
    if not scope:
        raise HTTPException(status_code=400, detail="Super Admin must provide a branch.")

    course = _resolve_course(payload)
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Student name is required.")

    code = _next_student_code(scope)
    email = (payload.email or f"{code.lower()}@student.streamline.local").strip()
    phone = (payload.phone or "").strip()
    if not phone:
        raise HTTPException(status_code=400, detail="Phone is required.")

    enrollment_date = payload.registrationDate or payload.admissionDate or date.today()
    with db_transaction() as (conn, cur):
        cur.execute(
            """
            INSERT INTO students
              (student_code, name, email, phone, branch_id, course_id, total_fee, enrollment_date)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (code, name, email, phone, scope, course["id"], course["total_fee"], enrollment_date),
        )
        student_id = cur.lastrowid

    row = fetch_one(
        """
        SELECT s.id, s.student_code, s.name, s.email, s.phone, s.branch_id,
               b.name AS branch, s.course_id, c.name AS course, s.enrollment_date
        FROM students s
        JOIN branches b ON b.id = s.branch_id
        JOIN courses c ON c.id = s.course_id
        WHERE s.id = %s
        """,
        (student_id,),
    )
    return _student_row(row)


@router.put("/{student_id}")
def update_student(
    student_id: int,
    payload: StudentUpdate,
    user: dict = Depends(require_roles("Super Admin", "Branch Owner")),
):
    scope = _branch_scope(user)
    row = fetch_one("SELECT id, branch_id FROM students WHERE id = %s", (student_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Student not found.")
    if scope and int(row["branch_id"]) != scope:
        raise HTTPException(status_code=403, detail="Access denied for this branch.")

    course = _resolve_course(payload) if any(
        (payload.course_id, payload.course_code, payload.course)
    ) else None

    updates = []
    params = []
    if payload.name is not None:
        updates.append("name = %s")
        params.append(payload.name.strip())
    if payload.email is not None:
        updates.append("email = %s")
        params.append(payload.email.strip())
    if payload.phone is not None:
        updates.append("phone = %s")
        params.append(payload.phone.strip())
    if course:
        updates.append("course_id = %s")
        params.append(course["id"])
        updates.append("total_fee = %s")
        params.append(course["total_fee"])
    if payload.registrationDate is not None:
        updates.append("enrollment_date = %s")
        params.append(payload.registrationDate)

    if updates:
        params.append(student_id)
        with db_transaction() as (conn, cur):
            cur.execute(f"UPDATE students SET {', '.join(updates)} WHERE id = %s", tuple(params))

    updated = fetch_one(
        """
        SELECT s.id, s.student_code, s.name, s.email, s.phone, s.branch_id,
               b.name AS branch, s.course_id, c.name AS course, s.enrollment_date
        FROM students s
        JOIN branches b ON b.id = s.branch_id
        JOIN courses c ON c.id = s.course_id
        WHERE s.id = %s
        """,
        (student_id,),
    )
    return _student_row(updated)


@router.delete("/{student_id}")
def delete_student(
    student_id: int,
    user: dict = Depends(require_roles("Super Admin", "Branch Owner")),
):
    scope = _branch_scope(user)
    row = fetch_one("SELECT id, branch_id FROM students WHERE id = %s", (student_id,))
    if not row:
        raise HTTPException(status_code=404, detail="Student not found.")
    if scope and int(row["branch_id"]) != scope:
        raise HTTPException(status_code=403, detail="Access denied for this branch.")

    dependent = fetch_one(
        "SELECT id FROM student_installments WHERE student_id = %s LIMIT 1",
        (student_id,),
    )
    payment = fetch_one(
        "SELECT id FROM fee_payments WHERE student_id = %s LIMIT 1",
        (student_id,),
    )
    if dependent or payment:
        raise HTTPException(status_code=409, detail="Student has finance records and cannot be deleted.")

    with db_transaction() as (conn, cur):
        cur.execute("DELETE FROM students WHERE id = %s", (student_id,))
    return {"ok": True}
