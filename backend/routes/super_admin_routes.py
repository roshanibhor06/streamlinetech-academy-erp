import time
from datetime import date, datetime
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from backend.audit_utils import create_notification, write_audit_log
from backend.auth import get_current_user, hash_password, require_roles
from backend.db import db_transaction, fetch_all, fetch_one

router = APIRouter(prefix="/api", tags=["super-admin-approvals"])


class ApprovalDecisionPayload(BaseModel):
    decision: Literal["Approved", "Rejected"]
    remarks: Optional[str] = ""
    expires_at: Optional[str] = None


@router.get("/super-admin/approvals")
def list_super_admin_approvals(
    type: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    _user: dict = Depends(require_roles("Super Admin")),
):
    clauses = ["1 = 1"]
    params: list = []

    if type and type != "All":
        clauses.append("ar.request_type = %s")
        params.append(type)
    if status and status != "All":
        clauses.append("ar.status = %s")
        params.append(status)
    if date_from:
        clauses.append("DATE(ar.created_at) >= %s")
        params.append(date_from)
    if date_to:
        clauses.append("DATE(ar.created_at) <= %s")
        params.append(date_to)
    if q and q.strip():
        like = f"%{q.strip()}%"
        clauses.append("(ar.title LIKE %s OR ar.details LIKE %s OR req.name LIKE %s)")
        params.extend([like, like, like])

    where_sql = " AND ".join(clauses)
    rows = fetch_all(
        f"""
        SELECT ar.id, ar.approval_code, ar.request_type AS type, ar.entity_type, ar.entity_id,
               ar.branch_id, b.name AS branch_name, ar.title, ar.details, ar.amount, ar.status,
               ar.requested_by AS requested_by_id, req.name AS requested_by, req.role AS requested_by_role,
               ar.reviewed_by AS reviewed_by_id, rev.name AS reviewed_by_name,
               ar.remarks, ar.reviewed_at, DATE(ar.created_at) AS created_at, ar.created_at AS created_ts
        FROM approval_requests ar
        LEFT JOIN branches b ON b.id = ar.branch_id
        LEFT JOIN users req ON req.id = ar.requested_by
        LEFT JOIN users rev ON rev.id = ar.reviewed_by
        WHERE {where_sql}
        ORDER BY ar.id DESC
        """,
        tuple(params),
    )
    return {"ok": True, "approvals": rows}


@router.post("/super-admin/approvals/{approval_id}/decide")
def decide_super_admin_approval(
    approval_id: int,
    payload: ApprovalDecisionPayload,
    user: dict = Depends(require_roles("Super Admin")),
):
    apr = fetch_one("SELECT * FROM approval_requests WHERE id = %s", (approval_id,))
    if not apr:
        raise HTTPException(status_code=404, detail="Approval request not found.")
    if apr["status"] != "Pending":
        raise HTTPException(status_code=400, detail=f"Request is already {apr['status']}.")

    decision = payload.decision
    remarks = (payload.remarks or "").strip()
    mapped_enum = "APPROVED" if decision == "Approved" else "REJECTED"

    expires_at_dt = None
    if payload.expires_at:
        try:
            expires_at_dt = datetime.fromisoformat(payload.expires_at.replace("Z", "+00:00")).strftime("%Y-%m-%d %H:%M:%S")
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid expires_at ISO date format.")

    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            UPDATE approval_requests
            SET status = %s, reviewed_by = %s, remarks = %s, reviewed_at = NOW()
            WHERE id = %s
            """,
            (decision, user["id"], remarks, approval_id),
        )

        if apr["request_type"] == "New CA Details":
            cur.execute(
                """
                UPDATE ca_details
                SET status = %s, reviewed_by = %s, review_remark = %s, reviewed_at = NOW()
                WHERE id = %s
                """,
                (mapped_enum, user["id"], remarks, apr["entity_id"]),
            )
            cur.execute("SELECT ca_code, name, email, user_id, branch_id FROM ca_details WHERE id = %s", (apr["entity_id"],))
            ca_row = cur.fetchone()
            create_notification(
                cur,
                user_id=apr["requested_by"],
                branch_id=apr["branch_id"],
                alert_type="CA_DECISION",
                title=f"CA Registration {decision}",
                message=f"Super Admin {decision.lower()} CA {ca_row['name'] if ca_row else apr['title']}. {('Remark: ' + remarks) if remarks else ''}",
            )
            if ca_row and ca_row.get("user_id"):
                create_notification(
                    cur,
                    user_id=ca_row["user_id"],
                    alert_type="CA_DECISION",
                    title=f"Your CA Account was {decision}",
                    message=f"Status: {mapped_enum}. {('Remark: ' + remarks) if remarks else ''}",
                )
            write_audit_log(
                cur,
                actor=user,
                action=f"{mapped_enum}_CA_DETAILS",
                entity_type="ca_details",
                entity_id=ca_row["ca_code"] if ca_row else apr["entity_id"],
                branch_id=apr["branch_id"],
                old_values={"status": "PENDING"},
                new_values={"status": mapped_enum, "remark": remarks},
            )

        elif apr["request_type"] == "Branch Access Request":
            cur.execute(
                """
                UPDATE branch_access_requests
                SET status = %s, reviewed_by = %s, review_remark = %s, reviewed_at = NOW(), expires_at = %s
                WHERE id = %s
                """,
                (mapped_enum, user["id"], remarks, expires_at_dt, apr["entity_id"]),
            )
            cur.execute(
                """
                SELECT bar.request_code, bar.branch_owner_id, bar.target_branch_id, b.name AS target_branch_name
                FROM branch_access_requests bar
                JOIN branches b ON b.id = bar.target_branch_id
                WHERE bar.id = %s
                """,
                (apr["entity_id"],),
            )
            bar_row = cur.fetchone()
            if bar_row and decision == "Approved":
                cur.execute(
                    """
                    INSERT INTO branch_access_grants (branch_owner_id, branch_id, request_id, approved_by, approved_at, expires_at, is_active)
                    VALUES (%s, %s, %s, %s, NOW(), %s, 1)
                    ON DUPLICATE KEY UPDATE
                      request_id = VALUES(request_id),
                      approved_by = VALUES(approved_by),
                      approved_at = NOW(),
                      expires_at = VALUES(expires_at),
                      is_active = 1
                    """,
                    (bar_row["branch_owner_id"], bar_row["target_branch_id"], apr["entity_id"], user["id"], expires_at_dt),
                )

            if bar_row:
                create_notification(
                    cur,
                    user_id=bar_row["branch_owner_id"],
                    branch_id=bar_row["target_branch_id"],
                    alert_type="BRANCH_ACCESS_DECISION",
                    title=f"Branch Access {decision}: {bar_row['target_branch_name']}",
                    message=f"Your request to view {bar_row['target_branch_name']} finance data was {decision.lower()}. {('Remark: ' + remarks) if remarks else ''}",
                )
            write_audit_log(
                cur,
                actor=user,
                action=f"{mapped_enum}_BRANCH_ACCESS",
                entity_type="branch_access_requests",
                entity_id=bar_row["request_code"] if bar_row else apr["entity_id"],
                branch_id=bar_row["target_branch_id"] if bar_row else apr["branch_id"],
                old_values={"status": "PENDING"},
                new_values={"status": mapped_enum, "remark": remarks, "expires_at": expires_at_dt},
                audit_flag="Access Control",
            )

        elif apr["request_type"] == "Branch Expense":
            cur.execute("UPDATE branch_expenses SET status = %s WHERE id = %s", (decision, apr["entity_id"]))
            create_notification(
                cur,
                user_id=apr["requested_by"],
                branch_id=apr["branch_id"],
                alert_type="EXPENSE_DECISION",
                title=f"Expense Request {decision}",
                message=f"{apr['title']} was {decision.lower()}. {('Remark: ' + remarks) if remarks else ''}",
            )
            write_audit_log(
                cur,
                actor=user,
                action=f"{mapped_enum}_EXPENSE",
                entity_type="branch_expenses",
                entity_id=apr["entity_id"],
                branch_id=apr["branch_id"],
                old_values={"status": "Pending"},
                new_values={"status": decision, "remark": remarks},
            )
        elif apr["request_type"] == "Trainer Claim" or apr["entity_type"] == "trainer_claims":
            cur.execute(
                "UPDATE trainer_claims SET status = %s, reviewed_by = %s, remarks = %s WHERE id = %s",
                (decision, user["id"], remarks, apr["entity_id"]),
            )
            create_notification(
                cur,
                user_id=apr["requested_by"],
                branch_id=apr["branch_id"],
                alert_type="CLAIM_DECISION",
                title=f"Trainer Claim {decision}",
                message=f"{apr['title']} was {decision.lower()}. {('Remark: ' + remarks) if remarks else ''}",
            )
            write_audit_log(
                cur,
                actor=user,
                action=f"{mapped_enum}_TRAINER_CLAIM",
                entity_type="trainer_claims",
                entity_id=apr["entity_id"],
                branch_id=apr["branch_id"],
                old_values={"status": "Pending"},
                new_values={"status": decision, "remark": remarks},
            )
        elif apr["request_type"] in ("Leave", "Leave Request") or apr["entity_type"] == "leave_requests":
            cur.execute(
                "UPDATE leave_requests SET status = %s, reviewed_by = %s, remarks = %s WHERE id = %s",
                (decision, user["id"], remarks, apr["entity_id"]),
            )
            create_notification(
                cur,
                user_id=apr["requested_by"],
                branch_id=apr["branch_id"],
                alert_type="LEAVE_DECISION",
                title=f"Leave Request {decision}",
                message=f"{apr['title']} was {decision.lower()}. {('Remark: ' + remarks) if remarks else ''}",
            )
            write_audit_log(
                cur,
                actor=user,
                action=f"{mapped_enum}_LEAVE",
                entity_type="leave_requests",
                entity_id=apr["entity_id"],
                branch_id=apr["branch_id"],
                old_values={"status": "Pending"},
                new_values={"status": decision, "remark": remarks},
            )
        elif apr["request_type"] == "Student Transfer" or apr["entity_type"] == "student_transfers":
            cur.execute(
                "UPDATE student_transfers SET status = %s, reviewed_by = %s, review_remark = %s WHERE id = %s",
                (decision, user["id"], remarks, apr["entity_id"]),
            )
            if decision == "Approved":
                cur.execute("SELECT student_id, to_branch FROM student_transfers WHERE id = %s", (apr["entity_id"],))
                trf = cur.fetchone()
                if trf:
                    cur.execute("SELECT id FROM branches WHERE name = %s LIMIT 1", (trf["to_branch"],))
                    target_br = cur.fetchone()
                    if target_br:
                        cur.execute("UPDATE students SET branch_id = %s WHERE id = %s", (target_br["id"], trf["student_id"]))
            create_notification(
                cur,
                user_id=apr["requested_by"],
                branch_id=apr["branch_id"],
                alert_type="TRANSFER_DECISION",
                title=f"Student Transfer {decision}",
                message=f"{apr['title']} was {decision.lower()}. {('Remark: ' + remarks) if remarks else ''}",
            )
            write_audit_log(
                cur,
                actor=user,
                action=f"{mapped_enum}_TRANSFER",
                entity_type="student_transfers",
                entity_id=apr["entity_id"],
                branch_id=apr["branch_id"],
                old_values={"status": "Pending"},
                new_values={"status": decision, "remark": remarks},
            )
        else:
            create_notification(
                cur,
                user_id=apr["requested_by"],
                branch_id=apr["branch_id"],
                alert_type="APPROVAL_DECISION",
                title=f"{apr['request_type']} {decision}",
                message=f"{apr['title']} was {decision.lower()}. {('Remark: ' + remarks) if remarks else ''}",
            )
            write_audit_log(
                cur,
                actor=user,
                action=f"{mapped_enum}_REQUEST",
                entity_type=apr["entity_type"],
                entity_id=apr["entity_id"],
                branch_id=apr["branch_id"],
                old_values={"status": "Pending"},
                new_values={"status": decision, "remark": remarks},
            )

    updated = fetch_one("SELECT * FROM approval_requests WHERE id = %s", (approval_id,))
    return {"ok": True, "approval": updated}


@router.get("/audit-logs")
def list_audit_logs(
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    clauses = ["1 = 1"]
    params: list = []
    if user["role"] == "Accountant":
        assigned = user.get("assigned_branch_ids") or []
        if branch_id is not None:
            if int(branch_id) not in assigned:
                raise HTTPException(status_code=403, detail="Access denied for requested branch.")
            clauses.append("l.branch_id = %s")
            params.append(branch_id)
        elif assigned:
            ph = ",".join(["%s"] * len(assigned))
            clauses.append(f"(l.branch_id IS NULL OR l.branch_id IN ({ph}))")
            params.extend(assigned)
    elif branch_id is not None:
        clauses.append("l.branch_id = %s")
        params.append(branch_id)

    rows = fetch_all(
        f"""
        SELECT l.*, b.name AS branch_name
        FROM financial_audit_logs l
        LEFT JOIN branches b ON b.id = l.branch_id
        WHERE {' AND '.join(clauses)}
        ORDER BY l.id DESC
        LIMIT 200
        """,
        tuple(params),
    )
    return {"ok": True, "audit_logs": rows}


@router.get("/notifications")
def list_notifications(user: dict = Depends(get_current_user)):
    rows = fetch_all(
        """
        SELECT id, alert_type, title, message, is_read, branch_id, created_at
        FROM notifications
        WHERE user_id = %s OR target_role = %s
        ORDER BY id DESC
        LIMIT 30
        """,
        (user["id"], user["role"]),
    )
    return {"ok": True, "notifications": rows}


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(notification_id: int, user: dict = Depends(get_current_user)):
    with db_transaction() as (_conn, cur):
        cur.execute(
            "UPDATE notifications SET is_read = 1 WHERE id = %s AND (user_id = %s OR target_role = %s)",
            (notification_id, user["id"], user["role"]),
        )
    return {"ok": True}


# ---------------- Super Admin Executive Dashboard ----------------
@router.get("/super-admin/dashboard")
def get_super_admin_dashboard(_user: dict = Depends(require_roles("Super Admin"))):
    branches = fetch_one("SELECT COUNT(*) AS total, SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active FROM branches")
    users_row = fetch_one("SELECT COUNT(*) AS total, SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active FROM users")
    students_row = fetch_one("SELECT COUNT(*) AS total FROM students")
    courses_row = fetch_one("SELECT COUNT(*) AS total FROM courses WHERE is_active = 1")
    batches_row = fetch_one("SELECT COUNT(*) AS total FROM batches WHERE status IN ('Running','Upcoming')")
    pending_aprs = fetch_one("SELECT COUNT(*) AS total FROM approval_requests WHERE status = 'Pending'")
    offers_row = fetch_one("SELECT COUNT(*) AS total FROM job_offers")
    fee_row = fetch_one(
        """
        SELECT COALESCE(SUM(CASE WHEN txn_type = 'Fee' AND status = 'Completed' THEN amount ELSE 0 END), 0) AS revenue,
               COALESCE(SUM(CASE WHEN txn_type IN ('Expense','Salary') AND status IN ('Completed','Pending') THEN amount ELSE 0 END), 0) AS expenditure
        FROM financial_transactions
        """
    )
    branch_summary = fetch_all(
        """
        SELECT b.id, b.code, b.name,
               (SELECT COUNT(*) FROM students s WHERE s.branch_id = b.id) AS students_count,
               (SELECT COUNT(*) FROM employees e WHERE e.branch_id = b.id AND e.is_active = 1) AS staff_count,
               (SELECT COALESCE(SUM(lt.amount), 0) FROM financial_transactions lt WHERE lt.branch_id = b.id AND lt.txn_type = 'Fee' AND lt.status = 'Completed') AS fees_collected,
               (SELECT COALESCE(SUM(be.amount), 0) FROM branch_expenses be WHERE be.branch_id = b.id AND be.status IN ('Approved','Paid')) AS expenses
        FROM branches b
        ORDER BY b.id
        """
    )
    return {
        "ok": True,
        "overview": {
            "total_branches": int(branches["total"] or 0),
            "active_branches": int(branches["active"] or 0),
            "total_users": int(users_row["total"] or 0),
            "active_users": int(users_row["active"] or 0),
            "total_students": int(students_row["total"] or 0),
            "active_courses": int(courses_row["total"] or 0),
            "running_batches": int(batches_row["total"] or 0),
            "pending_approvals": int(pending_aprs["total"] or 0),
            "placement_offers": int(offers_row["total"] or 0),
            "total_revenue": float(fee_row["revenue"] or 0),
            "total_expenditure": float(fee_row["expenditure"] or 0),
        },
        "branches": branch_summary,
    }


# ---------------- Super Admin User & Role Management ----------------
class AdminUserCreatePayload(BaseModel):
    name: str
    username: Optional[str] = None
    email: str
    password: str
    role: str
    branch_id: Optional[int] = None
    branch_ids: Optional[list[int]] = None
    status: str = "Active"


class AdminUserUpdatePayload(BaseModel):
    name: Optional[str] = None
    username: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = None
    role: Optional[str] = None
    branch_id: Optional[int] = None
    branch_ids: Optional[list[int]] = None
    status: Optional[str] = None


@router.get("/super-admin/users")
def list_super_admin_users(
    role: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    _user: dict = Depends(require_roles("Super Admin")),
):
    clauses = ["1 = 1"]
    params: list = []
    if role and role != "All":
        clauses.append("u.role = %s")
        params.append(role)
    if status and status != "All":
        clauses.append("u.is_active = %s")
        params.append(1 if status == "Active" else 0)
    rows = fetch_all(
        f"""
        SELECT u.id, u.user_code, u.name, u.email, u.role, u.primary_branch_id AS branch_id,
               b.name AS branch_name, CASE WHEN u.is_active = 1 THEN 'Active' ELSE 'Inactive' END AS status,
               u.two_factor_enabled, u.created_at
        FROM users u
        LEFT JOIN branches b ON b.id = u.primary_branch_id
        WHERE {' AND '.join(clauses)}
        ORDER BY u.id DESC
        """,
        tuple(params),
    )
    return {"ok": True, "users": rows}


@router.post("/super-admin/users")
def create_super_admin_user(payload: AdminUserCreatePayload, user: dict = Depends(require_roles("Super Admin"))):
    email = payload.email.strip().lower()
    if fetch_one("SELECT id FROM users WHERE LOWER(email) = %s", (email,)):
        raise HTTPException(status_code=409, detail="Email already exists.")
    if len(payload.password or "") < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    user_code = f"USR-{int(time.time() * 1000) % 1000000}"
    pw_hash = hash_password(payload.password)
    is_active = 1 if payload.status == "Active" else 0
    branch_ids = payload.branch_ids or ([payload.branch_id] if payload.branch_id else [])
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO users (user_code, name, email, password_hash, role, primary_branch_id, is_active)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (user_code, payload.name.strip(), email, pw_hash, payload.role.strip(), payload.branch_id, is_active),
        )
        new_uid = cur.lastrowid
        for bid in branch_ids:
            cur.execute("INSERT INTO user_branches (user_id, branch_id) VALUES (%s, %s)", (new_uid, int(bid)))
        write_audit_log(cur, actor=user, action="CREATE_USER", entity_type="users", entity_id=user_code, branch_id=payload.branch_id, new_values={"email": email, "role": payload.role})
    return {"ok": True, "user": fetch_one("SELECT id, user_code, name, email, role, primary_branch_id AS branch_id, CASE WHEN is_active = 1 THEN 'Active' ELSE 'Inactive' END AS status FROM users WHERE id = %s", (new_uid,))}


@router.put("/super-admin/users/{target_user_id}")
def update_super_admin_user(target_user_id: int, payload: AdminUserUpdatePayload, user: dict = Depends(require_roles("Super Admin"))):
    existing = fetch_one("SELECT * FROM users WHERE id = %s", (target_user_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="User not found.")
    next_email = payload.email.strip().lower() if payload.email else existing["email"]
    if next_email != existing["email"] and fetch_one("SELECT id FROM users WHERE LOWER(email) = %s AND id != %s", (next_email, target_user_id)):
        raise HTTPException(status_code=409, detail="Email already in use.")
    next_active = (1 if payload.status == "Active" else 0) if payload.status else existing["is_active"]
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            UPDATE users
            SET name = %s, email = %s, role = %s, primary_branch_id = %s, is_active = %s
            WHERE id = %s
            """,
            (
                payload.name.strip() if payload.name else existing["name"],
                next_email,
                payload.role.strip() if payload.role else existing["role"],
                payload.branch_id if payload.branch_id is not None else existing["primary_branch_id"],
                next_active,
                target_user_id,
            ),
        )
        if payload.password:
            cur.execute("UPDATE users SET password_hash = %s WHERE id = %s", (hash_password(payload.password), target_user_id))
        if payload.branch_ids is not None:
            cur.execute("DELETE FROM user_branches WHERE user_id = %s", (target_user_id,))
            for bid in payload.branch_ids:
                cur.execute("INSERT INTO user_branches (user_id, branch_id) VALUES (%s, %s)", (target_user_id, int(bid)))
        write_audit_log(cur, actor=user, action="UPDATE_USER", entity_type="users", entity_id=existing["user_code"], new_values={"role": payload.role or existing["role"], "is_active": next_active})
    return {"ok": True, "user": fetch_one("SELECT id, user_code, name, email, role, primary_branch_id AS branch_id, CASE WHEN is_active = 1 THEN 'Active' ELSE 'Inactive' END AS status FROM users WHERE id = %s", (target_user_id,))}


@router.patch("/super-admin/users/{target_user_id}/status")
def set_super_admin_user_status(target_user_id: int, status: str = Query(...), user: dict = Depends(require_roles("Super Admin"))):
    existing = fetch_one("SELECT * FROM users WHERE id = %s", (target_user_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="User not found.")
    next_active = 1 if status == "Active" else 0
    with db_transaction() as (_conn, cur):
        cur.execute("UPDATE users SET is_active = %s WHERE id = %s", (next_active, target_user_id))
        write_audit_log(cur, actor=user, action="UPDATE_USER_STATUS", entity_type="users", entity_id=existing["user_code"], old_values={"is_active": existing["is_active"]}, new_values={"is_active": next_active})
    return {"ok": True, "status": status}


# ---------------- Super Admin Branches, Courses, Admissions, Academics, Placements ----------------
class BranchCreatePayload(BaseModel):
    code: Optional[str] = None
    name: str
    city: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    is_active: bool = True


@router.get("/super-admin/branches")
def list_super_admin_branches(_user: dict = Depends(require_roles("Super Admin"))):
    rows = fetch_all(
        """
        SELECT b.*,
               (SELECT COUNT(*) FROM students s WHERE s.branch_id = b.id) AS students,
               (SELECT COUNT(*) FROM batches bt WHERE bt.branch_id = b.id) AS courses,
               (SELECT COUNT(*) FROM employees e WHERE e.branch_id = b.id AND e.is_active = 1) AS trainers,
               (SELECT COALESCE(SUM(lt.amount), 0) FROM financial_transactions lt WHERE lt.branch_id = b.id AND lt.txn_type = 'Fee' AND lt.status = 'Completed') AS revenue
        FROM branches b
        ORDER BY b.id
        """
    )
    return {"ok": True, "branches": rows}


@router.post("/super-admin/branches")
def create_super_admin_branch(payload: BranchCreatePayload, user: dict = Depends(require_roles("Super Admin"))):
    name = payload.name.strip()
    if fetch_one("SELECT id FROM branches WHERE LOWER(name) = LOWER(%s)", (name,)):
        raise HTTPException(status_code=409, detail="Branch already exists.")
    code = (payload.code or name[:3]).upper()
    with db_transaction() as (_conn, cur):
        cur.execute(
            "INSERT INTO branches (code, name, city, address, phone, email, is_active) VALUES (%s, %s, %s, %s, %s, %s, %s)",
            (code, name, payload.city or name, payload.address, payload.phone, payload.email, 1 if payload.is_active else 0),
        )
        bid = cur.lastrowid
        write_audit_log(cur, actor=user, action="CREATE_BRANCH", entity_type="branches", entity_id=code, branch_id=bid, new_values={"name": name})
    return {"ok": True, "branch": fetch_one("SELECT * FROM branches WHERE id = %s", (bid,))}


@router.put("/super-admin/branches/{branch_id}")
def update_super_admin_branch(branch_id: int, payload: BranchCreatePayload, user: dict = Depends(require_roles("Super Admin"))):
    existing = fetch_one("SELECT * FROM branches WHERE id = %s", (branch_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Branch not found.")
    with db_transaction() as (_conn, cur):
        cur.execute(
            "UPDATE branches SET name = %s, city = %s, address = %s, phone = %s, email = %s, is_active = %s WHERE id = %s",
            (payload.name.strip(), payload.city or payload.name.strip(), payload.address, payload.phone, payload.email, 1 if payload.is_active else 0, branch_id),
        )
        write_audit_log(cur, actor=user, action="UPDATE_BRANCH", entity_type="branches", entity_id=existing["code"], branch_id=branch_id)
    return {"ok": True, "branch": fetch_one("SELECT * FROM branches WHERE id = %s", (branch_id,))}


@router.get("/super-admin/courses")
def list_super_admin_courses(_user: dict = Depends(require_roles("Super Admin"))):
    rows = fetch_all(
        """
        SELECT c.*,
               (SELECT COUNT(*) FROM students s WHERE s.course_id = c.id) AS enrolled_students,
               (SELECT COUNT(*) FROM batches bt WHERE bt.course_id = c.id) AS batches_count
        FROM courses c
        ORDER BY c.id DESC
        """
    )
    return {"ok": True, "courses": rows}


@router.get("/super-admin/admissions")
def list_super_admin_admissions(branch_id: Optional[int] = Query(default=None), _user: dict = Depends(require_roles("Super Admin"))):
    clause = "WHERE s.branch_id = %s" if branch_id is not None else ""
    params = (branch_id,) if branch_id is not None else ()
    rows = fetch_all(
        f"""
        SELECT s.id, s.student_code, s.name, s.email, s.phone, s.enrollment_date,
               s.total_fee, s.concession, b.name AS branch_name, c.name AS course_name,
               COALESCE((SELECT SUM(si.paid_amount) FROM student_installments si WHERE si.student_id = s.id), s.paid_amount) AS paid_amount
        FROM students s
        JOIN branches b ON b.id = s.branch_id
        JOIN courses c ON c.id = s.course_id
        {clause}
        ORDER BY s.id DESC
        """,
        params,
    )
    return {"ok": True, "admissions": rows}


@router.get("/super-admin/academics")
def get_super_admin_academics(branch_id: Optional[int] = Query(default=None), _user: dict = Depends(require_roles("Super Admin"))):
    clause = "WHERE bt.branch_id = %s" if branch_id is not None else ""
    params = (branch_id,) if branch_id is not None else ()
    batches = fetch_all(
        f"""
        SELECT bt.*, c.name AS course_name, b.name AS branch_name, e.name AS trainer_name
        FROM batches bt
        JOIN courses c ON c.id = bt.course_id
        JOIN branches b ON b.id = bt.branch_id
        LEFT JOIN employees e ON e.id = bt.trainer_id
        {clause}
        ORDER BY bt.id DESC
        """,
        params,
    )
    syllabus = fetch_all("SELECT sm.*, c.name AS course_name FROM syllabus_modules sm JOIN courses c ON c.id = sm.course_id ORDER BY sm.id DESC")
    assessments = fetch_all("SELECT a.*, b.name AS branch_name FROM assessments a JOIN branches b ON b.id = a.branch_id ORDER BY a.assessment_date DESC")
    return {"ok": True, "batches": batches, "syllabus": syllabus, "assessments": assessments}


@router.get("/super-admin/placements")
def get_super_admin_placements(_user: dict = Depends(require_roles("Super Admin"))):
    companies = fetch_all("SELECT * FROM companies ORDER BY id DESC")
    jobs = fetch_all("SELECT jo.*, cp.name AS company_name FROM job_opportunities jo JOIN companies cp ON cp.id = jo.company_id ORDER BY jo.id DESC")
    offers = fetch_all(
        """
        SELECT jf.*, cp.name AS company_name, s.name AS student_name, s.student_code
        FROM job_offers jf
        JOIN companies cp ON cp.id = jf.company_id
        JOIN students s ON s.id = jf.student_id
        ORDER BY jf.id DESC
        """
    )
    invoices = fetch_all("SELECT ci.*, cp.name AS company_name, b.name AS branch_name FROM corporate_invoices ci JOIN companies cp ON cp.id = ci.company_id JOIN branches b ON b.id = ci.branch_id ORDER BY ci.id DESC")
    return {"ok": True, "companies": companies, "jobs": jobs, "offers": offers, "invoices": invoices}


class SuperAdminAnnouncementPayload(BaseModel):
    title: str
    category: str = "General"
    audience: str = "All"
    branch_id: Optional[int] = None
    message: str
    pinned: bool = False


@router.get("/super-admin/announcements")
def list_super_admin_announcements(_user: dict = Depends(require_roles("Super Admin", "Branch Owner", "Trainer", "Student"))):
    rows = fetch_all("SELECT a.*, b.name AS branch_name FROM announcements a LEFT JOIN branches b ON b.id = a.branch_id ORDER BY a.pinned DESC, a.id DESC")
    return {"ok": True, "announcements": rows}


@router.post("/super-admin/announcements")
def create_super_admin_announcement(payload: SuperAdminAnnouncementPayload, user: dict = Depends(require_roles("Super Admin"))):
    ref = f"ANN-{int(time.time()) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO announcements (reference, branch_id, title, category, audience, message, pinned, posted_by, posted_on, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'Active')
            """,
            (ref, payload.branch_id, payload.title.strip(), payload.category, payload.audience, payload.message.strip(), 1 if payload.pinned else 0, user["name"], date.today().isoformat()),
        )
        aid = cur.lastrowid
    return {"ok": True, "announcement": fetch_one("SELECT * FROM announcements WHERE id = %s", (aid,))}


@router.get("/super-admin/queries")
def list_super_admin_queries(_user: dict = Depends(require_roles("Super Admin"))):
    rows = fetch_all(
        """
        SELECT sq.*, s.name AS student_name, s.student_code, b.name AS branch_name
        FROM support_queries sq
        LEFT JOIN students s ON s.id = sq.student_id
        LEFT JOIN branches b ON b.id = sq.branch_id
        ORDER BY sq.id DESC
        """
    )
    return {"ok": True, "queries": rows}
