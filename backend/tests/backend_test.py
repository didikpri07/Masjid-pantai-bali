"""Backend tests for Masjid Pantai Bali API (iteration 2: auth, admin, agenda)."""
import os
import re
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    from pathlib import Path
    for line in Path("/app/frontend/.env").read_text().splitlines():
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")

API = f"{BASE_URL}/api"
TIME_RE = re.compile(r"^\d{2}:\d{2}$")
EXPECTED_KEYS = ["subuh", "terbit", "dzuhur", "ashar", "maghrib", "isya"]

ADMIN_EMAIL = "admin@masjidpantaibali.id"
ADMIN_PASSWORD = "MasjidPantai2026"


@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


@pytest.fixture(scope="session")
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


# ---- Prayer times ----
class TestPrayerTimes:
    def test_prayer_times_today(self):
        r = requests.get(f"{API}/prayer-times", timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["source"] in ("aladhan", "fallback")
        assert len(d["timings"]) == 6
        assert [t["key"] for t in d["timings"]] == EXPECTED_KEYS
        for t in d["timings"]:
            assert TIME_RE.match(t["time"]), f"bad time: {t}"

    def test_prayer_times_bad_day(self):
        r = requests.get(f"{API}/prayer-times", params={"day": "bad"}, timeout=10)
        assert r.status_code == 400


# ---- Auth ----
class TestAuth:
    def test_login_success(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["token_type"] == "bearer"
        assert isinstance(d["access_token"], str) and len(d["access_token"]) > 20
        assert d["user"]["email"] == ADMIN_EMAIL
        assert d["user"]["role"] == "admin"

    def test_login_wrong_password(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"}, timeout=15)
        assert r.status_code == 401

    def test_login_unknown_user(self):
        r = requests.post(f"{API}/auth/login", json={"email": "nobody@example.com", "password": "x"}, timeout=15)
        assert r.status_code == 401

    def test_me_without_token(self):
        r = requests.get(f"{API}/auth/me", timeout=10)
        assert r.status_code == 401

    def test_me_with_token(self, admin_headers):
        r = requests.get(f"{API}/auth/me", headers=admin_headers, timeout=10)
        assert r.status_code == 200
        d = r.json()
        assert d["email"] == ADMIN_EMAIL
        assert d["role"] == "admin"

    def test_me_invalid_token(self):
        r = requests.get(f"{API}/auth/me", headers={"Authorization": "Bearer garbage"}, timeout=10)
        assert r.status_code == 401


# ---- Contact (public POST, admin GET) ----
class TestContact:
    def test_public_create_and_admin_list(self, admin_headers):
        payload = {
            "name": "TEST_Ujang",
            "contact": "test@example.com",
            "subject": "Informasi Umum",
            "message": "Halo, ini pesan uji coba dari testing agent.",
        }
        r = requests.post(f"{API}/contact", json=payload, timeout=15)
        assert r.status_code == 201, r.text
        data = r.json()
        assert isinstance(data.get("id"), str) and "_id" not in data
        assert data["name"] == payload["name"]
        created_id = data["id"]

        # List without token -> 401
        r_no = requests.get(f"{API}/contact", timeout=10)
        assert r_no.status_code == 401

        # List with admin -> 200
        r2 = requests.get(f"{API}/contact", headers=admin_headers, timeout=15)
        assert r2.status_code == 200
        items = r2.json()
        assert any(it["id"] == created_id for it in items)
        assert all("_id" not in it for it in items)

        # cleanup
        rd = requests.delete(f"{API}/admin/contacts/{created_id}", headers=admin_headers, timeout=10)
        assert rd.status_code == 200

    def test_short_message_rejected(self):
        r = requests.post(
            f"{API}/contact",
            json={"name": "TEST_x", "contact": "test@example.com", "subject": "Info", "message": "short"},
            timeout=10,
        )
        assert r.status_code == 422


# ---- Admin contact mgmt ----
class TestAdminContacts:
    def test_toggle_read_and_delete(self, admin_headers):
        # create
        cr = requests.post(f"{API}/contact", json={
            "name": "TEST_Toggle", "contact": "t@t.com", "subject": "Uji", "message": "Pesan cukup panjang."
        }, timeout=10)
        cid = cr.json()["id"]

        # patch without token -> 401
        r_no = requests.patch(f"{API}/admin/contacts/{cid}", json={"read": True}, timeout=10)
        assert r_no.status_code == 401

        # patch with token -> 200, read=true
        r = requests.patch(f"{API}/admin/contacts/{cid}", json={"read": True}, headers=admin_headers, timeout=10)
        assert r.status_code == 200
        assert r.json()["read"] is True

        # patch back to false
        r = requests.patch(f"{API}/admin/contacts/{cid}", json={"read": False}, headers=admin_headers, timeout=10)
        assert r.json()["read"] is False

        # delete without token -> 401
        assert requests.delete(f"{API}/admin/contacts/{cid}", timeout=10).status_code == 401
        # delete with token -> 200
        assert requests.delete(f"{API}/admin/contacts/{cid}", headers=admin_headers, timeout=10).status_code == 200
        # patch after delete -> 404
        assert requests.patch(f"{API}/admin/contacts/{cid}", json={"read": True}, headers=admin_headers, timeout=10).status_code == 404

    def test_invalid_id(self, admin_headers):
        assert requests.patch(f"{API}/admin/contacts/not-an-id", json={"read": True}, headers=admin_headers, timeout=10).status_code == 400
        assert requests.delete(f"{API}/admin/contacts/not-an-id", headers=admin_headers, timeout=10).status_code == 400


# ---- Agenda ----
class TestAgenda:
    def test_public_list_seed(self):
        r = requests.get(f"{API}/agenda", timeout=15)
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list) and len(items) >= 6
        rutin = [i for i in items if i["category"] == "rutin"]
        tahunan = [i for i in items if i["category"] == "tahunan"]
        assert len(rutin) >= 4
        assert len(tahunan) >= 2
        festival = next((i for i in tahunan if "Festival" in i["title"]), None)
        assert festival is not None
        assert isinstance(festival["highlights"], list) and len(festival["highlights"]) > 0
        assert all("_id" not in i for i in items)

    def test_create_update_delete_agenda(self, admin_headers):
        # unauth 401
        assert requests.post(f"{API}/agenda", json={"title": "TEST_x"}, timeout=10).status_code == 401

        create = requests.post(f"{API}/agenda", headers=admin_headers, json={
            "title": "TEST_Kajian Otomasi", "category": "rutin", "when": "Sabtu 09.00",
            "description": "Item uji coba.", "highlights": ["a", "b"], "order": 99,
        }, timeout=10)
        assert create.status_code == 201, create.text
        item = create.json()
        aid = item["id"]
        assert item["title"].startswith("TEST_")
        assert item["highlights"] == ["a", "b"]

        # update
        upd = requests.put(f"{API}/agenda/{aid}", headers=admin_headers, json={
            "title": "TEST_Kajian Otomasi Updated", "category": "rutin", "when": "Sabtu 10.00",
            "description": "Updated.", "highlights": ["z"], "order": 99,
        }, timeout=10)
        assert upd.status_code == 200
        assert upd.json()["title"] == "TEST_Kajian Otomasi Updated"
        assert upd.json()["highlights"] == ["z"]

        # verify via list
        listed = requests.get(f"{API}/agenda", timeout=10).json()
        assert any(i["id"] == aid and i["title"].endswith("Updated") for i in listed)

        # delete unauth 401
        assert requests.delete(f"{API}/agenda/{aid}", timeout=10).status_code == 401
        # delete auth 200
        assert requests.delete(f"{API}/agenda/{aid}", headers=admin_headers, timeout=10).status_code == 200
        # 404 second time
        assert requests.delete(f"{API}/agenda/{aid}", headers=admin_headers, timeout=10).status_code == 404

    def test_invalid_agenda_id(self, admin_headers):
        assert requests.put(f"{API}/agenda/bad", headers=admin_headers, json={"title": "TEST_x"}, timeout=10).status_code == 400
        assert requests.delete(f"{API}/agenda/bad", headers=admin_headers, timeout=10).status_code == 400
