from datetime import datetime, timedelta, timezone
import io
import json
import zipfile
import jwt

from backend.audit_utils import create_notification, write_audit_log
from backend.auth import (
    create_access_token,
    hash_password,
    normalize_role_name,
    verify_password,
)
from backend.config import settings
from backend.services.email_service import send_ca_statement_email
from backend.services.export_service import (
    build_csv_bytes,
    build_pdf_bytes,
    build_xlsx_bytes,
)
from backend.services.whatsapp_service import (
    _extract_template_fields,
    _extract_variables,
    build_whatsapp_message,
    normalize_phone_e164,
)


def test_unit_password_hashing_and_verification():
    hashed = hash_password("Streamline@2026")
    assert hashed != "Streamline@2026"
    assert verify_password("Streamline@2026", hashed) is True
    assert verify_password("WrongPassword", hashed) is False
    assert verify_password("anything", None) is False
    assert verify_password("anything", "not-a-valid-hash") is False


def test_unit_jwt_creation_and_tamper_rejection():
    token = create_access_token({"id": 42, "email": "ca@firm.in", "role": "CA"})
    decoded = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
    assert decoded["sub"] == "42"
    assert decoded["email"] == "ca@firm.in"
    assert decoded["role"] == "CA"

    tampered = token[:-2] + ("xx" if not token.endswith("xx") else "yy")
    try:
        jwt.decode(tampered, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        assert False, "Tampered token must fail signature verification"
    except jwt.InvalidTokenError:
        pass

    expired_payload = {
        "sub": "1",
        "email": "a@b.c",
        "role": "Student",
        "exp": int((datetime.now(timezone.utc) - timedelta(hours=1)).timestamp()),
    }
    expired_token = jwt.encode(expired_payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)
    try:
        jwt.decode(expired_token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        assert False, "Expired token must be rejected"
    except jwt.ExpiredSignatureError:
        pass


def test_unit_normalize_role_name():
    assert normalize_role_name("Trainer / Mentor") == "Trainer"
    assert normalize_role_name("  Industry / Company  ") == "Company"
    assert normalize_role_name("Accountant") == "Accountant"
    assert normalize_role_name("Super Admin") == "Super Admin"


def test_unit_export_csv_xlsx_and_pdf():
    csv_bytes = build_csv_bytes(["Code", "Amount"], [["FEE-01", 1500.5], ["FEE-02", None]])
    text = csv_bytes.decode("utf-8-sig")
    assert "Code,Amount" in text
    assert "FEE-01,1500.5" in text

    xlsx_bytes = build_xlsx_bytes("Finance & Tax/2026", ["Item", "Amount"], [["Tuition", 25000]])
    assert xlsx_bytes[:2] == b"PK"
    with zipfile.ZipFile(io.BytesIO(xlsx_bytes), "r") as zf:
        names = set(zf.namelist())
        assert "[Content_Types].xml" in names
        assert "xl/workbook.xml" in names
        assert "xl/worksheets/sheet1.xml" in names
        sheet = zf.read("xl/worksheets/sheet1.xml").decode("utf-8")
        assert "Tuition" in sheet
        assert "<v>25000</v>" in sheet

    pdf_bytes = build_pdf_bytes("Fee Receipt (RCP-101)", ["Student: Aarav", "Amount: ₹1,000.00"])
    assert pdf_bytes.startswith(b"%PDF-1.4")
    assert b"%%EOF" in pdf_bytes
    assert b"INR 1,000.00" in pdf_bytes


def test_unit_whatsapp_phone_normalization_and_templates():
    assert normalize_phone_e164("8830650253") == "+918830650253"
    assert normalize_phone_e164("+91 88306-50253") == "+918830650253"
    assert normalize_phone_e164("918830650253") == "+918830650253"
    assert normalize_phone_e164("") == ""

    before_msg = build_whatsapp_message("BEFORE_DUE", "Aarav Kulkarni", 25000, "2026-12-18")
    assert "due in 3 days on 2026-12-18" in before_msg
    assert "25,000.00" in before_msg
    assert "Streamline Tech Academy" in before_msg

    on_due_msg = build_whatsapp_message("ON_DUE", "Aarav Kulkarni", 1500, "2026-12-26")
    assert "due TODAY (2026-12-26)" in on_due_msg

    overdue_msg = build_whatsapp_message("AFTER_DUE", "Aarav Kulkarni", 1500, "2026-12-20")
    assert "overdue" in overdue_msg.lower()

    s_name, amt, due = _extract_template_fields(before_msg)
    assert s_name == "Aarav Kulkarni"
    assert "25,000.00" in amt
    assert due == "2026-12-18"

    vars_map = _extract_variables(before_msg)
    assert "Aarav Kulkarni" in vars_map["1"]
    assert "Streamline Tech Academy" in vars_map["2"]


def test_unit_audit_utils_parameterized_inserts():
    calls = []

    class DummyCursor:
        def execute(self, sql, params):
            calls.append((sql, params))

    cur = DummyCursor()
    log_code = write_audit_log(
        cur,
        actor={"id": 1, "name": "Soham", "role": "Super Admin"},
        action="APPROVE_EXPENSE",
        entity_type="branch_expenses",
        entity_id=10,
        branch_id=1,
        old_values={"status": "Pending"},
        new_values={"status": "Approved"},
    )
    assert log_code.startswith("AUD-")
    sql, params = calls[0]
    assert "INSERT INTO financial_audit_logs" in sql
    assert json.loads(params[8]) == {"status": "Pending"}
    assert json.loads(params[9]) == {"status": "Approved"}

    create_notification(
        cur,
        user_id=2,
        target_role="Accountant",
        branch_id=1,
        alert_type="CA_DECISION",
        title="CA Approved",
        message="Details verified",
    )
    assert len(calls) == 2
    assert "INSERT INTO notifications" in calls[1][0]


def test_unit_email_service_validation_branches(monkeypatch):
    # Blank recipient rejected cleanly
    monkeypatch.setattr("backend.services.email_service._cfg", lambda k, d="": "")
    res = send_ca_statement_email("", "CA Test", "Dec 2026", "SUB-01")
    assert res["ok"] is False
    assert "recipient" in res["errorMessage"].lower()

    # Missing RESEND_API_KEY handled cleanly without crashing
    def fake_cfg(name, default=""):
        return {"EMAIL_PROVIDER": "resend"}.get(name, default)

    monkeypatch.setattr("backend.services.email_service._cfg", fake_cfg)
    res2 = send_ca_statement_email("ca@firm.in", "CA Test", "Dec 2026", "SUB-01")
    assert res2["ok"] is False
    assert "RESEND_API_KEY" in res2["errorMessage"]
