# import base64
# import json
# import random
# import re
# import time
# import urllib.parse
# import httpx
# from backend.config import settings


# def normalize_phone_e164(phone: str) -> str:
#     cleaned = re.sub(r"[\s\-()]", "", str(phone or ""))
#     if not cleaned:
#         return ""
#     if cleaned.startswith("+"):
#         return cleaned
#     if re.fullmatch(r"\d{10}", cleaned):
#         return f"+91{cleaned}"
#     if re.fullmatch(r"\d{11,15}", cleaned):
#         return f"+{cleaned}"
#     return cleaned


# def build_whatsapp_message(trigger_type: str, student_name: str, amount: float, due_date: str) -> str:
#     amt_str = f"₹{amount:,.2f}"
#     if trigger_type == "ON_DUE":
#         return (
#             f"Hello {student_name}, your fee installment of {amt_str} is due TODAY ({due_date}). "
#             "Please complete the payment today to avoid any late fee. - Streamline Tech Academy"
#         )
#     if trigger_type == "AFTER_DUE":
#         return (
#             f"Hello {student_name}, your fee installment of {amt_str} due on {due_date} is overdue. "
#             "Kindly clear the balance at the earliest or reply for support. - Streamline Tech Academy"
#         )
#     return (
#         f"Hello {student_name}, gentle reminder that your fee installment of {amt_str} is due in 3 days on {due_date}. "
#         "Please plan your payment on time. - Streamline Tech Academy"
#     )


# def _extract_variables(message_content: str) -> dict:
#     text = re.sub(r"\s+", " ", str(message_content or "")).strip()
#     m_name = re.match(r"^Hello\s+([^,]+),", text, flags=re.IGNORECASE)
#     student_name = m_name.group(1).strip() if m_name else "Student"
#     m_amt = re.search(r"(?:₹|INR\s*)[\d,]+(?:\.\d{2})?", text, flags=re.IGNORECASE)
#     amount = m_amt.group(0).strip() if m_amt else "Pending Fee"
#     m_date = re.search(r"\b(\d{4}-\d{2}-\d{2}|\d{2}-\d{2}-\d{4})\b", text)
#     due_date = m_date.group(1) if m_date else "Upcoming Due Date"
#     return {
#         "1": f"{due_date} (Fee Reminder: {student_name})",
#         "2": f"{amount} - Streamline Tech Academy",
#     }


# def is_whatsapp_configured() -> bool:
#     has_callmebot = bool(settings.CALLMEBOT_API_KEY)
#     has_meta = bool(settings.WHATSAPP_API_KEY and settings.WHATSAPP_PHONE_NUMBER_ID)
#     has_twilio = bool(settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN)
#     return has_callmebot or has_meta or has_twilio


# def get_whatsapp_provider_status() -> dict:
#     has_callmebot = bool(settings.CALLMEBOT_API_KEY)
#     has_meta = bool(settings.WHATSAPP_API_KEY and settings.WHATSAPP_PHONE_NUMBER_ID)
#     has_twilio = bool(settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN)
#     preferred = settings.WHATSAPP_PROVIDER or "auto"
#     active = "whatsapp_sandbox"
#     if preferred == "callmebot" and has_callmebot:
#         active = "callmebot_whatsapp"
#     elif preferred == "meta" and has_meta:
#         active = "meta_whatsapp_cloud"
#     elif preferred == "twilio" and has_twilio:
#         active = "twilio_whatsapp"
#     elif preferred == "auto":
#         if has_callmebot:
#             active = "callmebot_whatsapp"
#         elif has_meta:
#             active = "meta_whatsapp_cloud"
#         elif has_twilio:
#             active = "twilio_whatsapp"
#     return {
#         "preferredProvider": preferred,
#         "activeProvider": active,
#         "callmebotConfigured": has_callmebot,
#         "callmebotPhone": settings.CALLMEBOT_PHONE,
#         "metaConfigured": has_meta,
#         "twilioConfigured": has_twilio,
#         "dryRun": settings.REMINDER_DRY_RUN,
#         "autoSchedulerEnabled": settings.REMINDER_AUTO_ENABLED,
#         "autoIntervalMinutes": settings.REMINDER_AUTO_INTERVAL_MINUTES,
#         "targetOverride": settings.WHATSAPP_TARGET_OVERRIDE,
#     }


# def _send_via_callmebot(e164: str, message_content: str) -> dict:
#     phone_digits = re.sub(r"\D", "", e164)
#     try:
#         with httpx.Client(timeout=20) as client:
#             resp = client.get(
#                 "https://api.callmebot.com/whatsapp.php",
#                 params={
#                     "phone": phone_digits,
#                     "text": message_content,
#                     "apikey": settings.CALLMEBOT_API_KEY,
#                 },
#             )
#         body = (resp.text or "").strip()
#         lower = body.lower()
#         if resp.status_code >= 400 or "error" in lower or "invalid" in lower or "not allowed" in lower:
#             return {
#                 "ok": False,
#                 "status": "Failed",
#                 "providerName": "callmebot_whatsapp",
#                 "providerRef": None,
#                 "errorMessage": body[:240] or f"CallMeBot HTTP {resp.status_code}",
#             }
#         return {
#             "ok": True,
#             "status": "Delivered",
#             "providerName": "callmebot_whatsapp",
#             "providerRef": f"CMB-{int(time.time())}-{random.randint(100, 999)}",
#             "errorMessage": None,
#         }
#     except Exception as exc:
#         return {
#             "ok": False,
#             "status": "Failed",
#             "providerName": "callmebot_whatsapp",
#             "providerRef": None,
#             "errorMessage": str(exc),
#         }


# def _send_via_meta_cloud(e164: str, message_content: str) -> dict:
#     to_digits = re.sub(r"\D", "", e164)
#     url = f"https://graph.facebook.com/v21.0/{urllib.parse.quote(settings.WHATSAPP_PHONE_NUMBER_ID)}/messages"
#     if settings.WHATSAPP_TEMPLATE_NAME:
#         payload = {
#             "messaging_product": "whatsapp",
#             "to": to_digits,
#             "type": "template",
#             "template": {
#                 "name": settings.WHATSAPP_TEMPLATE_NAME,
#                 "language": {"code": settings.WHATSAPP_LANGUAGE_CODE or "en_US"},
#             },
#         }
#     else:
#         payload = {
#             "messaging_product": "whatsapp",
#             "recipient_type": "individual",
#             "to": to_digits,
#             "type": "text",
#             "text": {"preview_url": False, "body": message_content},
#         }
#     try:
#         with httpx.Client(timeout=15) as client:
#             resp = client.post(
#                 url,
#                 headers={
#                     "Authorization": f"Bearer {settings.WHATSAPP_API_KEY}",
#                     "Content-Type": "application/json",
#                 },
#                 json=payload,
#             )
#             data = resp.json()
#         if resp.status_code >= 400 or data.get("error"):
#             err = data.get("error") or {}
#             return {
#                 "ok": False,
#                 "status": "Failed",
#                 "providerName": "meta_whatsapp_cloud",
#                 "providerRef": None,
#                 "errorMessage": err.get("message") or f"Meta WhatsApp HTTP {resp.status_code}",
#             }
#         msg_id = ((data.get("messages") or [{}])[0]).get("id") or f"META-WA-{int(time.time())}"
#         return {
#             "ok": True,
#             "status": "Delivered",
#             "providerName": "meta_whatsapp_cloud",
#             "providerRef": msg_id,
#             "errorMessage": None,
#         }
#     except Exception as exc:
#         return {
#             "ok": False,
#             "status": "Failed",
#             "providerName": "meta_whatsapp_cloud",
#             "providerRef": None,
#             "errorMessage": str(exc),
#         }


# def _send_via_twilio(e164: str, message_content: str) -> dict:
#     from_num = settings.TWILIO_WHATSAPP_FROM
#     from_wa = from_num if from_num.startswith("whatsapp:") else f"whatsapp:{from_num}"
#     to_wa = f"whatsapp:{e164}"
#     auth_b64 = base64.b64encode(f"{settings.TWILIO_ACCOUNT_SID}:{settings.TWILIO_AUTH_TOKEN}".encode()).decode()

#     payload = {"From": from_wa, "To": to_wa}
#     if settings.TWILIO_CONTENT_SID and not settings.TWILIO_USE_FREEFORM_BODY:
#         payload["ContentSid"] = settings.TWILIO_CONTENT_SID
#         payload["ContentVariables"] = json.dumps(_extract_variables(message_content))
#     else:
#         payload["Body"] = message_content

#     url = f"https://api.twilio.com/2010-04-01/Accounts/{urllib.parse.quote(settings.TWILIO_ACCOUNT_SID)}/Messages.json"
#     try:
#         with httpx.Client(timeout=15) as client:
#             resp = client.post(
#                 url,
#                 headers={"Authorization": f"Basic {auth_b64}", "Content-Type": "application/x-www-form-urlencoded"},
#                 data=payload,
#             )
#             data = resp.json()
#             if resp.status_code >= 400 or data.get("error_code"):
#                 return {
#                     "ok": False,
#                     "status": "Failed",
#                     "providerName": "twilio_whatsapp",
#                     "providerRef": None,
#                     "errorMessage": data.get("message") or f"Twilio HTTP {resp.status_code}",
#                 }
#             return {
#                 "ok": True,
#                 "status": "Delivered",
#                 "twilioStatus": data.get("status", "queued"),
#                 "providerName": "twilio_whatsapp",
#                 "providerRef": data.get("sid") or f"TW-WA-{int(time.time())}",
#                 "errorMessage": None,
#             }
#     except Exception as exc:
#         return {
#             "ok": False,
#             "status": "Failed",
#             "providerName": "twilio_whatsapp",
#             "providerRef": None,
#             "errorMessage": str(exc),
#         }


# def fetch_twilio_message_status(sid: str) -> dict:
#     if not (settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN):
#         return {"ok": False, "errorMessage": "Twilio credentials not configured."}
#     auth_b64 = base64.b64encode(f"{settings.TWILIO_ACCOUNT_SID}:{settings.TWILIO_AUTH_TOKEN}".encode()).decode()
#     url = f"https://api.twilio.com/2010-04-01/Accounts/{urllib.parse.quote(settings.TWILIO_ACCOUNT_SID)}/Messages/{urllib.parse.quote(sid)}.json"
#     try:
#         with httpx.Client(timeout=10) as client:
#             resp = client.get(url, headers={"Authorization": f"Basic {auth_b64}"})
#             data = resp.json()
#         return {
#             "ok": resp.status_code < 400,
#             "twilioStatus": data.get("status"),
#             "errorMessage": data.get("error_message") or data.get("message"),
#         }
#     except Exception as exc:
#         return {"ok": False, "errorMessage": str(exc)}


# def _pick_live_provider(e164: str, provider_override: str | None = None) -> str | None:
#     chosen = (provider_override or settings.WHATSAPP_PROVIDER or "auto").strip().lower()
#     has_callmebot = bool(settings.CALLMEBOT_API_KEY)
#     has_meta = bool(settings.WHATSAPP_API_KEY and settings.WHATSAPP_PHONE_NUMBER_ID)
#     has_twilio = bool(settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN)

#     if chosen == "callmebot":
#         return "callmebot" if has_callmebot else None
#     if chosen == "meta":
#         return "meta" if has_meta else None
#     if chosen == "twilio":
#         return "twilio" if has_twilio else None
#     if chosen == "sandbox":
#         return None

#     # Auto selection: prefer CallMeBot if target matches activated CallMeBot phone (or no Meta/Twilio is set)
#     callmebot_norm = normalize_phone_e164(settings.CALLMEBOT_PHONE) if settings.CALLMEBOT_PHONE else ""
#     if has_callmebot and ((callmebot_norm and e164 == callmebot_norm) or (not has_meta and not has_twilio)):
#         return "callmebot"
#     if has_meta:
#         return "meta"
#     if has_twilio:
#         return "twilio"
#     return None


# def send_whatsapp_message(
#     recipient: str,
#     message_content: str,
#     force_live: bool = False,
#     provider_override: str | None = None,
# ) -> dict:
#     e164 = normalize_phone_e164(recipient)
#     if not re.fullmatch(r"\+\d{10,15}", e164):
#         return {
#             "ok": False,
#             "status": "Failed",
#             "providerName": "whatsapp",
#             "providerRef": None,
#             "errorMessage": f'Invalid phone number "{recipient}". Use E.164 format e.g. +9198XXXXXXXX.',
#         }

#     allow_live = force_live or not settings.REMINDER_DRY_RUN
#     provider = _pick_live_provider(e164, provider_override) if allow_live else None

#     if provider == "callmebot":
#         return _send_via_callmebot(e164, message_content)
#     if provider == "meta":
#         return _send_via_meta_cloud(e164, message_content)
#     if provider == "twilio":
#         return _send_via_twilio(e164, message_content)

#     return {
#         "ok": True,
#         "status": "Delivered",
#         "sandbox": True,
#         "providerName": "whatsapp_sandbox",
#         "providerRef": f"WA-SANDBOX-{random.randint(100000, 999999)}",
#         "errorMessage": None,
#     }









import base64
import json
import os
import random
import re
import time
import urllib.parse
import httpx
from backend.config import settings


def _env_or_setting(*names: str, default: str = "") -> str:
    for name in names:
        val = str(os.getenv(name) or "").strip()
        if val:
            return val
    for name in names:
        val = str(getattr(settings, name, "") or "").strip()
        if val:
            return val
    return default


def _get_meta_config() -> dict:
    return {
        "api_key": _env_or_setting("WHATSAPP_ACCESS_TOKEN", "WHATSAPP_API_KEY"),
        "phone_number_id": _env_or_setting("WHATSAPP_PHONE_NUMBER_ID"),
        "graph_version": _env_or_setting("WHATSAPP_GRAPH_VERSION", default="v27.0"),
        "template_name": _env_or_setting("WHATSAPP_TEMPLATE_NAME"),
        "language_code": _env_or_setting(
            "WHATSAPP_TEMPLATE_LANG",
            "WHATSAPP_LANGUAGE_CODE",
            default="en_US",
        ),
    }


def _clean_param(value: str, fallback: str = "-") -> str:
    cleaned = re.sub(r"\s+", " ", str(value or "")).strip()
    return cleaned[:120] if cleaned else fallback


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
    amt_str = f"\u20b9{amount:,.2f}"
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


def _extract_template_fields(message_content: str) -> tuple[str, str, str]:
    text = re.sub(r"\s+", " ", str(message_content or "")).strip()
    m_name = re.match(r"^Hello\s+([^,]+),", text, flags=re.IGNORECASE)
    student_name = _clean_param(m_name.group(1), "Student") if m_name else "Student"
    m_amt = re.search(
        r"(?:\u20b9|\u00e2\u201a\u00b9|Rs\.?\s*|INR\s*)[\d,]+(?:\.\d{2})?",
        text,
        flags=re.IGNORECASE,
    )
    amount = _clean_param(m_amt.group(0), "Pending Fee") if m_amt else "Pending Fee"
    m_date = re.search(
        r"\b(\d{4}-\d{2}-\d{2}|\d{2}-\d{2}-\d{4}|[A-Z][a-z]{2}\s+\d{1,2},\s+\d{4})\b",
        text,
    )
    due_date = _clean_param(m_date.group(1), "Upcoming Due Date") if m_date else "Upcoming Due Date"
    return student_name, amount, due_date


def _extract_variables(message_content: str) -> dict:
    student_name, amount, due_date = _extract_template_fields(message_content)
    return {
        "1": f"{due_date} (Fee Reminder: {student_name})",
        "2": f"{amount} - Streamline Tech Academy",
    }


def is_whatsapp_configured() -> bool:
    meta = _get_meta_config()
    has_callmebot = bool(settings.CALLMEBOT_API_KEY)
    has_meta = bool(meta["api_key"] and meta["phone_number_id"])
    has_twilio = bool(settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN)
    return has_callmebot or has_meta or has_twilio


def get_whatsapp_provider_status() -> dict:
    meta = _get_meta_config()
    has_callmebot = bool(settings.CALLMEBOT_API_KEY)
    has_meta = bool(meta["api_key"] and meta["phone_number_id"])
    has_twilio = bool(settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN)
    preferred = settings.WHATSAPP_PROVIDER or "auto"
    active = "whatsapp_sandbox"
    if preferred == "callmebot" and has_callmebot:
        active = "callmebot_whatsapp"
    elif preferred == "meta" and has_meta:
        active = "meta_whatsapp_cloud"
    elif preferred == "twilio" and has_twilio:
        active = "twilio_whatsapp"
    elif preferred == "auto":
        if has_meta:
            active = "meta_whatsapp_cloud"
        elif has_callmebot:
            active = "callmebot_whatsapp"
        elif has_twilio:
            active = "twilio_whatsapp"
    return {
        "preferredProvider": preferred,
        "activeProvider": active,
        "callmebotConfigured": has_callmebot,
        "callmebotPhone": settings.CALLMEBOT_PHONE,
        "metaConfigured": has_meta,
        "metaGraphVersion": meta["graph_version"],
        "metaTemplateName": meta["template_name"],
        "twilioConfigured": has_twilio,
        "dryRun": settings.REMINDER_DRY_RUN,
        "autoSchedulerEnabled": settings.REMINDER_AUTO_ENABLED,
        "autoIntervalMinutes": settings.REMINDER_AUTO_INTERVAL_MINUTES,
        "targetOverride": settings.WHATSAPP_TARGET_OVERRIDE,
    }


def _send_via_callmebot(e164: str, message_content: str) -> dict:
    phone_digits = re.sub(r"\D", "", e164)
    try:
        with httpx.Client(timeout=20) as client:
            resp = client.get(
                "https://api.callmebot.com/whatsapp.php",
                params={
                    "phone": phone_digits,
                    "text": message_content,
                    "apikey": settings.CALLMEBOT_API_KEY,
                },
            )
        body = (resp.text or "").strip()
        lower = body.lower()
        if resp.status_code >= 400 or "error" in lower or "invalid" in lower or "not allowed" in lower:
            return {
                "ok": False,
                "status": "Failed",
                "providerName": "callmebot_whatsapp",
                "providerRef": None,
                "errorMessage": body[:240] or f"CallMeBot HTTP {resp.status_code}",
            }
        return {
            "ok": True,
            "status": "Delivered",
            "providerName": "callmebot_whatsapp",
            "providerRef": f"CMB-{int(time.time())}-{random.randint(100, 999)}",
            "errorMessage": None,
        }
    except Exception as exc:
        return {
            "ok": False,
            "status": "Failed",
            "providerName": "callmebot_whatsapp",
            "providerRef": None,
            "errorMessage": str(exc),
        }


def _send_via_meta_cloud(
    e164: str,
    message_content: str,
    body_params: list[str] | None = None,
) -> dict:
    meta = _get_meta_config()
    to_digits = re.sub(r"\D", "", e164)
    url = (
        f"https://graph.facebook.com/"
        f"{urllib.parse.quote(meta['graph_version'])}/"
        f"{urllib.parse.quote(meta['phone_number_id'])}/messages"
    )

    if meta["template_name"]:
        template_obj: dict = {
            "name": meta["template_name"],
            "language": {"code": meta["language_code"]},
        }
        params = body_params
        if params is None and meta["template_name"] != "hello_world":
            params = list(_extract_template_fields(message_content))
        if params:
            template_obj["components"] = [
                {
                    "type": "body",
                    "parameters": [
                        {"type": "text", "text": _clean_param(v, "-")}
                        for v in params
                    ],
                }
            ]
        payload = {
            "messaging_product": "whatsapp",
            "to": to_digits,
            "type": "template",
            "template": template_obj,
        }
    else:
        payload = {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": to_digits,
            "type": "text",
            "text": {"preview_url": False, "body": message_content},
        }

    try:
        with httpx.Client(timeout=15) as client:
            resp = client.post(
                url,
                headers={
                    "Authorization": f"Bearer {meta['api_key']}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
        try:
            data = resp.json()
        except ValueError:
            data = {}

        if resp.status_code >= 400 or data.get("error"):
            err = data.get("error") or {}
            return {
                "ok": False,
                "status": "Failed",
                "errorCode": err.get("code"),
                "providerName": "meta_whatsapp_cloud",
                "providerRef": None,
                "errorMessage": err.get("message") or f"Meta WhatsApp HTTP {resp.status_code}",
            }

        msg = (data.get("messages") or [{}])[0]
        msg_id = msg.get("id") or f"META-WA-{int(time.time())}"
        meta_status = msg.get("message_status") or "accepted"
        if meta_status not in {"accepted", "held_for_quality_assessment", "sent", "delivered"}:
            return {
                "ok": False,
                "status": "Failed",
                "metaStatus": meta_status,
                "providerName": "meta_whatsapp_cloud",
                "providerRef": msg_id,
                "errorMessage": f"Unexpected Meta message_status: {meta_status}",
            }

        return {
            "ok": True,
            "status": "Delivered",  # matches existing Twilio/CallMeBot contract; inspect metaStatus for queue state
            "metaStatus": meta_status,
            "providerName": "meta_whatsapp_cloud",
            "providerRef": msg_id,
            "errorMessage": None,
        }
    except Exception as exc:
        return {
            "ok": False,
            "status": "Failed",
            "providerName": "meta_whatsapp_cloud",
            "providerRef": None,
            "errorMessage": str(exc),
        }


def _send_via_twilio(e164: str, message_content: str) -> dict:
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


def fetch_twilio_message_status(sid: str) -> dict:
    if not (settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN):
        return {"ok": False, "errorMessage": "Twilio credentials not configured."}
    auth_b64 = base64.b64encode(f"{settings.TWILIO_ACCOUNT_SID}:{settings.TWILIO_AUTH_TOKEN}".encode()).decode()
    url = f"https://api.twilio.com/2010-04-01/Accounts/{urllib.parse.quote(settings.TWILIO_ACCOUNT_SID)}/Messages/{urllib.parse.quote(sid)}.json"
    try:
        with httpx.Client(timeout=10) as client:
            resp = client.get(url, headers={"Authorization": f"Basic {auth_b64}"})
            data = resp.json()
        return {
            "ok": resp.status_code < 400,
            "twilioStatus": data.get("status"),
            "errorMessage": data.get("error_message") or data.get("message"),
        }
    except Exception as exc:
        return {"ok": False, "errorMessage": str(exc)}


def _pick_live_provider(e164: str, provider_override: str | None = None) -> str | None:
    chosen = (provider_override or settings.WHATSAPP_PROVIDER or "auto").strip().lower()
    meta = _get_meta_config()
    has_callmebot = bool(settings.CALLMEBOT_API_KEY)
    has_meta = bool(meta["api_key"] and meta["phone_number_id"])
    has_twilio = bool(settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN)

    if chosen == "callmebot":
        return "callmebot" if has_callmebot else None
    if chosen == "meta":
        return "meta" if has_meta else None
    if chosen == "twilio":
        return "twilio" if has_twilio else None
    if chosen == "sandbox":
        return None

    # Auto selection: prefer CallMeBot if target matches activated CallMeBot phone (or no Meta/Twilio is set)
    callmebot_norm = normalize_phone_e164(settings.CALLMEBOT_PHONE) if settings.CALLMEBOT_PHONE else ""
    if has_callmebot and ((callmebot_norm and e164 == callmebot_norm) or (not has_meta and not has_twilio)):
        return "callmebot"
    if has_meta:
        return "meta"
    if has_twilio:
        return "twilio"
    return None


def send_whatsapp_message(
    recipient: str,
    message_content: str,
    force_live: bool = False,
    provider_override: str | None = None,
    body_params: list[str] | None = None,
) -> dict:
    e164 = normalize_phone_e164(recipient)
    if not re.fullmatch(r"\+\d{10,15}", e164):
        return {
            "ok": False,
            "status": "Failed",
            "providerName": "whatsapp",
            "providerRef": None,
            "errorMessage": f'Invalid phone number "{recipient}". Use E.164 format e.g. +9198XXXXXXXX.',
        }

    allow_live = force_live or not settings.REMINDER_DRY_RUN
    provider = _pick_live_provider(e164, provider_override) if allow_live else None

    if provider == "callmebot":
        return _send_via_callmebot(e164, message_content)
    if provider == "meta":
        return _send_via_meta_cloud(e164, message_content, body_params=body_params)
    if provider == "twilio":
        return _send_via_twilio(e164, message_content)

    return {
        "ok": True,
        "status": "Delivered",
        "sandbox": True,
        "providerName": "whatsapp_sandbox",
        "providerRef": f"WA-SANDBOX-{random.randint(100000, 999999)}",
        "errorMessage": None,
    }