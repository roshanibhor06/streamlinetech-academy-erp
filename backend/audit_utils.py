import json
import random
import time
from typing import Any, Optional


def write_audit_log(
    cur,
    *,
    actor: dict,
    action: str,
    entity_type: str,
    entity_id: Any,
    branch_id: Optional[int] = None,
    old_values: Optional[dict] = None,
    new_values: Optional[dict] = None,
    audit_flag: str = "Normal",
    attachment_ref: Optional[str] = None,
) -> str:
    log_code = f"AUD-{int(time.time() * 1000) % 1000000}-{random.randint(100, 999)}"
    cur.execute(
        """
        INSERT INTO financial_audit_logs
          (log_code, actor_id, actor_name, actor_role, action, entity_type, entity_id, branch_id, old_values_json, new_values_json, audit_flag, attachment_ref)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """,
        (
            log_code,
            actor.get("id"),
            actor.get("name", "System"),
            actor.get("role", "System"),
            action,
            entity_type,
            str(entity_id),
            branch_id,
            json.dumps(old_values) if old_values is not None else None,
            json.dumps(new_values) if new_values is not None else None,
            audit_flag,
            attachment_ref,
        ),
    )
    return log_code


def create_notification(
    cur,
    *,
    user_id: Optional[int] = None,
    target_role: Optional[str] = None,
    branch_id: Optional[int] = None,
    alert_type: str,
    title: str,
    message: str,
) -> None:
    cur.execute(
        """
        INSERT INTO notifications (user_id, target_role, branch_id, alert_type, title, message)
        VALUES (%s, %s, %s, %s, %s, %s)
        """,
        (user_id, target_role, branch_id, alert_type, title, message),
    )
