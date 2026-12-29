# from html import escape
# from backend.services.email_service import send_otp_email
# import os
# from pathlib import Path
# from typing import Optional
# import httpx
# from dotenv import dotenv_values
# from backend.config import settings

# _ENV_PATH = Path(__file__).resolve().parents[2] / ".env"


# def _cfg(name: str, default: str = "") -> str:
#     env_map = dotenv_values(_ENV_PATH) if _ENV_PATH.exists() else {}
#     if name in env_map and env_map[name] is not None:
#         return str(env_map[name]).strip()
#     val = os.getenv(name)
#     if val is not None:
#         return val.strip()
#     attr = getattr(settings, name, default)
#     return str(attr).strip() if attr is not None else default


# def send_ca_statement_email(
#     to_email: str,
#     ca_name: str,
#     period_label: str,
#     submission_code: str,
#     firm_name: str = "",
#     branch_name: str = "All Branches",
#     remarks: str = "",
#     submitted_by: str = "Accountant",
#     checklist_items: Optional[list[str]] = None,
# ) -> dict:
#     intended_recipient = (to_email or "").strip().lower()
#     override_email = _cfg("CA_EMAIL_TARGET_OVERRIDE").lower()
#     recipient = override_email or intended_recipient

#     if not recipient:
#         return {
#             "ok": False,
#             "providerName": "resend",
#             "providerRef": None,
#             "recipient": "",
#             "intendedRecipient": intended_recipient,
#             "errorMessage": "No CA recipient email configured.",
#         }

#     provider = _cfg("EMAIL_PROVIDER", "resend").lower()
#     if provider != "resend":
#         return {
#             "ok": False,
#             "providerName": provider or "none",
#             "providerRef": None,
#             "recipient": recipient,
#             "intendedRecipient": intended_recipient,
#             "errorMessage": f"Unsupported EMAIL_PROVIDER '{provider}'. Set EMAIL_PROVIDER=resend in .env.",
#         }

#     api_key = _cfg("RESEND_API_KEY")
#     from_email = _cfg("RESEND_FROM_EMAIL") or "Streamline Tech Academy <onboarding@resend.dev>"
#     if not api_key:
#         return {
#             "ok": False,
#             "providerName": "resend",
#             "providerRef": None,
#             "recipient": recipient,
#             "intendedRecipient": intended_recipient,
#             "errorMessage": "RESEND_API_KEY is missing in .env.",
#         }

#     subject = f"Monthly CA Statement Package - {period_label} ({submission_code})"

#     items = [str(item).strip() for item in (checklist_items or []) if str(item).strip()]
#     checklist_html = ""
#     checklist_text = ""
#     if items:
#         li_html = "".join(f"<li style='margin:4px 0;'>{escape(item)}</li>" for item in items)
#         checklist_html = (
#             "<h3 style='color:#142B4A;margin:18px 0 8px;'>Included Statements</h3>"
#             f"<ul style='margin:0;padding-left:20px;color:#334155;'>{li_html}</ul>"
#         )
#         checklist_text = "\nIncluded Statements:\n" + "\n".join(f"- {item}" for item in items) + "\n"

#     override_html = ""
#     override_text = ""
#     if override_email and intended_recipient and override_email != intended_recipient:
#         override_html = (
#             f"<p style='margin-top:16px;padding:10px 12px;background:#F3F6FB;border-left:3px solid #3478C8;"
#             f"font-size:12px;color:#475569;'>Demo Routing: Intended CA email on record is "
#             f"<strong>{escape(intended_recipient)}</strong>; routed to <strong>{escape(recipient)}</strong>.</p>"
#         )
#         override_text = (
#             f"\nDemo Routing: Intended CA email on record is {intended_recipient}; routed to {recipient}.\n"
#         )

#     remarks_html = (
#         f"<p style='margin:12px 0;color:#334155;'><strong>Remarks:</strong> {escape(remarks)}</p>"
#         if remarks
#         else ""
#     )
#     remarks_text = f"Remarks: {remarks}\n" if remarks else ""

#     html_body = f"""
#     <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
#       <div style="background:#142B4A;color:#ffffff;padding:18px 22px;">
#         <h2 style="margin:0;font-size:18px;">Streamline Tech Academy ERP</h2>
#         <p style="margin:4px 0 0;font-size:13px;color:#8EC5F5;">Monthly CA Statement Package</p>
#       </div>
#       <div style="padding:20px 22px;color:#1e293b;font-size:14px;line-height:1.5;">
#         <p style="margin-top:0;">Hello {escape(ca_name)}{f' ({escape(firm_name)})' if firm_name else ''},</p>
#         <p>Please find the monthly financial statement submission details for <strong>{escape(period_label)}</strong>.</p>
#         <table style="width:100%;border-collapse:collapse;background:#F3F6FB;border-radius:6px;margin:14px 0;">
#           <tr><td style="padding:8px 12px;font-weight:bold;color:#142B4A;width:40%;">Submission Ref</td><td style="padding:8px 12px;">{escape(submission_code)}</td></tr>
#           <tr><td style="padding:8px 12px;font-weight:bold;color:#142B4A;">Period</td><td style="padding:8px 12px;">{escape(period_label)}</td></tr>
#           <tr><td style="padding:8px 12px;font-weight:bold;color:#142B4A;">Branch Scope</td><td style="padding:8px 12px;">{escape(branch_name)}</td></tr>
#           <tr><td style="padding:8px 12px;font-weight:bold;color:#142B4A;">Submitted By</td><td style="padding:8px 12px;">{escape(submitted_by)}</td></tr>
#         </table>
#         {checklist_html}
#         {remarks_html}
#         {override_html}
#         <p style="margin-top:18px;font-size:12px;color:#64748b;">Sent automatically via Streamline Tech Academy ERP.</p>
#       </div>
#     </div>
#     """

#     text_body = (
#         f"Hello {ca_name}{f' ({firm_name})' if firm_name else ''},\n\n"
#         f"Monthly CA Statement Package for {period_label}\n"
#         f"Submission Ref: {submission_code}\n"
#         f"Branch Scope: {branch_name}\n"
#         f"Submitted By: {submitted_by}\n"
#         f"{checklist_text}"
#         f"{remarks_text}"
#         f"{override_text}\n"
#         "Sent via Streamline Tech Academy ERP."
#     )

#     try:
#         res = httpx.post(
#             "https://api.resend.com/emails",
#             headers={
#                 "Authorization": f"Bearer {api_key}",
#                 "Content-Type": "application/json",
#             },
#             json={
#                 "from": from_email,
#                 "to": [recipient],
#                 "subject": subject,
#                 "html": html_body,
#                 "text": text_body,
#             },
#             timeout=15.0,
#         )
#     except httpx.RequestError as exc:
#         return {
#             "ok": False,
#             "providerName": "resend",
#             "providerRef": None,
#             "recipient": recipient,
#             "intendedRecipient": intended_recipient,
#             "errorMessage": f"Resend request failed: {exc}",
#         }

#     if res.status_code in (200, 201):
#         data = res.json() if res.content else {}
#         return {
#             "ok": True,
#             "providerName": "resend",
#             "providerRef": data.get("id"),
#             "recipient": recipient,
#             "intendedRecipient": intended_recipient,
#             "errorMessage": None,
#         }

#     return {
#         "ok": False,
#         "providerName": "resend",
#         "providerRef": None,
#         "recipient": recipient,
#         "intendedRecipient": intended_recipient,
#         "errorMessage": f"Resend API error ({res.status_code}): {res.text}",
#     }


# def send_otp_email(
#     recipient_email: str,
#     otp_code: str,
#     recipient_name: Optional[str] = "User",
#     expires_minutes: int = 10,
# ) -> dict:
#     recipient = (recipient_email or "").strip()
#     if not recipient or "@" not in recipient:
#         return {
#             "ok": False,
#             "providerName": "resend",
#             "errorMessage": "A valid recipient email is required.",
#         }

#     provider = _cfg("EMAIL_PROVIDER", "resend").lower()
#     if provider != "resend":
#         return {
#             "ok": False,
#             "providerName": provider,
#             "errorMessage": f"Unsupported EMAIL_PROVIDER '{provider}'. Set EMAIL_PROVIDER=resend in .env.",
#         }

#     api_key = _cfg("RESEND_API_KEY")
#     from_email = _cfg("RESEND_FROM_EMAIL") or "Streamline Tech Academy <onboarding@resend.dev>"
#     if not api_key:
#         return {
#             "ok": False,
#             "providerName": "resend",
#             "errorMessage": "RESEND_API_KEY is missing in .env.",
#         }

#     safe_name = escape((recipient_name or "User").strip())
#     safe_code = escape(str(otp_code).strip())

#     html_body = f"""
#     <div style="font-family:Segoe UI,Arial,sans-serif;max-width:460px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
#       <h2 style="margin:0 0 8px;color:#0f172a;">Two-Factor Verification Code</h2>
#       <p style="color:#475569;margin:0 0 16px;">Hi {safe_name}, use this 6-digit code to finish signing in:</p>
#       <div style="font-size:32px;font-weight:700;letter-spacing:8px;text-align:center;padding:16px;background:#f8fafc;border-radius:8px;color:#0f172a;">
#         {safe_code}
#       </div>
#       <p style="color:#64748b;font-size:13px;margin:16px 0 0;">
#         This code expires in {expires_minutes} minutes. If you did not request it, you can ignore this email.
#       </p>
#     </div>
#     """
#     text_body = (
#         f"Your Streamline Tech Academy ERP verification code is {otp_code}. "
#         f"It expires in {expires_minutes} minutes."
#     )

#     try:
#         res = httpx.post(
#             "https://api.resend.com/emails",
#             headers={
#                 "Authorization": f"Bearer {api_key}",
#                 "Content-Type": "application/json",
#             },
#             json={
#                 "from": from_email,
#                 "to": [recipient],
#                 "subject": f"{otp_code} is your Streamline Tech ERP verification code",
#                 "html": html_body,
#                 "text": text_body,
#             },
#             timeout=15.0,
#         )
#     except httpx.RequestError as exc:
#         return {
#             "ok": False,
#             "providerName": "resend",
#             "errorMessage": f"Resend request failed: {exc}",
#         }

#     if 200 <= res.status_code < 300:
#         data = res.json() if res.content else {}
#         return {
#             "ok": True,
#             "providerName": "resend",
#             "messageId": data.get("id", ""),
#         }

#     return {
#         "ok": False,
#         "providerName": "resend",
#         "errorMessage": f"Resend API error ({res.status_code}): {res.text}",
#     }



from html import escape
import os
from pathlib import Path
from typing import Optional
import httpx
from dotenv import dotenv_values
from backend.config import settings

_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"


def _cfg(name: str, default: str = "") -> str:
    env_map = dotenv_values(_ENV_PATH) if _ENV_PATH.exists() else {}
    if name in env_map and env_map[name] is not None:
        return str(env_map[name]).strip()
    val = os.getenv(name)
    if val is not None:
        return val.strip()
    attr = getattr(settings, name, default)
    return str(attr).strip() if attr is not None else default


def send_ca_statement_email(
    to_email: str,
    ca_name: str,
    period_label: str,
    submission_code: str,
    firm_name: str = "",
    branch_name: str = "All Branches",
    remarks: str = "",
    submitted_by: str = "Accountant",
    checklist_items: Optional[list[str]] = None,
) -> dict:
    intended_recipient = (to_email or "").strip().lower()
    override_email = _cfg("CA_EMAIL_TARGET_OVERRIDE").lower()
    recipient = override_email or intended_recipient

    if not recipient:
        return {
            "ok": False,
            "providerName": "resend",
            "providerRef": None,
            "recipient": "",
            "intendedRecipient": intended_recipient,
            "errorMessage": "No CA recipient email configured.",
        }

    provider = _cfg("EMAIL_PROVIDER", "resend").lower()
    if provider != "resend":
        return {
            "ok": False,
            "providerName": provider or "none",
            "providerRef": None,
            "recipient": recipient,
            "intendedRecipient": intended_recipient,
            "errorMessage": f"Unsupported EMAIL_PROVIDER '{provider}'. Set EMAIL_PROVIDER=resend in .env.",
        }

    api_key = _cfg("RESEND_API_KEY")
    from_email = _cfg("RESEND_FROM_EMAIL") or "Streamline Tech Academy <onboarding@resend.dev>"
    if not api_key:
        return {
            "ok": False,
            "providerName": "resend",
            "providerRef": None,
            "recipient": recipient,
            "intendedRecipient": intended_recipient,
            "errorMessage": "RESEND_API_KEY is missing in .env.",
        }

    subject = f"Monthly CA Statement Package - {period_label} ({submission_code})"

    items = [str(item).strip() for item in (checklist_items or []) if str(item).strip()]
    checklist_html = ""
    checklist_text = ""
    if items:
        li_html = "".join(f"<li style='margin:4px 0;'>{escape(item)}</li>" for item in items)
        checklist_html = (
            "<h3 style='color:#142B4A;margin:18px 0 8px;'>Included Statements</h3>"
            f"<ul style='margin:0;padding-left:20px;color:#334155;'>{li_html}</ul>"
        )
        checklist_text = "\nIncluded Statements:\n" + "\n".join(f"- {item}" for item in items) + "\n"

    override_html = ""
    override_text = ""
    if override_email and intended_recipient and override_email != intended_recipient:
        override_html = (
            f"<p style='margin-top:16px;padding:10px 12px;background:#F3F6FB;border-left:3px solid #3478C8;"
            f"font-size:12px;color:#475569;'>Demo Routing: Intended CA email on record is "
            f"<strong>{escape(intended_recipient)}</strong>; routed to <strong>{escape(recipient)}</strong>.</p>"
        )
        override_text = (
            f"\nDemo Routing: Intended CA email on record is {intended_recipient}; routed to {recipient}.\n"
        )

    remarks_html = (
        f"<p style='margin:12px 0;color:#334155;'><strong>Remarks:</strong> {escape(remarks)}</p>"
        if remarks
        else ""
    )
    remarks_text = f"Remarks: {remarks}\n" if remarks else ""

    html_body = f"""
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
      <div style="background:#142B4A;color:#ffffff;padding:18px 22px;">
        <h2 style="margin:0;font-size:18px;">Streamline Tech Academy ERP</h2>
        <p style="margin:4px 0 0;font-size:13px;color:#8EC5F5;">Monthly CA Statement Package</p>
      </div>
      <div style="padding:20px 22px;color:#1e293b;font-size:14px;line-height:1.5;">
        <p style="margin-top:0;">Hello {escape(ca_name)}{f' ({escape(firm_name)})' if firm_name else ''},</p>
        <p>Please find the monthly financial statement submission details for <strong>{escape(period_label)}</strong>.</p>
        <table style="width:100%;border-collapse:collapse;background:#F3F6FB;border-radius:6px;margin:14px 0;">
          <tr><td style="padding:8px 12px;font-weight:bold;color:#142B4A;width:40%;">Submission Ref</td><td style="padding:8px 12px;">{escape(submission_code)}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:bold;color:#142B4A;">Period</td><td style="padding:8px 12px;">{escape(period_label)}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:bold;color:#142B4A;">Branch Scope</td><td style="padding:8px 12px;">{escape(branch_name)}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:bold;color:#142B4A;">Submitted By</td><td style="padding:8px 12px;">{escape(submitted_by)}</td></tr>
        </table>
        {checklist_html}
        {remarks_html}
        {override_html}
        <p style="margin-top:18px;font-size:12px;color:#64748b;">Sent automatically via Streamline Tech Academy ERP.</p>
      </div>
    </div>
    """

    text_body = (
        f"Hello {ca_name}{f' ({firm_name})' if firm_name else ''},\n\n"
        f"Monthly CA Statement Package for {period_label}\n"
        f"Submission Ref: {submission_code}\n"
        f"Branch Scope: {branch_name}\n"
        f"Submitted By: {submitted_by}\n"
        f"{checklist_text}"
        f"{remarks_text}"
        f"{override_text}\n"
        "Sent via Streamline Tech Academy ERP."
    )

    try:
        res = httpx.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": from_email,
                "to": [recipient],
                "subject": subject,
                "html": html_body,
                "text": text_body,
            },
            timeout=15.0,
        )
    except httpx.RequestError as exc:
        return {
            "ok": False,
            "providerName": "resend",
            "providerRef": None,
            "recipient": recipient,
            "intendedRecipient": intended_recipient,
            "errorMessage": f"Resend request failed: {exc}",
        }

    if res.status_code in (200, 201):
        try:
            data = res.json() if res.content else {}
        except ValueError:
            data = {}
        return {
            "ok": True,
            "providerName": "resend",
            "providerRef": data.get("id"),
            "recipient": recipient,
            "intendedRecipient": intended_recipient,
            "errorMessage": None,
        }

    return {
        "ok": False,
        "providerName": "resend",
        "providerRef": None,
        "recipient": recipient,
        "intendedRecipient": intended_recipient,
        "errorMessage": f"Resend API error ({res.status_code}): {res.text}",
    }


def send_otp_email(
    recipient_email: str,
    otp_code: str,
    recipient_name: Optional[str] = "User",
    expires_minutes: int = 10,
) -> dict:
    recipient = (recipient_email or "").strip().lower()
    if not recipient or "@" not in recipient:
        return {
            "ok": False,
            "providerName": "resend",
            "providerRef": None,
            "recipient": recipient,
            "errorMessage": "A valid recipient email is required.",
        }

    provider = _cfg("EMAIL_PROVIDER", "resend").lower()
    if provider != "resend":
        return {
            "ok": False,
            "providerName": provider or "none",
            "providerRef": None,
            "recipient": recipient,
            "errorMessage": f"Unsupported EMAIL_PROVIDER '{provider}'. Set EMAIL_PROVIDER=resend in .env.",
        }

    api_key = _cfg("RESEND_API_KEY")
    from_email = _cfg("RESEND_FROM_EMAIL") or "Streamline Tech Academy <onboarding@resend.dev>"
    if not api_key:
        return {
            "ok": False,
            "providerName": "resend",
            "providerRef": None,
            "recipient": recipient,
            "errorMessage": "RESEND_API_KEY is missing in .env.",
        }

    clean_code = str(otp_code).strip().replace("\r", "").replace("\n", "")
    safe_name = escape((recipient_name or "User").strip())
    safe_code = escape(clean_code)

    html_body = f"""
    <div style="font-family:Segoe UI,Arial,sans-serif;max-width:460px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="margin:0 0 8px;color:#0f172a;">Two-Factor Verification Code</h2>
      <p style="color:#475569;margin:0 0 16px;">Hi {safe_name}, use this 6-digit code to finish signing in:</p>
      <div style="font-size:32px;font-weight:700;letter-spacing:8px;text-align:center;padding:16px;background:#f8fafc;border-radius:8px;color:#0f172a;">
        {safe_code}
      </div>
      <p style="color:#64748b;font-size:13px;margin:16px 0 0;">
        This code expires in {expires_minutes} minutes. If you did not request it, you can ignore this email.
      </p>
    </div>
    """
    text_body = (
        f"Your Streamline Tech Academy ERP verification code is {clean_code}. "
        f"It expires in {expires_minutes} minutes."
    )

    try:
        res = httpx.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": from_email,
                "to": [recipient],
                "subject": f"{clean_code} is your Streamline Tech ERP verification code",
                "html": html_body,
                "text": text_body,
            },
            timeout=15.0,
        )
    except httpx.RequestError as exc:
        return {
            "ok": False,
            "providerName": "resend",
            "providerRef": None,
            "recipient": recipient,
            "errorMessage": f"Resend request failed: {exc}",
        }

    if 200 <= res.status_code < 300:
        try:
            data = res.json() if res.content else {}
        except ValueError:
            data = {}
        return {
            "ok": True,
            "providerName": "resend",
            "providerRef": data.get("id"),
            "recipient": recipient,
            "errorMessage": None,
        }

    return {
        "ok": False,
        "providerName": "resend",
        "providerRef": None,
        "recipient": recipient,
        "errorMessage": f"Resend API error ({res.status_code}): {res.text}",
    }