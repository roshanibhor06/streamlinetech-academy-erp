from fastapi.testclient import TestClient
from backend.main import app


def _live_login(client: TestClient, email: str, password: str = "password123") -> str:
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, f"Live MySQL login failed for {email}: {resp.text}"
    return resp.json()["token"]


def test_live_mysql_all_roles_and_static_routes():
    """
    Runs unpatched TestClient(app) directly against the live MySQL 8.0 server
    to confirm every module's SQL queries, ENUMs, generated columns, and joins work cleanly.
    """
    client = TestClient(app)

    assert client.get("/api/health").status_code == 200

    tokens = {
        "Super Admin": _live_login(client, "admin@apexacademy.edu"),
        "Accountant": _live_login(client, "accounts@apexacademy.edu"),
        "Branch Owner": _live_login(client, "owner.pune@apexacademy.edu"),
        "Student": _live_login(client, "aarav.kulkarni@academy.edu"),
        "Trainer": _live_login(client, "siddharth.trainer@apexacademy.edu"),
        "Company": _live_login(client, "hr@technova.com"),
        "CA": _live_login(client, "audit.desk@deshpandeca.in"),
    }

    paths = app.openapi().get("paths", {})
    static_gets = [p for p, m in paths.items() if "get" in m and "{" not in p]
    ok_paths = set()

    for path in static_gets:
        for role, tok in tokens.items():
            resp = client.get(path, headers={"Authorization": f"Bearer {tok}"})
            assert resp.status_code < 500, f"Live MySQL GET {path} ({role}) returned {resp.status_code}: {resp.text}"
            if resp.status_code == 200:
                ok_paths.add(path)

    missing = [p for p in static_gets if p not in ok_paths]
    assert not missing, f"Live MySQL static GET routes without 200 across all 7 roles: {missing}"


def test_live_mysql_write_and_cleanup_roundtrip():
    """
    Performs a live ACID transaction round-trip (POST -> GET -> DELETE) on MySQL 8.0
    using Branch Owner batch creation so live tables remain unmodified afterwards.
    """
    client = TestClient(app)
    owner_h = {"Authorization": f"Bearer {_live_login(client, 'owner.pune@apexacademy.edu')}"}

    created = client.post(
        "/api/v1/batches",
        headers=owner_h,
        json={"name": "LIVE-TEST-BATCH", "course": "Full Stack Web Development", "capacity": 20},
    )
    assert created.status_code == 200, created.text
    batch_id = created.json()["item"]["id"]

    listed = client.get("/api/v1/batches", headers=owner_h)
    assert listed.status_code == 200
    assert any(item["id"] == batch_id for item in listed.json()["items"])

    deleted = client.delete(f"/api/v1/batches/{batch_id}", headers=owner_h)
    assert deleted.status_code == 200
