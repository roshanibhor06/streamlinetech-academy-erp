import time
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.audit_utils import create_notification, write_audit_log
from backend.auth import require_roles
from backend.db import db_transaction, fetch_all, fetch_one

router = APIRouter(prefix="/api/branch-access", tags=["branch-access"])


class BranchAccessRequestCreate(BaseModel):
    target_branch_id: int
    reason: Optional[str] = "Cross-branch financial performance review"


@router.get("/my-requests")
def my_branch_access_requests(user: dict = Depends(require_roles("Branch Owner"))):
    requests = fetch_all(
        """
        SELECT bar.id, bar.request_code, bar.target_branch_id, b.name AS target_branch_name,
               bar.reason, bar.status, bar.review_remark, bar.reviewed_at, bar.expires_at, bar.created_at
        FROM branch_access_requests bar
        JOIN branches b ON b.id = bar.target_branch_id
        WHERE bar.branch_owner_id = %s
        ORDER BY bar.id DESC
        """,
        (user["id"],),
    )
    grants = fetch_all(
        """
        SELECT bag.id, bag.branch_id, b.name AS branch_name, bag.approved_at, bag.expires_at, bag.is_active
        FROM branch_access_grants bag
        JOIN branches b ON b.id = bag.branch_id
        WHERE bag.branch_owner_id = %s AND bag.is_active = 1
          AND (bag.expires_at IS NULL OR bag.expires_at > NOW())
        ORDER BY bag.id DESC
        """,
        (user["id"],),
    )
    return {"ok": True, "requests": requests, "grants": grants}


@router.post("/requests")
def request_branch_access(
    payload: BranchAccessRequestCreate,
    user: dict = Depends(require_roles("Branch Owner")),
):
    own_id = user.get("primary_branch_id")
    target_id = int(payload.target_branch_id)
    if own_id and target_id == int(own_id):
        raise HTTPException(status_code=400, detail="You already have default access to your own branch.")

    target_branch = fetch_one("SELECT id, name FROM branches WHERE id = %s AND is_active = 1", (target_id,))
    if not target_branch:
        raise HTTPException(status_code=404, detail="Target branch not found.")

    active_grant = fetch_one(
        """
        SELECT id FROM branch_access_grants
        WHERE branch_owner_id = %s AND branch_id = %s AND is_active = 1
          AND (expires_at IS NULL OR expires_at > NOW())
        """,
        (user["id"], target_id),
    )
    if active_grant:
        return {"ok": True, "status": "APPROVED", "message": f"Access already granted for {target_branch['name']}."}

    existing_pending = fetch_one(
        """
        SELECT id, request_code, status FROM branch_access_requests
        WHERE branch_owner_id = %s AND target_branch_id = %s AND status = 'PENDING'
        ORDER BY id DESC LIMIT 1
        """,
        (user["id"], target_id),
    )
    if existing_pending:
        return {
            "ok": True,
            "request": existing_pending,
            "message": "Access request already sent to Super Admin, awaiting approval.",
        }

    req_code = f"BAR-{int(time.time() * 1000) % 1000000}"
    apr_code = f"APR-{int(time.time() * 1000) % 1000000}"
    reason = (payload.reason or "").strip() or f"Cross-branch finance overview access for {target_branch['name']}"

    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO branch_access_requests (request_code, branch_owner_id, target_branch_id, reason, status)
            VALUES (%s, %s, %s, %s, 'PENDING')
            """,
            (req_code, user["id"], target_id, reason),
        )
        req_id = cur.lastrowid

        cur.execute(
            """
            INSERT INTO approval_requests (approval_code, request_type, entity_type, entity_id, branch_id, title, details, amount, status, requested_by)
            VALUES (%s, 'Branch Access Request', 'branch_access_requests', %s, %s, %s, %s, NULL, 'Pending', %s)
            """,
            (
                apr_code,
                req_id,
                target_id,
                f"Branch Access: {user['name']} -> {target_branch['name']}",
                reason,
                user["id"],
            ),
        )

        create_notification(
            cur,
            target_role="Super Admin",
            branch_id=target_id,
            alert_type="BRANCH_ACCESS_REQUEST",
            title=f"New Branch Access Request ({target_branch['name']})",
            message=f"Branch Owner {user['name']} requested read access to {target_branch['name']} Finance Overview.",
        )

        write_audit_log(
            cur,
            actor=user,
            action="REQUEST_BRANCH_ACCESS",
            entity_type="branch_access_requests",
            entity_id=req_code,
            branch_id=target_id,
            new_values={"target_branch_id": target_id, "status": "PENDING", "reason": reason},
            audit_flag="Access Control",
        )

    return {
        "ok": True,
        "status": "PENDING",
        "request_code": req_code,
        "message": "Access request sent to Super Admin, awaiting approval.",
    }
