from datetime import datetime
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from backend.audit_utils import create_notification, write_audit_log
from backend.auth import get_current_user, require_roles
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
