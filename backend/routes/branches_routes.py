from fastapi import APIRouter, Depends
from backend.auth import get_current_user
from backend.db import fetch_all

router = APIRouter(prefix="/api/branches", tags=["branches"])


@router.get("")
def list_branches(user: dict = Depends(get_current_user)):
    role = user["role"]
    all_branches = fetch_all(
        "SELECT id, code, name, city, manager_name, phone, address, is_active FROM branches WHERE is_active = 1 ORDER BY id"
    )

    if role == "Accountant":
        assigned = set(user.get("assigned_branch_ids") or [])
        filtered = [b for b in all_branches if int(b["id"]) in assigned]
        return {"ok": True, "branches": filtered, "supports_all_branches": True}

    if role == "Branch Owner":
        own_id = user.get("primary_branch_id")
        grants = fetch_all(
            """
            SELECT branch_id FROM branch_access_grants
            WHERE branch_owner_id = %s AND is_active = 1 AND (expires_at IS NULL OR expires_at > NOW())
            """,
            (user["id"],),
        )
        granted_ids = {int(g["branch_id"]) for g in grants}

        reqs = fetch_all(
            """
            SELECT target_branch_id, status, review_remark
            FROM branch_access_requests
            WHERE branch_owner_id = %s
            ORDER BY id DESC
            """,
            (user["id"],),
        )
        latest_req_by_branch = {}
        for r in reqs:
            bid = int(r["target_branch_id"])
            if bid not in latest_req_by_branch:
                latest_req_by_branch[bid] = r

        enriched = []
        for b in all_branches:
            bid = int(b["id"])
            is_own = own_id is not None and bid == int(own_id)
            has_grant = bid in granted_ids
            req = latest_req_by_branch.get(bid)
            access_status = (
                "OWN"
                if is_own
                else "GRANTED"
                if has_grant
                else req["status"]
                if req
                else "NONE"
            )
            enriched.append(
                {
                    **b,
                    "is_own_branch": is_own,
                    "has_access": is_own or has_grant,
                    "access_status": access_status,
                    "review_remark": req["review_remark"] if req else None,
                }
            )
        return {"ok": True, "branches": enriched, "supports_all_branches": False}

    return {"ok": True, "branches": all_branches, "supports_all_branches": True}
