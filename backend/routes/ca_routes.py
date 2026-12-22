import time
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from backend.audit_utils import create_notification, write_audit_log
from backend.auth import get_current_user, hash_password, require_approved_ca, require_roles
from backend.db import db_transaction, fetch_all, fetch_one
from backend.services.email_service import send_ca_statement_email

router = APIRouter(prefix="/api/ca", tags=["ca"])


class CADetailsCreate(BaseModel):
    name: str
    firm_name: str
    reg_number: str
    email: EmailStr
    phone: str
    branch_id: Optional[int] = None
    notes: Optional[str] = None
    password: Optional[str] = "password123"

class CASubmissionCreate(BaseModel):
    ca_id: Optional[int] = None
    branch_id: Optional[int] = None
    period_label: str
    remarks: Optional[str] = None
    checklist_items: Optional[list[str]] = None


@router.get("/details")
def list_ca_details(user: dict = Depends(require_roles("Super Admin", "Accountant", "CA"))):
    if user["role"] == "CA":
        rows = fetch_all(
            """
            SELECT c.*, b.name AS branch_name, req.name AS requested_by_name, rev.name AS reviewed_by_name
            FROM ca_details c
            LEFT JOIN branches b ON b.id = c.branch_id
            LEFT JOIN users req ON req.id = c.requested_by
            LEFT JOIN users rev ON rev.id = c.reviewed_by
            WHERE c.user_id = %s OR LOWER(c.email) = LOWER(%s)
            ORDER BY c.id DESC
            """,
            (user["id"], user["email"]),
        )
        return {"ok": True, "ca_details": rows}

    rows = fetch_all(
        """
        SELECT c.*, b.name AS branch_name, req.name AS requested_by_name, rev.name AS reviewed_by_name
        FROM ca_details c
        LEFT JOIN branches b ON b.id = c.branch_id
        LEFT JOIN users req ON req.id = c.requested_by
        LEFT JOIN users rev ON rev.id = c.reviewed_by
        ORDER BY c.id DESC
        """
    )
    return {"ok": True, "ca_details": rows}


@router.post("/details")
def create_ca_details(
    payload: CADetailsCreate,
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    name = payload.name.strip()
    firm_name = payload.firm_name.strip()
    reg_number = payload.reg_number.strip().upper()
    email = payload.email.strip().lower()
    phone = payload.phone.strip()

    if not name or not firm_name or not reg_number or not phone:
        raise HTTPException(status_code=400, detail="Name, firm name, registration number, and phone are required.")

    existing_reg = fetch_one("SELECT id FROM ca_details WHERE UPPER(reg_number) = %s", (reg_number,))
    if existing_reg:
        raise HTTPException(status_code=409, detail="A CA with this registration/membership number already exists.")

    if payload.branch_id is not None:
        branch = fetch_one("SELECT id FROM branches WHERE id = %s AND is_active = 1", (payload.branch_id,))
        if not branch:
            raise HTTPException(status_code=404, detail="Selected branch not found.")

    ca_code = f"CA-{int(time.time() * 1000) % 1000000}"
    apr_code = f"APR-{int(time.time() * 1000) % 1000000}"

    with db_transaction() as (_conn, cur):
        # Create or link CA user account so the CA can log in once approved
        cur.execute("SELECT id, role FROM users WHERE LOWER(email) = %s", (email,))
        existing_user = cur.fetchone()
        if existing_user:
            ca_user_id = int(existing_user["id"])
        else:
            user_code = f"USR-CA-{int(time.time() * 1000) % 100000}"
            pw_hash = hash_password(payload.password or "password123")
            cur.execute(
                """
                INSERT INTO users (user_code, name, email, password_hash, role, primary_branch_id, auth_provider, two_factor_enabled)
                VALUES (%s, %s, %s, %s, 'CA', %s, 'Email', 0)
                """,
                (user_code, name, email, pw_hash, payload.branch_id),
            )
            ca_user_id = cur.lastrowid

        cur.execute(
            """
            INSERT INTO ca_details (ca_code, user_id, name, firm_name, reg_number, email, phone, branch_id, notes, status, requested_by)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'PENDING', %s)
            """,
            (ca_code, ca_user_id, name, firm_name, reg_number, email, phone, payload.branch_id, payload.notes, user["id"]),
        )
        ca_id = cur.lastrowid

        cur.execute(
            """
            INSERT INTO approval_requests (approval_code, request_type, entity_type, entity_id, branch_id, title, details, amount, status, requested_by)
            VALUES (%s, 'New CA Details', 'ca_details', %s, %s, %s, %s, NULL, 'Pending', %s)
            """,
            (
                apr_code,
                ca_id,
                payload.branch_id,
                f"New CA Registration: {name} ({firm_name})",
                f"Membership: {reg_number} | Email: {email} | Phone: {phone}",
                user["id"],
            ),
        )

        create_notification(
            cur,
            target_role="Super Admin",
            branch_id=payload.branch_id,
            alert_type="CA_APPROVAL_REQUIRED",
            title=f"New CA Details Pending Approval ({name})",
            message=f"{user['name']} submitted CA {name} ({firm_name}, Reg: {reg_number}) for Super Admin approval.",
        )

        write_audit_log(
            cur,
            actor=user,
            action="CREATE_CA_DETAILS",
            entity_type="ca_details",
            entity_id=ca_code,
            branch_id=payload.branch_id,
            new_values={"name": name, "firm_name": firm_name, "reg_number": reg_number, "status": "PENDING"},
        )

    created = fetch_one(
        """
        SELECT c.*, b.name AS branch_name
        FROM ca_details c LEFT JOIN branches b ON b.id = c.branch_id
        WHERE c.id = %s
        """,
        (ca_id,),
    )
    return {
        "ok": True,
        "ca_detail": created,
        "message": "CA details saved as PENDING and sent to Super Admin for approval.",
    }


@router.get("/submissions")
def list_ca_submissions(
    user: dict = Depends(require_roles("Super Admin", "Accountant", "CA")),
    _approved_ca: dict = Depends(require_approved_ca),
):
    rows = fetch_all(
        """
        SELECT s.*, c.name AS ca_name, c.firm_name, c.status AS ca_status, b.name AS branch_name, u.name AS submitted_by_name
        FROM ca_monthly_submissions s
        JOIN ca_details c ON c.id = s.ca_id
        LEFT JOIN branches b ON b.id = s.branch_id
        LEFT JOIN users u ON u.id = s.submitted_by
        ORDER BY s.id DESC
        """
    )
    return {"ok": True, "submissions": rows}


# @router.post("/submissions")
# def create_ca_submission(
#     payload: CASubmissionCreate,
#     user: dict = Depends(require_roles("Super Admin", "Accountant", "CA")),
#     _approved_ca: dict = Depends(require_approved_ca),
# ):
#     if user["role"] == "CA":
#         ca_row = user.get("ca_record")
#     else:
#         if payload.ca_id is not None:
#             ca_row = fetch_one("SELECT id, ca_code, name, status FROM ca_details WHERE id = %s", (payload.ca_id,))
#         else:
#             ca_row = fetch_one(
#                 "SELECT id, ca_code, name, status FROM ca_details WHERE status = 'APPROVED' ORDER BY id DESC LIMIT 1"
#             )

#     if not ca_row:
#         raise HTTPException(status_code=404, detail="CA record not found.")

#     if ca_row["status"] != "APPROVED":
#         raise HTTPException(
#             status_code=403,
#             detail=f"Cannot submit CA report: CA '{ca_row.get('name', ca_row['id'])}' status is {ca_row['status']}. Only APPROVED CAs can submit reports.",
#         )

#     sub_code = f"CA-SUB-{int(time.time() * 1000) % 1000000}"
#     with db_transaction() as (_conn, cur):
#         cur.execute(
#             """
#             INSERT INTO ca_monthly_submissions (submission_code, ca_id, branch_id, period_label, remarks, delivery_status, submitted_by)
#             VALUES (%s, %s, %s, %s, %s, 'Sent', %s)
#             """,
#             (sub_code, ca_row["id"], payload.branch_id, payload.period_label.strip(), payload.remarks, user["id"]),
#         )
#         sub_id = cur.lastrowid
#         write_audit_log(
#             cur,
#             actor=user,
#             action="SUBMIT_CA_REPORT",
#             entity_type="ca_monthly_submissions",
#             entity_id=sub_code,
#             branch_id=payload.branch_id,
#             new_values={"ca_id": ca_row["id"], "period_label": payload.period_label},
#         )

#     created = fetch_one("SELECT * FROM ca_monthly_submissions WHERE id = %s", (sub_id,))
#     return {"ok": True, "submission": created}

@router.post("/submissions")
def create_ca_submission(
    payload: CASubmissionCreate,
    user: dict = Depends(require_roles("Super Admin", "Accountant", "CA")),
    _approved_ca: dict = Depends(require_approved_ca),
):
    if user["role"] == "CA":
        ca_row = user.get("ca_record")
    else:
        if payload.ca_id is not None:
            ca_row = fetch_one(
                "SELECT id, ca_code, name, firm_name, email, status FROM ca_details WHERE id = %s",
                (payload.ca_id,),
            )
        else:
            ca_row = fetch_one(
                "SELECT id, ca_code, name, firm_name, email, status FROM ca_details WHERE status = 'APPROVED' ORDER BY id DESC LIMIT 1"
            )

    if not ca_row:
        raise HTTPException(status_code=404, detail="CA record not found.")

    if ca_row["status"] != "APPROVED":
        raise HTTPException(
            status_code=403,
            detail=f"Cannot submit CA report: CA '{ca_row.get('name', ca_row['id'])}' status is {ca_row['status']}. Only APPROVED CAs can submit reports.",
        )

    ca_email = (ca_row.get("email") or "").strip()
    ca_firm = (ca_row.get("firm_name") or "").strip()
    if not ca_email:
        extra = fetch_one("SELECT firm_name, email FROM ca_details WHERE id = %s", (ca_row["id"],))
        if extra:
            ca_email = (extra.get("email") or "").strip()
            ca_firm = ca_firm or (extra.get("firm_name") or "").strip()

    branch_name = "All Branches"
    if payload.branch_id is not None:
        b_row = fetch_one("SELECT name FROM branches WHERE id = %s", (payload.branch_id,))
        if b_row and b_row.get("name"):
            branch_name = b_row["name"]

    sub_code = f"CA-SUB-{int(time.time() * 1000) % 1000000}"
    email_res = send_ca_statement_email(
        to_email=ca_email,
        ca_name=ca_row.get("name") or "Chartered Accountant",
        period_label=payload.period_label.strip(),
        submission_code=sub_code,
        firm_name=ca_firm,
        branch_name=branch_name,
        remarks=(payload.remarks or "").strip(),
        submitted_by=user.get("name") or user.get("email") or user.get("role") or "Accountant",
        checklist_items=payload.checklist_items,
    )
    if not email_res.get("ok"):
        raise HTTPException(
            status_code=502,
            detail=email_res.get("errorMessage") or "Failed to send CA email via Resend.",
        )

    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO ca_monthly_submissions (submission_code, ca_id, branch_id, period_label, remarks, delivery_status, submitted_by)
            VALUES (%s, %s, %s, %s, %s, 'Sent', %s)
            """,
            (sub_code, ca_row["id"], payload.branch_id, payload.period_label.strip(), payload.remarks, user["id"]),
        )
        sub_id = cur.lastrowid
        write_audit_log(
            cur,
            actor=user,
            action="SUBMIT_CA_REPORT",
            entity_type="ca_monthly_submissions",
            entity_id=sub_code,
            branch_id=payload.branch_id,
            new_values={
                "ca_id": ca_row["id"],
                "period_label": payload.period_label,
                "email_provider": email_res.get("providerName"),
                "email_recipient": email_res.get("recipient"),
                "intended_recipient": email_res.get("intendedRecipient"),
                "email_ref": email_res.get("providerRef"),
            },
        )

    created = fetch_one("SELECT * FROM ca_monthly_submissions WHERE id = %s", (sub_id,))
    return {"ok": True, "submission": created, "email": email_res}