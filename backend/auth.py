from datetime import datetime, timedelta, timezone
from typing import Optional
import bcrypt
import jwt
from fastapi import Depends, HTTPException, Request, status
from backend.config import settings
from backend.db import fetch_all, fetch_one


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, password_hash: Optional[str]) -> bool:
    if not password_hash:
        return False
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), password_hash.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user: dict) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user["id"]),
        "email": user["email"],
        "role": user["role"],
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=settings.JWT_EXPIRES_HOURS)).timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def load_user_context(user_id: int) -> Optional[dict]:
    user = fetch_one(
        """
        SELECT id, user_code, name, email, role, primary_branch_id, is_active
        FROM users WHERE id = %s
        """,
        (user_id,),
    )
    if not user or not user["is_active"]:
        return None

    rows = fetch_all(
        "SELECT branch_id FROM user_branches WHERE user_id = %s",
        (user_id,),
    )
    assigned_ids = [int(r["branch_id"]) for r in rows]
    if user["primary_branch_id"] and int(user["primary_branch_id"]) not in assigned_ids:
        assigned_ids.append(int(user["primary_branch_id"]))

    ca_record = None
    if user["role"] == "CA":
        ca_record = fetch_one(
            "SELECT id, ca_code, status, branch_id, review_remark FROM ca_details WHERE user_id = %s OR email = %s ORDER BY id DESC LIMIT 1",
            (user_id, user["email"]),
        )

    return {
        "id": int(user["id"]),
        "user_code": user["user_code"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "primary_branch_id": int(user["primary_branch_id"]) if user["primary_branch_id"] else None,
        "assigned_branch_ids": assigned_ids,
        "ca_record": ca_record,
    }


def get_current_user(request: Request) -> dict:
    auth_header = request.headers.get("Authorization") or ""
    token = ""
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
    elif request.query_params.get("token"):
        token = str(request.query_params.get("token")).strip()

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token is required.",
        )

    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        user_id = int(payload["sub"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired.")
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token.")

    user_ctx = load_user_context(user_id)
    if not user_ctx:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive.")
    return user_ctx


def normalize_role_name(role: str) -> str:
    r = (role or "").strip()
    if r == "Trainer / Mentor":
        return "Trainer"
    if r == "Industry / Company":
        return "Company"
    return r


def require_roles(*allowed_roles: str):
    normalized_allowed = {normalize_role_name(r) for r in allowed_roles}

    def _checker(user: dict = Depends(get_current_user)) -> dict:
        user_role = normalize_role_name(user["role"])
        if user_role not in normalized_allowed and user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{user['role']}' is not authorized for this resource.",
            )
        return user

    return _checker


def resolve_student_record(user: dict) -> Optional[dict]:
    row = fetch_one(
        "SELECT * FROM students WHERE user_id = %s OR LOWER(email) = LOWER(%s) ORDER BY id ASC LIMIT 1",
        (user["id"], user["email"]),
    )
    return row


def require_approved_ca(user: dict = Depends(get_current_user)) -> dict:
    if user["role"] == "CA":
        ca = user.get("ca_record")
        if not ca or ca["status"] != "APPROVED":
            ca_status = ca["status"] if ca else "UNREGISTERED"
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"CA access blocked: current CA approval status is {ca_status}. Super Admin approval is required.",
            )
    return user


def resolve_finance_branch_scope(user: dict, requested_branch_id: Optional[int]) -> list[int]:
    """
    Enforces strict branch-level isolation at the backend SQL query boundary:
    - Super Admin: requested branch or all active branches.
    - Accountant: requested branch MUST be in assigned_branch_ids; 'All Branches' returns ONLY assigned_branch_ids.
    - Branch Owner: own primary_branch_id OR another branch ONLY if active grant exists in branch_access_grants.
    """
    role = user["role"]

    if role == "Super Admin":
        if requested_branch_id is not None:
            branch = fetch_one("SELECT id FROM branches WHERE id = %s AND is_active = 1", (requested_branch_id,))
            if not branch:
                raise HTTPException(status_code=404, detail="Branch not found.")
            return [int(branch["id"])]
        rows = fetch_all("SELECT id FROM branches WHERE is_active = 1 ORDER BY id")
        return [int(r["id"]) for r in rows]

    if role == "Accountant":
        assigned = user.get("assigned_branch_ids") or []
        if not assigned:
            raise HTTPException(status_code=403, detail="No branches assigned to this accountant.")
        if requested_branch_id is not None:
            if int(requested_branch_id) not in assigned:
                raise HTTPException(
                    status_code=403,
                    detail="Access denied: You are not assigned to the requested branch.",
                )
            return [int(requested_branch_id)]
        return assigned

    if role == "Branch Owner":
        own_branch_id = user.get("primary_branch_id")
        if not own_branch_id:
            raise HTTPException(status_code=403, detail="Branch Owner has no assigned primary branch.")

        if requested_branch_id is None or int(requested_branch_id) == int(own_branch_id):
            return [int(own_branch_id)]

        target_id = int(requested_branch_id)
        branch = fetch_one("SELECT id, name FROM branches WHERE id = %s AND is_active = 1", (target_id,))
        if not branch:
            raise HTTPException(status_code=404, detail="Target branch not found.")

        grant = fetch_one(
            """
            SELECT id, expires_at FROM branch_access_grants
            WHERE branch_owner_id = %s AND branch_id = %s AND is_active = 1
              AND (expires_at IS NULL OR expires_at > NOW())
            """,
            (user["id"], target_id),
        )
        if grant:
            return [target_id]

        latest_req = fetch_one(
            """
            SELECT status, review_remark FROM branch_access_requests
            WHERE branch_owner_id = %s AND target_branch_id = %s
            ORDER BY id DESC LIMIT 1
            """,
            (user["id"], target_id),
        )
        req_status = latest_req["status"] if latest_req else "NONE"
        if req_status == "PENDING":
            msg = f"Access request for {branch['name']} is pending Super Admin approval."
        elif req_status == "REJECTED":
            remark = latest_req.get("review_remark") or "Rejected by Super Admin."
            msg = f"Access request for {branch['name']} was rejected: {remark}"
        else:
            msg = f"Cross-branch access to {branch['name']} requires Super Admin approval."

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"message": msg, "code": f"BRANCH_ACCESS_{req_status}", "request_status": req_status, "branch_id": target_id},
        )

    raise HTTPException(status_code=403, detail=f"Role '{role}' cannot access branch finance data.")
