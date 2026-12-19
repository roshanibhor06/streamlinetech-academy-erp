import base64
import json
import random
import re
import time
import urllib.parse
import httpx
from backend.config import settings


def normalize_phone_e164(phone: str) -> str:
    cleaned = re.sub(r"[\s\-()]", "", str(phone or ""))
    if not cleaned:
        return ""
    if cleaned.startswith("+"):
        return cleaned
    if re.fullmatch(r"\d{10}", cleaned):
        return f"+91{cleaned}"
    if re.fullmatch(r"\d{11,15}", cleaned):
        return f"+{cleaned}"
    return cleaned


def build_whatsapp_message(trigger_type: str, student_name: str, amount: float, due_date: str) -> str:
    amt_str = f"₹{amount:,.2f}"
    if trigger_type == "ON_DUE":
        return (
            f"Hello {student_name}, your fee installment of {amt_str} is due TODAY ({due_date}). "
            "Please complete the payment today to avoid any late fee. - Streamline Tech Academy"
        )
    if trigger_type == "AFTER_DUE":
        return (
            f"Hello {student_name}, your fee installment of {amt_str} due on {due_date} is overdue. "
            "Kindly clear the balance at the earliest or reply for support. - Streamline Tech Academy"
        )
    return (
        f"Hello {student_name}, gentle reminder that your fee installment of {amt_str} is due in 3 days on {due_date}. "
        "Please plan your payment on time. - Streamline Tech Academy"
    )


def _extract_variables(message_content: str) -> dict:
    text = re.sub(r"\s+", " ", str(message_content or "")).strip()
    m_name = re.match(r"^Hello\s+([^,]+),", text, flags=re.IGNORECASE)
    student_name = m_name.group(1).strip() if m_name else "Student"
    m_amt = re.search(r"(?:₹|INR\s*)[\d,]+(?:\.\d{2})?", text, flags=re.IGNORECASE)
    amount = m_amt.group(0).strip() if m_amt else "Pending Fee"
    m_date = re.search(r"\b(\d{4}-\d{2}-\d{2}|\d{2}-\d{2}-\d{4})\b", text)
    due_date = m_date.group(1) if m_date else "Upcoming Due Date"
    return {
        "1": f"{due_date} (Fee Reminder: {student_name})",
        "2": f"{amount} - Streamline Tech Academy",
    }


def is_whatsapp_configured() -> bool:
    has_twilio = bool(settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN)
    has_meta = bool(settings.WHATSAPP_API_KEY and settings.WHATSAPP_PHONE_NUMBER_ID)
    return has_twilio or has_meta


def send_whatsapp_message(recipient: str, message_content: str, force_live: bool = False) -> dict:
    e164 = normalize_phone_e164(recipient)
    if not re.fullmatch(r"\+\d{10,15}", e164):
        return {
            "ok": False,
            "status": "Failed",
            "providerName": "whatsapp",
            "providerRef": None,
            "errorMessage": f'Invalid phone number "{recipient}". Use E.164 format e.g. +9198XXXXXXXX.',
        }

    if settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN and (force_live or not settings.REMINDER_DRY_RUN):
        from_num = settings.TWILIO_WHATSAPP_FROM
        from_wa = from_num if from_num.startswith("whatsapp:") else f"whatsapp:{from_num}"
        to_wa = f"whatsapp:{e164}"
        auth_b64 = base64.b64encode(f"{settings.TWILIO_ACCOUNT_SID}:{settings.TWILIO_AUTH_TOKEN}".encode()).decode()

        payload = {"From": from_wa, "To": to_wa}
        if settings.TWILIO_CONTENT_SID and not settings.TWILIO_USE_FREEFORM_BODY:
            payload["ContentSid"] = settings.TWILIO_CONTENT_SID
            payload["ContentVariables"] = json.dumps(_extract_variables(message_content))
        else:
            payload["Body"] = message_content

        url = f"https://api.twilio.com/2010-04-01/Accounts/{urllib.parse.quote(settings.TWILIO_ACCOUNT_SID)}/Messages.json"
        try:
            with httpx.Client(timeout=15) as client:
                resp = client.post(
                    url,
                    headers={"Authorization": f"Basic {auth_b64}", "Content-Type": "application/x-www-form-urlencoded"},
                    data=payload,
                )
                data = resp.json()
                if resp.status_code >= 400 or data.get("error_code"):
                    return {
                        "ok": False,
                        "status": "Failed",
                        "providerName": "twilio_whatsapp",
                        "providerRef": None,
                        "errorMessage": data.get("message") or f"Twilio HTTP {resp.status_code}",
                    }
                return {
                    "ok": True,
                    "status": "Delivered",
                    "twilioStatus": data.get("status", "queued"),
                    "providerName": "twilio_whatsapp",
                    "providerRef": data.get("sid") or f"TW-WA-{int(time.time())}",
                    "errorMessage": None,
                }
        except Exception as exc:
            return {
                "ok": False,
                "status": "Failed",
                "providerName": "twilio_whatsapp",
                "providerRef": None,
                "errorMessage": str(exc),
            }

    return {
        "ok": True,
        "status": "Delivered",
        "sandbox": True,
        "providerName": "whatsapp_sandbox",
        "providerRef": f"WA-SANDBOX-{random.randint(100000, 999999)}",
        "errorMessage": None,
    }
