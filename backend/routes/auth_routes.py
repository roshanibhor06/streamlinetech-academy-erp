import random
import smtplib
import time
from email.message import EmailMessage
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from backend.auth import create_access_token, get_current_user, load_user_context, verify_password
from backend.config import settings
from backend.db import fetch_one
from backend.services.whatsapp_service import is_whatsapp_configured

router = APIRouter(prefix="/api", tags=["auth"])

# In-memory 6-digit Email OTP store: { email: { code, expires_at, attempts } }
_OTP_STORE: dict[str, dict] = {}


class LoginPayload(BaseModel):
    email: EmailStr
    password: str


class EmailOtpSendPayload(BaseModel):
    email: EmailStr
    name: str = "User"


class EmailOtpVerifyPayload(BaseModel):
    email: EmailStr
    code: str


@router.get("/health")
def health():
    return {
        "ok": True,
        "backend": "python-fastapi",
        "emailConfigured": bool(settings.SMTP_USER and settings.SMTP_PASS),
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


@router.get("/auth/me")
def me(user: dict = Depends(get_current_user)):
    return {"ok": True, "user": user}


@router.post("/2fa/send-email-otp")
def send_email_otp(payload: EmailOtpSendPayload):
    email = payload.email.strip().lower()
    if not settings.SMTP_USER or not settings.SMTP_PASS:
        raise HTTPException(
            status_code=503,
            detail="SMTP_USER and SMTP_PASS are not set in .env.",
        )

    code = str(random.randint(100000, 999999))
    _OTP_STORE[email] = {
        "code": code,
        "expires_at": time.time() + 300,
        "attempts": 0,
    }

    msg = EmailMessage()
    msg["Subject"] = f"{code} is your Streamline Tech Erp verification code"
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_USER}>"
    msg["To"] = email
    msg.set_content(
        f"Hello {payload.name},\n\nYour 6-digit verification code is: {code}\nThis code expires in 5 minutes."
    )

    try:
        host = settings.SMTP_HOST or "smtp.gmail.com"
        port = settings.SMTP_PORT or 587
        if port == 465:
            with smtplib.SMTP_SSL(host, port, timeout=15) as smtp:
                smtp.login(settings.SMTP_USER, settings.SMTP_PASS)
                smtp.send_message(msg)
        else:
            with smtplib.SMTP(host, port, timeout=15) as smtp:
                smtp.starttls()
                smtp.login(settings.SMTP_USER, settings.SMTP_PASS)
                smtp.send_message(msg)
        return {"ok": True, "message": f"OTP sent to {email}"}
    except Exception as exc:
        _OTP_STORE.pop(email, None)
        raise HTTPException(status_code=500, detail=f"Failed to send OTP email: {exc}")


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

    if record["code"] != code:
        raise HTTPException(status_code=400, detail="Incorrect Email OTP code.")

    _OTP_STORE.pop(email, None)
    return {"ok": True}
