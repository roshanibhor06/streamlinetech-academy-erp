from backend.main import app
from backend.tests.test_security_and_workflows import _login, client  # noqa: F401

PUBLIC_ROUTES = {
    ("GET", "/api/health"),
    ("POST", "/api/auth/login"),
    ("POST", "/api/auth/register"),
    ("POST", "/api/2fa/send-email-otp"),
    ("POST", "/api/2fa/verify-email-otp"),
    ("GET", "/api/uploads/{stored_name}"),
    ("POST", "/api/reminders/send-whatsapp"),
    ("GET", "/api/reminders/whatsapp-status/{sid}"),
}


def _fill_path_params(path: str) -> str:
    return (
        path.replace("{student_ref}", "me")
        .replace("{student_id}", "1")
        .replace("{report_type}", "transactions")
        .replace("{receipt_no}", "RCP-NONE")
        .replace("{stored_name}", "missing.pdf")
        .replace("{sid}", "SM000")
        .replace("{assignment_id}", "1")
        .replace("{challenge_id}", "1")
        .replace("{entry_id}", "1")
        .replace("{leave_id}", "1")
        .replace("{offer_id}", "1")
        .replace("{submission_id}", "1")
        .replace("{project_id}", "1")
        .replace("{lesson_id}", "1")
        .replace("{app_id}", "1")
        .replace("{invoice_id}", "1")
        .replace("{approval_id}", "1")
        .replace("{target_user_id}", "1")
        .replace("{branch_id}", "1")
        .replace("{notification_id}", "1")
        .replace("{callback_id}", "1")
        .replace("{expense_id}", "1")
        .replace("{payroll_id}", "1")
        .replace("{rule_id}", "1")
        .replace("{txn_id}", "1")
        .replace("{batch_id}", "1")
        .replace("{course_id}", "1")
        .replace("{query_id}", "1")
        .replace("{doc_id}", "1")
    )


def test_smoke_all_146_routes_auth_guards(client):
    schema = app.openapi()
    paths = schema.get("paths", {})
    assert len(paths) == 146

    checked = 0
    for path, methods in paths.items():
        url = _fill_path_params(path)
        for method in methods:
            verb = method.upper()
            if (verb, path) in PUBLIC_ROUTES:
                continue
            resp = client.request(verb, url, json={} if verb in ("POST", "PUT", "PATCH") else None)
            assert resp.status_code in (401, 422), f"Unauthenticated {verb} {path} returned {resp.status_code}"
            checked += 1
    assert checked >= 150


def test_smoke_all_get_endpoints_no_500_across_roles(client):
    tokens = [
        ("Super Admin", _login(client, "admin@apexacademy.edu")),
        ("Accountant", _login(client, "accounts@apexacademy.edu")),
        ("Branch Owner", _login(client, "owner.pune@apexacademy.edu")),
        ("Student", _login(client, "a@p.edu")),
        ("Trainer", _login(client, "trainer@apexacademy.edu")),
        ("Company", _login(client, "hr@technova.com")),
        ("CA", _login(client, "audit.desk@deshpandeca.in")),
    ]

    paths = app.openapi().get("paths", {})
    ok_200_routes = set()
    for path, methods in paths.items():
        if "get" not in methods:
            continue
        url = _fill_path_params(path)
        for role_name, tok in tokens:
            resp = client.get(url, headers={"Authorization": f"Bearer {tok}"})
            assert resp.status_code < 500, f"GET {path} as {role_name} crashed with {resp.status_code}: {resp.text}"
            if resp.status_code == 200:
                ok_200_routes.add(path)

    # Every non-parameterized GET endpoint should succeed (200) for at least one valid role
    static_gets = [p for p, m in paths.items() if "get" in m and "{" not in p]
    missing_200 = [p for p in static_gets if p not in ok_200_routes]
    assert not missing_200, f"Static GET routes never returned 200 across all 7 roles: {missing_200}"


def test_smoke_health_and_removed_endpoints_absent(client):
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json().get("ok") is True

    acc_token = _login(client, "accounts@apexacademy.edu")
    headers = {"Authorization": f"Bearer {acc_token}"}
    assert client.get("/api/finance/budgets", headers=headers).status_code == 404
    assert client.get("/api/finance/reports?report_type=budget-util", headers=headers).status_code in (400, 404, 422)
    assert client.get("/api/finance/reminders/consent", headers=headers).status_code == 404


def test_smoke_role_isolation_across_major_modules(client):
    stu_token = _login(client, "a@p.edu")
    tr_token = _login(client, "trainer@apexacademy.edu")
    co_token = _login(client, "hr@technova.com")

    for tok in (stu_token, tr_token, co_token):
        assert client.get("/api/finance/dashboard", headers={"Authorization": f"Bearer {tok}"}).status_code == 403
        assert client.get("/api/super-admin/approvals", headers={"Authorization": f"Bearer {tok}"}).status_code == 403

    assert client.get("/api/trainer/dashboard", headers={"Authorization": f"Bearer {stu_token}"}).status_code == 403
    assert client.get("/api/students/me", headers={"Authorization": f"Bearer {tr_token}"}).status_code == 403
    assert client.get("/api/students/me", headers={"Authorization": f"Bearer {co_token}"}).status_code == 403
