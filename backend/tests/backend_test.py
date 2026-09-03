"""Backend tests for Masjid Pantai Bali API."""
import os
import re
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # Read from frontend .env fallback
    from pathlib import Path
    for line in Path("/app/frontend/.env").read_text().splitlines():
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")

API = f"{BASE_URL}/api"
TIME_RE = re.compile(r"^\d{2}:\d{2}$")
EXPECTED_KEYS = ["subuh", "terbit", "dzuhur", "ashar", "maghrib", "isya"]


# ---- Prayer times ----
class TestPrayerTimes:
    def test_prayer_times_today(self):
        r = requests.get(f"{API}/prayer-times", timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert "date" in d and "date_readable" in d
        assert d["source"] in ("aladhan", "fallback")
        assert isinstance(d.get("timings"), list) and len(d["timings"]) == 6
        keys = [t["key"] for t in d["timings"]]
        assert keys == EXPECTED_KEYS
        for t in d["timings"]:
            assert TIME_RE.match(t["time"]), f"bad time: {t}"
        if d["source"] == "aladhan":
            assert d["hijri"] and "label" in d["hijri"]

    def test_prayer_times_specific_day(self):
        r = requests.get(f"{API}/prayer-times", params={"day": "2026-03-01"}, timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert d["date"] == "2026-03-01"
        assert len(d["timings"]) == 6

    def test_prayer_times_bad_day(self):
        r = requests.get(f"{API}/prayer-times", params={"day": "bad"}, timeout=10)
        assert r.status_code == 400


# ---- Contact ----
class TestContact:
    def test_create_and_list(self):
        payload = {
            "name": "TEST_Ujang",
            "contact": "test@example.com",
            "subject": "Informasi Umum",
            "message": "Halo, ini pesan uji coba dari testing agent.",
        }
        r = requests.post(f"{API}/contact", json=payload, timeout=15)
        assert r.status_code == 201, r.text
        data = r.json()
        assert isinstance(data.get("id"), str) and data["id"]
        assert "_id" not in data
        assert data["name"] == payload["name"]
        assert "created_at" in data
        created_id = data["id"]

        r2 = requests.get(f"{API}/contact", timeout=15)
        assert r2.status_code == 200
        items = r2.json()
        assert isinstance(items, list)
        assert any(it.get("id") == created_id for it in items)
        assert all("_id" not in it for it in items)

    def test_short_message_rejected(self):
        r = requests.post(
            f"{API}/contact",
            json={"name": "TEST_x", "contact": "test@example.com", "subject": "Info", "message": "short"},
            timeout=10,
        )
        assert r.status_code == 422

    def test_short_name_rejected(self):
        r = requests.post(
            f"{API}/contact",
            json={"name": "A", "contact": "test@example.com", "subject": "Info", "message": "Pesan cukup panjang sekali kok."},
            timeout=10,
        )
        assert r.status_code == 422
