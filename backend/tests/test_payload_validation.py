from backend.main import app
from backend.tests.test_security_and_workflows import _login, client  # noqa: F401
from backend.tests.test_smoke import _fill_path_params


def test_payload_fuzz_all_mutation_routes_never_500(client):
    tokens = [
        _login(client, "admin@apexacademy.edu"),
        _login(client, "accounts@apexacademy.edu"),
        _login(client, "owner.pune@apexacademy.edu"),
        _login(client, "a@p.edu"),
        _login(client, "trainer@apexacademy.edu"),
        _login(client, "hr@technova.com"),
    ]
    paths = app.openapi().get("paths", {})
    mutated = 0
    for path, methods in paths.items():
        url = _fill_path_params(path)
        for verb in ("post", "put", "patch"):
            if verb not in methods:
                continue
            mutated += 1
            for tok in tokens:
                resp = client.request(
                    verb.upper(),
                    url,
                    headers={"Authorization": f"Bearer {tok}"},
                    json={},
                )
                assert resp.status_code < 500, f"{verb.upper()} {path} crashed ({resp.status_code}): {resp.text}"
    assert mutated >= 65


def test_payload_auth_login_and_register_validation(client):
    assert client.post("/api/auth/login", json={}).status_code == 422
    assert client.post("/api/auth/login", json={"email": "admin@apexacademy.edu"}).status_code == 422
    assert client.post(
        "/api/auth/login",
        json={"email": "admin@apexacademy.edu", "password": "wrong-password"},
    ).status_code == 401
    assert client.post(
        "/api/auth/register",
        json={"name": "Bad Pass", "email": "short@stu.in", "password": "123", "role": "Student"},
    ).status_code == 400
    assert client.post(
        "/api/auth/register",
        json={"name": "Bad Role", "email": "badrole@stu.in", "password": "password123", "role": "HackerRole"},
    ).status_code == 400
    assert client.post(
        "/api/auth/register",
        json={"name": "Dup", "email": "admin@apexacademy.edu", "password": "password123", "role": "Student"},
    ).status_code == 409


def test_payload_student_qr_payment_boundaries_and_duplicate_utr(client):
    stu_token = _login(client, "a@p.edu")
    headers = {"Authorization": f"Bearer {stu_token}"}

    assert client.post(
        "/api/students/me/fees/payments",
        headers=headers,
        json={"installmentId": 1, "amount": 0, "method": "UPI", "upiRef": "UTR1234567890"},
    ).status_code == 400
    assert client.post(
        "/api/students/me/fees/payments",
        headers=headers,
        json={"installmentId": 1, "amount": -50, "method": "UPI", "upiRef": "UTR1234567890"},
    ).status_code == 400
    assert client.post(
        "/api/students/me/fees/payments",
        headers=headers,
        json={"installmentId": 1, "amount": 100, "method": "UPI", "upiRef": "123"},
    ).status_code == 400
    assert client.post(
        "/api/students/me/fees/payments",
        headers=headers,
        json={"installmentId": 1, "amount": 100, "method": "UPI", "upiRef": "BAD-UTR$12345"},
    ).status_code == 400

    first = client.post(
        "/api/students/me/fees/payments",
        headers=headers,
        json={"installmentId": 1, "amount": 1, "method": "UPI", "upiRef": "UNIQUTR123456"},
    )
    assert first.status_code == 200
    replay = client.post(
        "/api/students/me/fees/payments",
        headers=headers,
        json={"installmentId": 1, "amount": 1, "method": "UPI", "upiRef": "UNIQUTR123456"},
    )
    assert replay.status_code == 409


def test_payload_uploads_extension_and_path_traversal_guards(client):
    acc_token = _login(client, "accounts@apexacademy.edu")
    headers = {"Authorization": f"Bearer {acc_token}"}

    bad_ext = client.post(
        "/api/uploads",
        headers=headers,
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
    )
    assert bad_ext.status_code == 400

    oversized = client.post(
        "/api/uploads",
        headers=headers,
        files={"file": ("huge.pdf", b"0" * (10 * 1024 * 1024 + 10), "application/pdf")},
    )
    assert oversized.status_code == 400

    trav = client.get("/api/uploads/..%5C..%5C.env")
    assert trav.status_code in (400, 404)


def test_payload_finance_trainer_branch_owner_validation(client):
    acc_token = _login(client, "accounts@apexacademy.edu")
    tr_token = _login(client, "trainer@apexacademy.edu")
    owner_token = _login(client, "owner.pune@apexacademy.edu")

    # Finance expense validation
    assert client.post(
        "/api/finance/expenses",
        headers={"Authorization": f"Bearer {acc_token}"},
        json={
            "branch_id": 1,
            "category": "InvalidCategory",
            "vendor": "Vendor",
            "description": "Supplies",
            "amount": 500,
            "date": "2026-12-26",
            "payment_mode": "UPI",
        },
    ).status_code == 422

    assert client.post(
        "/api/finance/expenses",
        headers={"Authorization": f"Bearer {acc_token}"},
        json={
            "branch_id": 1,
            "category": "Utilities",
            "vendor": "MSEB",
            "description": "Power",
            "amount": 0,
            "date": "2026-12-26",
            "payment_mode": "UPI",
        },
    ).status_code == 400

    # Finance payment: <= 0 amount & concession both 0 -> 400
    assert client.post(
        "/api/finance/fees/students/1/payments",
        headers={"Authorization": f"Bearer {acc_token}"},
        json={"amount": 0, "concession": 0, "mode": "UPI"},
    ).status_code == 400

    # Trainer claim & diary review enum validation
    assert client.post(
        "/api/trainer/claims",
        headers={"Authorization": f"Bearer {tr_token}"},
        json={"batch_name": "FSP-Morning", "title": "Zero Claim", "amount": -10},
    ).status_code == 400
    assert client.post(
        "/api/trainer/claims",
        headers={"Authorization": f"Bearer {tr_token}"},
        json={"batch_name": "FSP-Morning", "amount": 500},
    ).status_code == 422
    assert client.patch(
        "/api/trainer/internships/diary/1/review",
        headers={"Authorization": f"Bearer {tr_token}"},
        json={"status": "InvalidStatus"},
    ).status_code == 422

    # Branch Owner write attempt in non-primary branch -> 403
    assert client.post(
        "/api/v1/classrooms",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"name": "Hijack Hall", "branch_id": 2},
    ).status_code == 403
    # Branch Owner empty course name -> 400
    assert client.post(
        "/api/v1/courses",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"name": "   "},
    ).status_code == 400


def test_payload_super_admin_approvals_and_sql_injection_safety(client):
    sa_token = _login(client, "admin@apexacademy.edu")
    acc_token = _login(client, "accounts@apexacademy.edu")

    ca = client.post(
        "/api/ca/details",
        headers={"Authorization": f"Bearer {acc_token}"},
        json={
            "name": "CA Boundary Test",
            "firm_name": "Test Associates",
            "reg_number": "FRN-BOUND01",
            "email": "boundary.ca@firm.in",
            "phone": "+919800011223",
            "branch_id": 1,
        },
    )
    assert ca.status_code == 200
    aprs = client.get(
        "/api/super-admin/approvals?status=Pending",
        headers={"Authorization": f"Bearer {sa_token}"},
    ).json()["approvals"]
    apr_id = aprs[0]["id"]

    assert client.post(
        f"/api/super-admin/approvals/{apr_id}/decide",
        headers={"Authorization": f"Bearer {sa_token}"},
        json={"decision": "Maybe"},
    ).status_code == 422
    assert client.post(
        f"/api/super-admin/approvals/{apr_id}/decide",
        headers={"Authorization": f"Bearer {sa_token}"},
        json={"decision": "Approved", "expires_at": "not-a-date"},
    ).status_code == 400

    sqli = "'; DROP TABLE users; --"
    assert client.get(
        f"/api/super-admin/approvals?q={sqli}",
        headers={"Authorization": f"Bearer {sa_token}"},
    ).status_code == 200
    assert client.post(
        f"/api/super-admin/approvals/{apr_id}/decide",
        headers={"Authorization": f"Bearer {sa_token}"},
        json={"decision": "Approved", "remarks": sqli},
    ).status_code == 200
    assert client.get(
        "/api/super-admin/users",
        headers={"Authorization": f"Bearer {sa_token}"},
    ).status_code == 200


def test_payload_industry_student_and_export_validation(client):
    co_token = _login(client, "hr@technova.com")
    acc_token = _login(client, "accounts@apexacademy.edu")
    stu_token = _login(client, "a@p.edu")

    assert client.post(
        "/api/industry/opportunities",
        headers={"Authorization": f"Bearer {co_token}"},
        json={"title": "Test", "kind": "Freelance", "compensation": "10 LPA"},
    ).status_code == 422
    assert client.post(
        "/api/students/me/industry/offers/1/respond",
        headers={"Authorization": f"Bearer {stu_token}"},
        json={"decision": "MaybeLater"},
    ).status_code == 400
    assert client.get(
        "/api/finance/export/unknown-report?format=xlsx",
        headers={"Authorization": f"Bearer {acc_token}"},
    ).status_code == 422
    assert client.get(
        "/api/finance/export/transactions?format=docx",
        headers={"Authorization": f"Bearer {acc_token}"},
    ).status_code == 422
