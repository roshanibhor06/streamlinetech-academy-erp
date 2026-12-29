# import random
# import smtplib
# import time
# from email.message import EmailMessage
# from fastapi import APIRouter, Depends, HTTPException
# from pydantic import BaseModel, EmailStr
# from backend.services.email_service import send_otp_emails
# from backend.auth import create_access_token, get_current_user, hash_password, load_user_context, verify_password
# from backend.config import settings
# from backend.db import db_transaction, fetch_one
# from backend.services.whatsapp_service import is_whatsapp_configured

# router = APIRouter(prefix="/api", tags=["auth"])

# # In-memory 6-digit Email OTP store: { email: { code, expires_at, attempts } }
# _OTP_STORE: dict[str, dict] = {}


# class LoginPayload(BaseModel):
#     email: EmailStr
#     password: str


# class RegisterPayload(BaseModel):
#     name: str
#     email: EmailStr
#     password: str
#     role: str = "Student"
#     branch: str = "Pune"
#     phone: str = "+91 98000 00000"


# class EmailOtpSendPayload(BaseModel):
#     email: EmailStr
#     name: str = "User"


# class EmailOtpVerifyPayload(BaseModel):
#     email: EmailStr
#     code: str


# @router.get("/health")
# def health():
#     return {
#         "ok": True,
#         "backend": "python-fastapi",
#         "emailConfigured": bool(settings.SMTP_USER and settings.SMTP_PASS),
#         "whatsappConfigured": is_whatsapp_configured(),
#     }


# @router.post("/auth/login")
# def login(payload: LoginPayload):
#     email = payload.email.strip().lower()
#     user = fetch_one(
#         """
#         SELECT id, user_code, name, email, password_hash, role, primary_branch_id, is_active, two_factor_enabled, two_factor_method
#         FROM users WHERE LOWER(email) = %s
#         """,
#         (email,),
#     )
#     if not user or not user["is_active"] or not verify_password(payload.password, user.get("password_hash")):
#         raise HTTPException(status_code=401, detail="Invalid email or password.")

#     ctx = load_user_context(int(user["id"]))
#     token = create_access_token(user)
#     return {
#         "ok": True,
#         "token": token,
#         "user": ctx,
#     }


# @router.post("/auth/register")
# def register(payload: RegisterPayload):
#     email = payload.email.strip().lower()
#     if len(payload.password) < 6:
#         raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
#     existing = fetch_one("SELECT id FROM users WHERE LOWER(email) = %s", (email,))
#     if existing:
#         raise HTTPException(status_code=409, detail="An account with this email already exists.")

#     allowed_roles = {
#         "Super Admin",
#         "Accountant",
#         "Branch Owner",
#         "Trainer",
#         "Trainer / Mentor",
#         "Student",
#         "Company",
#         "Industry / Company",
#         "CA",
#     }
#     role = payload.role.strip()
#     if role not in allowed_roles:
#         raise HTTPException(status_code=400, detail=f"Unsupported role '{role}'.")

#     b_row = fetch_one("SELECT id, name FROM branches WHERE LOWER(name) = LOWER(%s) LIMIT 1", (payload.branch.strip(),))
#     if not b_row:
#         b_row = fetch_one("SELECT id, name FROM branches ORDER BY id LIMIT 1")
#     branch_id = int(b_row["id"]) if b_row else None

#     user_code = f"USR-{int(time.time() * 1000) % 1000000}"
#     pw_hash = hash_password(payload.password)
#     primary_bid = None if role in ("Super Admin", "Company", "Industry / Company", "CA") else branch_id

#     with db_transaction() as (_conn, cur):
#         cur.execute(
#             """
#             INSERT INTO users (user_code, name, email, password_hash, role, primary_branch_id, auth_provider, two_factor_enabled)
#             VALUES (%s, %s, %s, %s, %s, %s, 'Email', 0)
#             """,
#             (user_code, payload.name.strip(), email, pw_hash, role, primary_bid),
#         )
#         new_uid = cur.lastrowid

#         if primary_bid:
#             cur.execute("INSERT IGNORE INTO user_branches (user_id, branch_id) VALUES (%s, %s)", (new_uid, primary_bid))

#         if role == "Student" and branch_id:
#             cur.execute("SELECT id, total_fee FROM courses ORDER BY id LIMIT 1")
#             crs = cur.fetchone()
#             if crs:
#                 scode = f"STU-{int(time.time() * 1000) % 1000000}"
#                 cur.execute(
#                     """
#                     INSERT INTO students (student_code, user_id, name, email, phone, branch_id, course_id, total_fee, concession, paid_amount, fee_status, enrollment_date)
#                     VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 0, 0, 'Pending', CURDATE())
#                     """,
#                     (scode, new_uid, payload.name.strip(), email, payload.phone.strip(), branch_id, crs["id"], crs["total_fee"]),
#                 )
#         elif role in ("Trainer", "Trainer / Mentor") and branch_id:
#             ecode = f"EMP-{int(time.time() * 1000) % 100000}"
#             cur.execute(
#                 "INSERT INTO employees (emp_code, user_id, name, designation, branch_id) VALUES (%s, %s, %s, 'Trainer', %s)",
#                 (ecode, new_uid, payload.name.strip(), branch_id),
#             )
#         elif role in ("Company", "Industry / Company"):
#             ccode = f"CMP-{int(time.time() * 1000) % 100000}"
#             cur.execute(
#                 "INSERT INTO companies (company_code, user_id, name, hr_email, hr_phone, status) VALUES (%s, %s, %s, %s, %s, 'Active')",
#                 (ccode, new_uid, payload.name.strip(), email, payload.phone.strip()),
#             )

#     ctx = load_user_context(int(new_uid))
#     token = create_access_token({"id": new_uid, "email": email, "role": role})
#     return {"ok": True, "token": token, "user": ctx}


# @router.get("/auth/me")
# def me(user: dict = Depends(get_current_user)):
#     return {"ok": True, "user": user}


# @router.post("/2fa/send-email-otp")
# def send_email_otp(payload: EmailOtpSendPayload):
#     email = payload.email.strip().lower()
#     if not settings.SMTP_USER or not settings.SMTP_PASS:
#         raise HTTPException(
#             status_code=503,
#             detail="SMTP_USER and SMTP_PASS are not set in .env.",
#         )

#     code = str(random.randint(100000, 999999))
#     _OTP_STORE[email] = {
#         "code": code,
#         "expires_at": time.time() + 300,
#         "attempts": 0,
#     }

#     msg = EmailMessage()
#     msg["Subject"] = f"{code} is your Streamline Tech Erp verification code"
#     msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_USER}>"
#     msg["To"] = email
#     msg.set_content(
#         f"Hello {payload.name},\n\nYour 6-digit verification code is: {code}\nThis code expires in 5 minutes."
#     )

#     try:
#         host = settings.SMTP_HOST or "smtp.gmail.com"
#         port = settings.SMTP_PORT or 587
#         if port == 465:
#             with smtplib.SMTP_SSL(host, port, timeout=15) as smtp:
#                 smtp.login(settings.SMTP_USER, settings.SMTP_PASS)
#                 smtp.send_message(msg)
#         else:
#             with smtplib.SMTP(host, port, timeout=15) as smtp:
#                 smtp.starttls()
#                 smtp.login(settings.SMTP_USER, settings.SMTP_PASS)
#                 smtp.send_message(msg)
#         return {"ok": True, "message": f"OTP sent to {email}"}
#     except Exception as exc:
#         _OTP_STORE.pop(email, None)
#         raise HTTPException(status_code=500, detail=f"Failed to send OTP email: {exc}")


# @router.post("/2fa/verify-email-otp")
# def verify_email_otp(payload: EmailOtpVerifyPayload):
#     email = payload.email.strip().lower()
#     code = payload.code.strip()
#     record = _OTP_STORE.get(email)
#     if not record:
#         raise HTTPException(status_code=400, detail="No active OTP found. Click Resend OTP.")
#     if time.time() > record["expires_at"]:
#         _OTP_STORE.pop(email, None)
#         raise HTTPException(status_code=400, detail="OTP expired. Please request a new code.")

#     record["attempts"] += 1
#     if record["attempts"] > 5:
#         _OTP_STORE.pop(email, None)
#         raise HTTPException(status_code=429, detail="Too many invalid attempts.")

#     if record["code"] != code:
#         raise HTTPException(status_code=400, detail="Incorrect Email OTP code.")

#     _OTP_STORE.pop(email, None)
#     return {"ok": True}



import hmac
import secrets
import time
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from backend.auth import create_access_token, get_current_user, hash_password, load_user_context, verify_password
from backend.db import db_transaction, fetch_one
from backend.services.email_service import _cfg, send_otp_email
from backend.services.whatsapp_service import is_whatsapp_configured

router = APIRouter(prefix="/api", tags=["auth"])

# In-memory 6-digit Email OTP store: { email: { code, expires_at, attempts } }
_OTP_STORE: dict[str, dict] = {}


class LoginPayload(BaseModel):
    email: EmailStr
    password: str


class RegisterPayload(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "Student"
    branch: str = "Pune"
    phone: str = "+91 98000 00000"


class EmailOtpSendPayload(BaseModel):
    email: EmailStr
    name: str = "User"


class EmailOtpVerifyPayload(BaseModel):
    email: EmailStr
    code: str


@router.get("/health")
def health():
    email_configured = (
        _cfg("EMAIL_PROVIDER", "resend").lower() == "resend"
        and bool(_cfg("RESEND_API_KEY"))
    )
    return {
        "ok": True,
        "backend": "python-fastapi",
        "emailConfigured": email_configured,
        "whatsappConfigured": is_whatsapp_configured(),
    }


@router.post("/auth/login")
def login(payload: LoginPayload):
    email = payload.email.strip().lower()
    user = fetch_one(
        """
        SELECT id, user_code, name, email, password_hash, role, primary_branch_id, is_active, two_factor_enabled, two_factor_method
        FROM users WHERE LOWER(email) = %s
        """,
        (email,),
    )
    if not user or not user["is_active"] or not verify_password(payload.password, user.get("password_hash")):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    ctx = load_user_context(int(user["id"]))
    token = create_access_token(user)
    return {
        "ok": True,
        "token": token,
        "user": ctx,
    }


@router.post("/auth/register")
def register(payload: RegisterPayload):
    email = payload.email.strip().lower()
    if len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    existing = fetch_one("SELECT id FROM users WHERE LOWER(email) = %s", (email,))
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    allowed_roles = {
        "Super Admin",
        "Accountant",
        "Branch Owner",
        "Trainer",
        "Trainer / Mentor",
        "Student",
        "Company",
        "Industry / Company",
        "CA",
    }
    role = payload.role.strip()
    if role not in allowed_roles:
        raise HTTPException(status_code=400, detail=f"Unsupported role '{role}'.")

    b_row = fetch_one("SELECT id, name FROM branches WHERE LOWER(name) = LOWER(%s) LIMIT 1", (payload.branch.strip(),))
    if not b_row:
        b_row = fetch_one("SELECT id, name FROM branches ORDER BY id LIMIT 1")
    branch_id = int(b_row["id"]) if b_row else None

    user_code = f"USR-{int(time.time() * 1000) % 1000000}"
    pw_hash = hash_password(payload.password)
    primary_bid = None if role in ("Super Admin", "Company", "Industry / Company", "CA") else branch_id

    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO users (user_code, name, email, password_hash, role, primary_branch_id, auth_provider, two_factor_enabled)
            VALUES (%s, %s, %s, %s, %s, %s, 'Email', 0)
            """,
            (user_code, payload.name.strip(), email, pw_hash, role, primary_bid),
        )
        new_uid = cur.lastrowid

        if primary_bid:
            cur.execute("INSERT IGNORE INTO user_branches (user_id, branch_id) VALUES (%s, %s)", (new_uid, primary_bid))

        if role == "Student" and branch_id:
            cur.execute("SELECT id, total_fee FROM courses ORDER BY id LIMIT 1")
            crs = cur.fetchone()
            if crs:
                scode = f"STU-{int(time.time() * 1000) % 1000000}"
                cur.execute(
                    """
                    INSERT INTO students (student_code, user_id, name, email, phone, branch_id, course_id, total_fee, concession, paid_amount, fee_status, enrollment_date)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 0, 0, 'Pending', CURDATE())
                    """,
                    (scode, new_uid, payload.name.strip(), email, payload.phone.strip(), branch_id, crs["id"], crs["total_fee"]),
                )
        elif role in ("Trainer", "Trainer / Mentor") and branch_id:
            ecode = f"EMP-{int(time.time() * 1000) % 1000000}"
            cur.execute(
                "INSERT INTO employees (emp_code, user_id, name, designation, branch_id) VALUES (%s, %s, %s, 'Trainer', %s)",
                (ecode, new_uid, payload.name.strip(), branch_id),
            )
        elif role in ("Company", "Industry / Company"):
            ccode = f"CMP-{int(time.time() * 1000) % 1000000}"
            cur.execute(
                "INSERT INTO companies (company_code, user_id, name, hr_email, hr_phone, status) VALUES (%s, %s, %s, %s, %s, 'Active')",
                (ccode, new_uid, payload.name.strip(), email, payload.phone.strip()),
            )

    ctx = load_user_context(int(new_uid))
    token = create_access_token({"id": new_uid, "email": email, "role": role})
    return {"ok": True, "token": token, "user": ctx}


@router.get("/auth/me")
def me(user: dict = Depends(get_current_user)):
    return {"ok": True, "user": user}


@router.post("/2fa/send-email-otp")
def send_email_otp(payload: EmailOtpSendPayload):
    email = payload.email.strip().lower()
    code = f"{secrets.randbelow(1_000_000):06d}"
    expires_minutes = 10
    _OTP_STORE[email] = {
        "code": code,
        "expires_at": time.time() + (expires_minutes * 60),
        "attempts": 0,
    }

    recipient_name = (
        payload.name.strip()
        if getattr(payload, "name", None) and payload.name.strip()
        else "User"
    )
    result = send_otp_email(
        recipient_email=email,
        otp_code=code,
        recipient_name=recipient_name,
        expires_minutes=expires_minutes,
    )
    if not result.get("ok"):
        _OTP_STORE.pop(email, None)
        raise HTTPException(
            status_code=502,
            detail=f"Failed to send OTP email: {result.get('errorMessage', 'Resend error')}",
        )
    return {"ok": True, "message": f"OTP sent to {email}"}


@router.post("/2fa/verify-email-otp")
def verify_email_otp(payload: EmailOtpVerifyPayload):
    email = payload.email.strip().lower()
    code = payload.code.strip()
    record = _OTP_STORE.get(email)
    if not record:
        raise HTTPException(status_code=400, detail="No active OTP found. Click Resend OTP.")
    if time.time() > record["expires_at"]:
        _OTP_STORE.pop(email, None)
        raise HTTPException(status_code=400, detail="OTP expired. Please request a new code.")

    record["attempts"] += 1
    if record["attempts"] > 5:
        _OTP_STORE.pop(email, None)
        raise HTTPException(status_code=429, detail="Too many invalid attempts.")

    if not hmac.compare_digest(record["code"], code):
        raise HTTPException(status_code=400, detail="Incorrect Email OTP code.")

    _OTP_STORE.pop(email, None)
    return {"ok": True}