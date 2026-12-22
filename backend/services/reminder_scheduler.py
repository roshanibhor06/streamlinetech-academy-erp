import asyncio
import datetime
import random
import time
from typing import Optional
from backend.config import settings
from backend.db import db_transaction, fetch_all
from backend.services.whatsapp_service import (
    build_whatsapp_message,
    normalize_phone_e164,
    send_whatsapp_message,
)


def _parse_date(val) -> Optional[datetime.date]:
    if isinstance(val, datetime.datetime):
        return val.date()
    if isinstance(val, datetime.date):
        return val
    if not val:
        return None
    text = str(val).strip()[:10]
    try:
        return datetime.date.fromisoformat(text)
    except ValueError:
        return None


def _classify_installment(diff_days: int) -> tuple[str, str, str]:
    if diff_days == 3:
        return (
            "BEFORE_DUE",
            "3 Days Left",
            "3 days before due date -> WhatsApp Message Reminder",
        )
    if diff_days == 0:
        return (
            "ON_DUE",
            "Due Today",
            "On due date -> WhatsApp Due-Day Reminder",
        )
    if diff_days < 0:
        return (
            "AFTER_DUE",
            f"Overdue ({abs(diff_days)}d)",
            "After due date -> Overdue Alert",
        )
    return (
        "UPCOMING_DUE",
        f"Due in {diff_days}d",
        "Upcoming due date -> WhatsApp Fee Reminder",
    )


def get_due_installments(
    branch_ids: Optional[list[int]] = None,
    scope: str = "all_due",
    reference_date: Optional[datetime.date] = None,
) -> list[dict]:
    today = reference_date or datetime.date.today()

    where_parts = ["si.status != 'Paid'", "(si.amount - si.paid_amount) > 0"]
    params: list = []
    if branch_ids is not None:
        if not branch_ids:
            return []
        ph = ",".join(["%s"] * len(branch_ids))
        where_parts.append(f"s.branch_id IN ({ph})")
        params.extend(branch_ids)

    rows = fetch_all(
        f"""
        SELECT si.id AS installment_id, si.installment_no, si.label AS installment_label,
               si.amount, si.paid_amount, si.due_date, si.status AS installment_status,
               s.id AS student_id, s.student_code, s.name AS student_name, s.phone, s.email,
               s.branch_id, b.name AS branch_name
        FROM student_installments si
        JOIN students s ON s.id = si.student_id
        JOIN branches b ON b.id = s.branch_id
        WHERE {' AND '.join(where_parts)}
        ORDER BY si.due_date ASC, si.id ASC
        """,
        tuple(params),
    )

    rules = fetch_all("SELECT id, trigger_type, enabled FROM reminder_rules")
    enabled_triggers = {r["trigger_type"]: bool(r["enabled"]) for r in rules}
    rule_id_map = {r["trigger_type"]: r["id"] for r in rules}

    candidates: list[dict] = []
    for row in rows:
        due_dt = _parse_date(row.get("due_date"))
        if not due_dt:
            continue
        diff_days = (due_dt - today).days
        pending_amt = max(0.0, float(row.get("amount") or 0) - float(row.get("paid_amount") or 0))
        if pending_amt <= 0:
            continue

        trigger_type, due_badge, rule_label = _classify_installment(diff_days)

        if scope == "due_rules":
            if trigger_type not in ("BEFORE_DUE", "ON_DUE", "AFTER_DUE"):
                continue
            if not enabled_triggers.get(trigger_type, True):
                continue
        elif scope == "upcoming_3_and_today":
            if trigger_type not in ("BEFORE_DUE", "ON_DUE"):
                continue
        elif scope == "overdue":
            if trigger_type != "AFTER_DUE":
                continue

        rule_lookup_type = "BEFORE_DUE" if trigger_type == "UPCOMING_DUE" else trigger_type
        candidates.append(
            {
                "installment_id": row["installment_id"],
                "installment_no": row["installment_no"],
                "installment_label": row["installment_label"],
                "student_id": row["student_id"],
                "student_code": row["student_code"],
                "student_name": row["student_name"],
                "phone": row["phone"],
                "email": row["email"],
                "branch_id": row["branch_id"],
                "branch_name": row["branch_name"],
                "pending_amount": round(pending_amt, 2),
                "due_date": due_dt.isoformat(),
                "diff_days": diff_days,
                "trigger_type": trigger_type,
                "due_badge": due_badge,
                "rule_label": rule_label,
                "rule_id": rule_id_map.get(rule_lookup_type),
                "installment_status": row["installment_status"],
            }
        )
    return candidates


def _already_sent_today(student_id: int, rule_label: str, recipient: str, today_iso: str) -> bool:
    rows = fetch_all(
        """
        SELECT id, dispatched_at FROM reminder_dispatch_logs
        WHERE student_id = %s AND rule_label = %s AND recipient = %s AND status = 'Delivered'
        ORDER BY id DESC LIMIT 10
        """,
        (student_id, rule_label, recipient),
    )
    for row in rows:
        disp = str(row.get("dispatched_at") or "")
        if disp[:10] == today_iso:
            return True
    return False


def run_bulk_due_date_dispatch(
    branch_ids: Optional[list[int]] = None,
    scope: str = "all_due",
    installment_ids: Optional[list[int]] = None,
    override_phone: Optional[str] = None,
    force_live: bool = True,
    provider_override: Optional[str] = None,
    skip_duplicate_today: bool = False,
    reference_date: Optional[datetime.date] = None,
) -> dict:
    today = reference_date or datetime.date.today()
    today_iso = today.isoformat()
    candidates = get_due_installments(branch_ids=branch_ids, scope=scope, reference_date=today)

    if installment_ids is not None:
        selected = set(installment_ids)
        candidates = [c for c in candidates if c["installment_id"] in selected]

    effective_override = (override_phone or settings.WHATSAPP_TARGET_OVERRIDE or "").strip()

    sent_count = 0
    failed_count = 0
    skipped_count = 0
    results: list[dict] = []

    for item in candidates:
        raw_phone = effective_override or item["phone"]
        recipient = normalize_phone_e164(raw_phone) or raw_phone

        if skip_duplicate_today and _already_sent_today(
            item["student_id"], item["rule_label"], recipient, today_iso
        ):
            skipped_count += 1
            results.append(
                {
                    "installment_id": item["installment_id"],
                    "student_id": item["student_id"],
                    "student_name": item["student_name"],
                    "recipient": recipient,
                    "status": "Skipped (Already Sent Today)",
                    "ok": True,
                }
            )
            continue

        msg_trigger = "BEFORE_DUE" if item["trigger_type"] == "UPCOMING_DUE" else item["trigger_type"]
        if item["trigger_type"] == "UPCOMING_DUE":
            amt_str = f"₹{item['pending_amount']:,.2f}"
            message_content = (
                f"Hello {item['student_name']}, gentle reminder that your fee installment of {amt_str} "
                f"is due on {item['due_date']} (in {item['diff_days']} days). "
                "Please plan your payment on time. - Streamline Tech Academy"
            )
        else:
            message_content = build_whatsapp_message(
                msg_trigger,
                item["student_name"],
                item["pending_amount"],
                item["due_date"],
            )

        res = send_whatsapp_message(
            recipient,
            message_content,
            force_live=force_live,
            provider_override=provider_override,
        )

        log_status = "Delivered" if res.get("ok") else "Failed"
        log_code = f"LOG-{int(time.time() * 1000)}-{random.randint(100, 999)}"

        with db_transaction() as (_conn, cur):
            cur.execute(
                """
                INSERT INTO reminder_dispatch_logs
                (log_code, rule_id, student_id, branch_id, channel, recipient, rule_label,
                 message_content, status, provider_name, provider_ref, error_message)
                VALUES (%s, %s, %s, %s, 'WhatsApp', %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    log_code,
                    item["rule_id"],
                    item["student_id"],
                    item["branch_id"],
                    recipient,
                    item["rule_label"],
                    message_content,
                    log_status,
                    res.get("providerName") or "whatsapp",
                    res.get("providerRef"),
                    res.get("errorMessage"),
                ),
            )
            if res.get("ok") and item["rule_id"]:
                cur.execute(
                    "UPDATE reminder_rules SET sent_count = sent_count + 1 WHERE id = %s",
                    (item["rule_id"],),
                )

        if res.get("ok"):
            sent_count += 1
        else:
            failed_count += 1

        results.append(
            {
                "log_code": log_code,
                "installment_id": item["installment_id"],
                "student_id": item["student_id"],
                "student_name": item["student_name"],
                "branch_name": item["branch_name"],
                "due_date": item["due_date"],
                "pending_amount": item["pending_amount"],
                "recipient": recipient,
                "overridden": bool(effective_override),
                "trigger_type": item["trigger_type"],
                "message_content": message_content,
                **res,
            }
        )

    return {
        "ok": True,
        "matched": len(candidates),
        "sent": sent_count,
        "failed": failed_count,
        "skipped": skipped_count,
        "overriddenRecipient": effective_override or None,
        "results": results,
    }


async def reminder_scheduler_loop():
    # Give FastAPI a few seconds after boot before the first automated scan.
    await asyncio.sleep(5)
    interval_seconds = max(60, settings.REMINDER_AUTO_INTERVAL_MINUTES * 60)
    while True:
        try:
            await asyncio.to_thread(
                run_bulk_due_date_dispatch,
                None,
                "due_rules",
                None,
                None,
                True,
                None,
                True,
            )
        except Exception as exc:
            print(f"[ReminderScheduler] Auto dispatch error: {exc}")
        await asyncio.sleep(interval_seconds)
