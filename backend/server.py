from fastapi import FastAPI, APIRouter, HTTPException, Query, Request, Response, Depends, status
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
from pydantic import BaseModel, Field, ConfigDict, BeforeValidator
from typing import List, Optional, Annotated, Any
from datetime import datetime, timezone, date, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
import os
import json
import secrets
import logging
import httpx
import bcrypt
import jwt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ---------------- Resilient Mongo / Local JSON Fallback Store ----------------
class _LocalInsertOneResult:
    def __init__(self, inserted_id):
        self.inserted_id = inserted_id


class _LocalDeleteResult:
    def __init__(self, deleted_count: int):
        self.deleted_count = deleted_count


class _LocalCursor:
    def __init__(self, docs: list):
        self._docs = docs

    def sort(self, key_or_list, direction: int = 1):
        def _get_sort_key(doc: dict, k: str):
            val = doc.get(k)
            if val is None:
                return (1, 0, "")
            if isinstance(val, (int, float)):
                return (0, float(val), "")
            return (0, 0, str(val))

        if isinstance(key_or_list, list):
            for k, d in reversed(key_or_list):
                self._docs.sort(key=lambda x, key=k: _get_sort_key(x, key), reverse=(d < 0))
        else:
            k = key_or_list
            d = direction
            self._docs.sort(key=lambda x, key=k: _get_sort_key(x, key), reverse=(d < 0))
        return self

    async def to_list(self, length: int = 200) -> list:
        return [dict(d) for d in self._docs[:length]]


def _match_query(doc: dict, query: dict) -> bool:
    for k, v in query.items():
        doc_val = doc.get(k)
        if k == "_id":
            if str(doc_val) != str(v):
                return False
        elif doc_val != v:
            return False
    return True


class _LocalCollection:
    def __init__(self, store: "LocalJsonDatabase", name: str):
        self._store = store
        self._name = name

    def _items(self) -> list:
        return self._store.data.setdefault(self._name, [])

    async def create_index(self, *args, **kwargs):
        return None

    async def count_documents(self, query: dict) -> int:
        return sum(1 for d in self._items() if _match_query(d, query))

    async def find_one(self, query: dict) -> Optional[dict]:
        for d in self._items():
            if _match_query(d, query):
                return dict(d)
        return None

    def find(self, query: Optional[dict] = None) -> _LocalCursor:
        q = query or {}
        matched = [dict(d) for d in self._items() if _match_query(d, q)]
        return _LocalCursor(matched)

    async def insert_one(self, doc: dict) -> _LocalInsertOneResult:
        item = dict(doc)
        if "_id" not in item or item["_id"] is None:
            item["_id"] = str(ObjectId())
        else:
            item["_id"] = str(item["_id"])
        self._items().append(item)
        self._store.save()
        return _LocalInsertOneResult(item["_id"])

    async def insert_many(self, docs: list):
        for doc in docs:
            item = dict(doc)
            if "_id" not in item or item["_id"] is None:
                item["_id"] = str(ObjectId())
            else:
                item["_id"] = str(item["_id"])
            self._items().append(item)
        self._store.save()

    async def update_one(self, query: dict, update: dict, upsert: bool = False):
        items = self._items()
        for d in items:
            if _match_query(d, query):
                if "$set" in update:
                    d.update(update["$set"])
                if "$inc" in update:
                    for ik, iv in update["$inc"].items():
                        try:
                            d[ik] = (d.get(ik) or 0) + iv
                        except Exception:
                            d[ik] = iv
                self._store.save()
                return
        if upsert:
            new_doc = {k: (str(v) if k == "_id" else v) for k, v in query.items()}
            if "_id" not in new_doc:
                new_doc["_id"] = str(ObjectId())
            if "$setOnInsert" in update:
                new_doc.update(update["$setOnInsert"])
            if "$set" in update:
                new_doc.update(update["$set"])
            items.append(new_doc)
            self._store.save()

    async def update_many(self, query: dict, update: dict):
        items = self._items()
        modified = 0
        for d in items:
            if not query or _match_query(d, query):
                if "$set" in update:
                    d.update(update["$set"])
                if "$inc" in update:
                    for ik, iv in update["$inc"].items():
                        try:
                            d[ik] = (d.get(ik) or 0) + iv
                        except Exception:
                            d[ik] = iv
                modified += 1
        if modified > 0:
            self._store.save()
        return modified

    async def find_one_and_update(self, query: dict, update: dict, return_document: bool = True) -> Optional[dict]:
        for d in self._items():
            if _match_query(d, query):
                if "$set" in update:
                    d.update(update["$set"])
                self._store.save()
                return dict(d)
        return None

    async def delete_one(self, query: dict) -> _LocalDeleteResult:
        items = self._items()
        for idx, d in enumerate(items):
            if _match_query(d, query):
                items.pop(idx)
                self._store.save()
                return _LocalDeleteResult(1)
        return _LocalDeleteResult(0)


class LocalJsonDatabase:
    def __init__(self, path: Path):
        self.path = path
        self.data: dict = {}
        self._load()

    def _load(self):
        if self.path.exists():
            try:
                self.data = json.loads(self.path.read_text(encoding="utf-8"))
            except Exception as exc:
                logger.warning("Could not load local DB file, starting fresh: %s", exc)
                self.data = {}

    def save(self):
        try:
            def _default(obj: Any):
                if isinstance(obj, (datetime, date)):
                    return obj.isoformat()
                return str(obj)
            self.path.write_text(json.dumps(self.data, default=_default, ensure_ascii=False, indent=2), encoding="utf-8")
        except Exception as exc:
            logger.warning("Could not save local DB file: %s", exc)

    def __getattr__(self, name: str) -> _LocalCollection:
        return _LocalCollection(self, name)


mongo_url = os.environ.get('MONGO_URL', '')
db_name = os.environ.get('DB_NAME', 'masjid_pantai_bali')
client: Optional[AsyncIOMotorClient] = None
DEFAULT_DB_FILE = Path("/tmp/.local_db.json") if os.environ.get("VERCEL") else (ROOT_DIR / ".local_db.json")
LOCAL_DB_FILE = Path(os.environ.get("LOCAL_DB_PATH", DEFAULT_DB_FILE))
if os.environ.get("VERCEL") and not LOCAL_DB_FILE.exists() and (ROOT_DIR / ".local_db.json").exists():
    try:
        import shutil
        shutil.copy2(ROOT_DIR / ".local_db.json", LOCAL_DB_FILE)
    except Exception:
        pass
db: Any = LocalJsonDatabase(LOCAL_DB_FILE)

# ---------------- Auth config ----------------
JWT_SECRET = os.environ.get('JWT_SECRET', 'mpb-dev-secret-change-in-production-2026')
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = 60 * 12
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@masjidpantaibali.com").lower()
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "MasjidPantai2026")
DEFAULT_ALLOWED_EMAILS = "admin@masjidpantaibali.id,admin@masjidpantaibali.com,didik.digital@gmail.com,masjidpantai.id@gmail.com,firmansyahdimmy@gmail.com,didik@didikdigital.biz.id"
ALLOWED_ADMIN_EMAILS = {
    e.strip().lower()
    for e in os.environ.get("ADMIN_ALLOWED_EMAILS", DEFAULT_ALLOWED_EMAILS).split(",")
    if e.strip()
}
ALLOWED_ADMIN_EMAILS.add(ADMIN_EMAIL)
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "").strip()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    if not hashed:
        return False
    return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "type": "access",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_admin(request: Request) -> dict:
    token = None
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        token = auth[7:]
    if not token:
        token = request.cookies.get("session_token") or request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sesi tidak ditemukan. Silakan login.")

    user = None
    # 1) JWT (email/password or standard Google JWT) path
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") == "access":
            sub = payload.get("sub", "")
            email = payload.get("email", "")
            if ObjectId.is_valid(sub):
                user = await db.users.find_one({"_id": ObjectId(sub)})
            if not user and email:
                user = await db.users.find_one({"email": email})
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Sesi telah berakhir. Silakan login kembali.")
    except jwt.InvalidTokenError:
        user = None

    # 2) Session-token path
    if user is None:
        session = await db.user_sessions.find_one({"session_token": token})
        if session:
            expires_at = session.get("expires_at")
            if isinstance(expires_at, str):
                expires_at = datetime.fromisoformat(expires_at)
            if expires_at and expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at and expires_at < datetime.now(timezone.utc):
                raise HTTPException(status_code=401, detail="Sesi telah berakhir. Silakan login kembali.")
            user = await db.users.find_one({"email": session.get("email")})

    if not user or user.get("role") != "admin":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sesi tidak valid. Silakan login.")
    user["_id"] = str(user["_id"])
    user.pop("password_hash", None)
    return user


app = FastAPI(title="Masjid Pantai Bali API")
api_router = APIRouter(prefix="/api")

PyObjectId = Annotated[str, BeforeValidator(str)]


class BaseDocument(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    id: Optional[PyObjectId] = Field(default=None, alias="_id")

    def to_mongo(self) -> dict:
        data = self.model_dump(by_alias=True, exclude_none=True)
        data.pop("_id", None)
        return data

    @classmethod
    def from_mongo(cls, doc: dict):
        return cls.model_validate(doc)


class ContactMessage(BaseDocument):
    name: str
    contact: str
    subject: str
    message: str
    read: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ContactCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    contact: str = Field(min_length=5, max_length=120)
    subject: str = Field(min_length=2, max_length=120)
    message: str = Field(min_length=10, max_length=2000)


class LoginRequest(BaseModel):
    email: str
    password: str


class GoogleAuthRequest(BaseModel):
    credential: Optional[str] = None
    access_token: Optional[str] = None


class ReadUpdate(BaseModel):
    read: bool = True


class AgendaItem(BaseDocument):
    title: str
    category: str = "rutin"
    when: str = ""
    description: str = ""
    highlights: List[str] = Field(default_factory=list)
    order: int = 0


class AgendaCreate(BaseModel):
    title: str = Field(min_length=2, max_length=140)
    category: str = Field(default="rutin")
    when: str = Field(default="", max_length=140)
    description: str = Field(default="", max_length=1000)
    highlights: List[str] = Field(default_factory=list)
    order: int = 0


class DonationProject(BaseDocument):
    slug: str
    title: str
    category: str = "Pembangunan & Wakaf"
    organizer: str = "Masjid Pantai Nusantara"
    verified: bool = True
    url: str
    image: str = "/images/kitabisa-1.jpg"
    summary: str
    story: str = ""
    collected: int = 0
    target: int = 0
    status_label: str = "Donasi Terbuka"
    last_update: str = ""
    highlights: List[str] = Field(default_factory=list)
    order: int = 0


class DonationProjectCreate(BaseModel):
    slug: str = Field(min_length=2, max_length=100)
    title: str = Field(min_length=2, max_length=160)
    category: str = Field(default="Pembangunan & Wakaf", max_length=100)
    organizer: str = Field(default="Masjid Pantai Nusantara", max_length=120)
    verified: bool = True
    url: str = Field(min_length=5, max_length=300)
    image: str = Field(default="/images/kitabisa-1.jpg", max_length=300)
    summary: str = Field(min_length=10, max_length=600)
    story: str = Field(default="", max_length=4000)
    collected: int = 0
    target: int = 0
    status_label: str = Field(default="Donasi Terbuka", max_length=100)
    last_update: str = Field(default="", max_length=120)
    highlights: List[str] = Field(default_factory=list)
    order: int = 0


class NewsItem(BaseDocument):
    title: str
    outlet: str
    date: str
    category: str = "Liputan Media"
    excerpt: str
    url: str
    image: str = "/images/dtp-1.jpg"
    order: int = 0


class NewsCreate(BaseModel):
    title: str = Field(default="", max_length=260)
    outlet: str = Field(default="", max_length=120)
    date: str = Field(default="", max_length=80)
    category: str = Field(default="", max_length=80)
    excerpt: str = Field(default="", max_length=1200)
    url: str = Field(min_length=5, max_length=600)
    image: str = Field(default="", max_length=600)
    order: int = 0


class NewsExtractRequest(BaseModel):
    url: str = Field(min_length=5, max_length=600)


WITA = ZoneInfo("Asia/Makassar")
PRAYER_LOCATION = {"name": "Desa Cupel, Negara, Jembrana, Bali", "latitude": -8.3635, "longitude": 114.5760}
PRAYER_NAMES = [
    ("subuh", "Subuh", "الفجر", "Fajr"),
    ("terbit", "Terbit", "الشروق", "Sunrise"),
    ("dzuhur", "Dzuhur", "الظهر", "Dhuhr"),
    ("ashar", "Ashar", "العصر", "Asr"),
    ("maghrib", "Maghrib", "المغرب", "Maghrib"),
    ("isya", "Isya", "العشاء", "Isha"),
]
HIJRI_MONTHS = ["Muharram", "Safar", "Rabiul Awal", "Rabiul Akhir", "Jumadil Awal", "Jumadil Akhir",
                "Rajab", "Sya'ban", "Ramadhan", "Syawal", "Dzulqa'dah", "Dzulhijjah"]
DAYS_ID = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
MONTHS_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus",
             "September", "Oktober", "November", "Desember"]
FALLBACK_TIMINGS = {"Fajr": "04:55", "Sunrise": "06:15", "Dhuhr": "12:15", "Asr": "15:35", "Maghrib": "18:15", "Isha": "19:25"}
_prayer_cache: dict = {}


def _build_timings(raw: dict) -> list:
    return [{"key": k, "name": n, "arabic": a, "time": raw[src][:5]} for k, n, a, src in PRAYER_NAMES]


def _readable(d: date) -> str:
    return f"{DAYS_ID[d.weekday()]}, {d.day} {MONTHS_ID[d.month - 1]} {d.year}"


def _gregorian_to_hijri(d: date) -> dict:
    """Tabular Islamic calendar conversion for offline fallback."""
    jd = d.toordinal() + 1721425
    l = jd - 1948440 + 10632
    n = (l - 1) // 10631
    l = l - 10631 * n + 354
    j = ((10985 - l) // 5316) * ((50 * l) // 17719) + (l // 5670) * ((43 * l) // 15238)
    l = l - ((30 - j) // 15) * ((17719 * j) // 50) - (j // 16) * ((15238 * j) // 43) + 29
    month = (24 * l) // 709
    day = l - (709 * month) // 24
    year = 30 * n + j - 30
    month_idx = max(0, min(11, month - 1))
    return {
        "day": day,
        "month": HIJRI_MONTHS[month_idx],
        "year": year,
        "label": f"{day} {HIJRI_MONTHS[month_idx]} {year} H",
    }


@api_router.get("/")
async def root():
    return {"message": "Masjid Pantai Bali API", "status": "ok"}


@api_router.get("/prayer-times")
async def get_prayer_times(day: Optional[str] = Query(default=None, description="YYYY-MM-DD (WITA)")):
    try:
        target = date.fromisoformat(day) if day else datetime.now(WITA).date()
    except ValueError:
        raise HTTPException(status_code=400, detail="Format tanggal harus YYYY-MM-DD")

    key = target.isoformat()
    if key in _prayer_cache:
        return _prayer_cache[key]

    base = {
        "date": key,
        "date_readable": _readable(target),
        "timezone": "Asia/Makassar",
        "location": PRAYER_LOCATION,
        "method": "Kementerian Agama RI",
    }
    try:
        async with httpx.AsyncClient(timeout=5, follow_redirects=True) as http:
            resp = await http.get(
                f"https://api.aladhan.com/v1/timings/{target.strftime('%d-%m-%Y')}",
                params={
                    "latitude": PRAYER_LOCATION["latitude"],
                    "longitude": PRAYER_LOCATION["longitude"],
                    "method": 20,
                    "timezonestring": "Asia/Makassar",
                },
            )
            resp.raise_for_status()
            data = resp.json()["data"]
        hijri = data["date"]["hijri"]
        month_idx = int(hijri["month"]["number"]) - 1
        result = {
            **base,
            "source": "aladhan",
            "hijri": {
                "day": int(hijri["day"]),
                "month": HIJRI_MONTHS[month_idx],
                "year": int(hijri["year"]),
                "label": f"{int(hijri['day'])} {HIJRI_MONTHS[month_idx]} {hijri['year']} H",
            },
            "timings": _build_timings(data["timings"]),
        }
        _prayer_cache[key] = result
        if len(_prayer_cache) > 30:
            _prayer_cache.pop(next(iter(_prayer_cache)))
        return result
    except Exception as exc:
        logger.warning("Aladhan unavailable, using fallback: %s", exc)
        fallback_result = {
            **base,
            "source": "kemenag-local",
            "hijri": _gregorian_to_hijri(target),
            "timings": _build_timings(FALLBACK_TIMINGS),
        }
        _prayer_cache[key] = fallback_result
        return fallback_result


@api_router.post("/contact", response_model=ContactMessage, response_model_by_alias=False, status_code=201)
async def create_contact(payload: ContactCreate):
    message = ContactMessage(**payload.model_dump())
    result = await db.contact_messages.insert_one(message.to_mongo())
    message.id = str(result.inserted_id)
    return message


@api_router.get("/contact", response_model=List[ContactMessage], response_model_by_alias=False)
async def list_contacts(admin: dict = Depends(get_current_admin), limit: int = Query(default=200, le=500)):
    docs = await db.contact_messages.find().sort("created_at", -1).to_list(limit)
    return [ContactMessage.from_mongo(doc) for doc in docs]


# ---------------- Auth (Standard JWT + Standard Google OAuth 2.0) ----------------
@api_router.post("/auth/login")
async def login(payload: LoginRequest):
    email = payload.email.strip().lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Email atau kata sandi salah.")
    token = create_access_token(str(user["_id"]), email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"email": user["email"], "name": user.get("name", "Admin"), "role": user.get("role", "admin")},
    }


@api_router.get("/auth/me")
async def me(admin: dict = Depends(get_current_admin)):
    return {
        "email": admin["email"],
        "name": admin.get("name", "Admin"),
        "role": admin.get("role", "admin"),
        "picture": admin.get("picture"),
        "provider": admin.get("auth_provider", "password"),
    }


@api_router.post("/auth/google")
async def google_login_standard(payload: GoogleAuthRequest, response: Response):
    """Verify a standard Google Identity Services ID token (or OAuth2 access_token) directly with Google."""
    if not payload.credential and not payload.access_token:
        raise HTTPException(status_code=400, detail="Token Google tidak ditemukan.")

    data = {}
    try:
        async with httpx.AsyncClient(timeout=12) as http:
            if payload.credential:
                r = await http.get(
                    "https://oauth2.googleapis.com/tokeninfo",
                    params={"id_token": payload.credential},
                )
                r.raise_for_status()
                data = r.json()
                if GOOGLE_CLIENT_ID and data.get("aud") != GOOGLE_CLIENT_ID:
                    raise HTTPException(status_code=401, detail="Google Client ID tidak sesuai.")
            elif payload.access_token:
                r = await http.get(
                    "https://www.googleapis.com/oauth2/v3/userinfo",
                    headers={"Authorization": f"Bearer {payload.access_token}"},
                )
                r.raise_for_status()
                data = r.json()
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Google OAuth verification failed: %s", exc)
        raise HTTPException(status_code=401, detail="Verifikasi Google gagal. Silakan coba lagi.")

    email = (data.get("email") or "").strip().lower()
    if not email or email not in ALLOWED_ADMIN_EMAILS:
        raise HTTPException(status_code=403, detail="Akun Google ini tidak memiliki akses admin.")

    name = data.get("name") or "Admin"
    picture = data.get("picture")
    session_token = secrets.token_urlsafe(32)

    await db.users.update_one(
        {"email": email},
        {
            "$set": {"email": email, "name": name, "role": "admin", "auth_provider": "google", "picture": picture},
            "$setOnInsert": {"created_at": datetime.now(timezone.utc)},
        },
        upsert=True,
    )
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.update_one(
        {"session_token": session_token},
        {"$set": {"session_token": session_token, "email": email, "expires_at": expires_at, "created_at": datetime.now(timezone.utc)}},
        upsert=True,
    )
    response.set_cookie("session_token", session_token, httponly=True, secure=True, samesite="lax", max_age=7 * 24 * 3600, path="/")
    return {
        "access_token": session_token,
        "session_token": session_token,
        "user": {"email": email, "name": name, "role": "admin", "picture": picture, "provider": "google"},
    }


@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    token = None
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        token = auth[7:]
    if not token:
        token = request.cookies.get("session_token")
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie("session_token", path="/")
    return {"ok": True}


# ---------------- Admin: contacts ----------------
@api_router.patch("/admin/contacts/{item_id}", response_model=ContactMessage, response_model_by_alias=False)
async def update_contact_read(item_id: str, payload: ReadUpdate, admin: dict = Depends(get_current_admin)):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="ID tidak valid")
    result = await db.contact_messages.find_one_and_update(
        {"_id": ObjectId(item_id)}, {"$set": {"read": payload.read}}, return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Pesan tidak ditemukan")
    return ContactMessage.from_mongo(result)


@api_router.delete("/admin/contacts/{item_id}")
async def delete_contact(item_id: str, admin: dict = Depends(get_current_admin)):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="ID tidak valid")
    result = await db.contact_messages.delete_one({"_id": ObjectId(item_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Pesan tidak ditemukan")
    return {"ok": True}


# ---------------- Agenda ----------------
@api_router.get("/agenda", response_model=List[AgendaItem], response_model_by_alias=False)
async def list_agenda():
    docs = await db.agenda_items.find().sort([("category", 1), ("order", 1)]).to_list(200)
    return [AgendaItem.from_mongo(doc) for doc in docs]


@api_router.post("/agenda", response_model=AgendaItem, response_model_by_alias=False, status_code=201)
async def create_agenda(payload: AgendaCreate, admin: dict = Depends(get_current_admin)):
    item = AgendaItem(**payload.model_dump())
    result = await db.agenda_items.insert_one(item.to_mongo())
    item.id = str(result.inserted_id)
    return item


@api_router.put("/agenda/{item_id}", response_model=AgendaItem, response_model_by_alias=False)
async def update_agenda(item_id: str, payload: AgendaCreate, admin: dict = Depends(get_current_admin)):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="ID tidak valid")
    result = await db.agenda_items.find_one_and_update(
        {"_id": ObjectId(item_id)}, {"$set": payload.model_dump()}, return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Agenda tidak ditemukan")
    return AgendaItem.from_mongo(result)


@api_router.delete("/agenda/{item_id}")
async def delete_agenda(item_id: str, admin: dict = Depends(get_current_admin)):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="ID tidak valid")
    result = await db.agenda_items.delete_one({"_id": ObjectId(item_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Agenda tidak ditemukan")
    return {"ok": True}


# ---------------- Specific Donation Projects ----------------
@api_router.get("/donation-projects", response_model=List[DonationProject], response_model_by_alias=False)
async def list_donation_projects():
    docs = await db.donation_projects.find().sort("order", 1).to_list(100)
    return [DonationProject.from_mongo(doc) for doc in docs]


@api_router.post("/donation-projects", response_model=DonationProject, response_model_by_alias=False, status_code=201)
async def create_donation_project(payload: DonationProjectCreate, admin: dict = Depends(get_current_admin)):
    item = DonationProject(**payload.model_dump())
    result = await db.donation_projects.insert_one(item.to_mongo())
    item.id = str(result.inserted_id)
    return item


@api_router.put("/donation-projects/{item_id}", response_model=DonationProject, response_model_by_alias=False)
async def update_donation_project(item_id: str, payload: DonationProjectCreate, admin: dict = Depends(get_current_admin)):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="ID tidak valid")
    result = await db.donation_projects.find_one_and_update(
        {"_id": ObjectId(item_id)}, {"$set": payload.model_dump()}, return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Program donasi tidak ditemukan")
    return DonationProject.from_mongo(result)


@api_router.delete("/donation-projects/{item_id}")
async def delete_donation_project(item_id: str, admin: dict = Depends(get_current_admin)):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="ID tidak valid")
    result = await db.donation_projects.delete_one({"_id": ObjectId(item_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Program donasi tidak ditemukan")
    return {"ok": True}


# ---------------- News / Press Coverage ----------------
OUTLET_DOMAIN_MAP = {
    "republika.co.id": "Republika",
    "ameera.republika.co.id": "Republika",
    "ruzka.republika.co.id": "Ruzka Republika",
    "ruzkaindonesia.id": "Ruzka Indonesia",
    "ruzka.indonesia.id": "Ruzka Indonesia",
    "inilah.com": "Mozaik Inilah.com",
    "mozaik.inilah.com": "Mozaik Inilah.com",
    "bpkh.go.id": "BPKH RI",
    "dmi.or.id": "Dewan Masjid Indonesia (DMI)",
    "dtpeduli.org": "DT Peduli",
    "detik.com": "Detik.com",
    "kompas.com": "Kompas.com",
    "antaranews.com": "ANTARA News",
    "bali.antaranews.com": "ANTARA Bali",
    "tribunnews.com": "Tribunnews",
    "bali.tribunnews.com": "Tribun Bali",
    "nu.or.id": "NU Online",
    "liputan6.com": "Liputan6",
    "cnnindonesia.com": "CNN Indonesia",
    "tempo.co": "Tempo.co",
    "kemenag.go.id": "Kementerian Agama RI",
    "kitabisa.com": "Kitabisa",
}

KNOWN_NEWS_ARTICLES = {
    "https://ruzkaindonesia.id/peresmian-replika-sumur-zam-zam-dan-7-sumur-bor-di-bali": {
        "title": "Peresmian Replika Sumur Zam-Zam dan 7 Sumur Bor di Bali",
        "outlet": "Ruzka Indonesia",
        "date": "24 Oktober 2026",
        "category": "Wakaf & Manasik",
        "excerpt": "Dalam rangka memperingati Hari Santri Nasional 2026, sekaligus mendukung pengembangan fasilitas edukasi dan pembinaan calon jamaah Haji dan Umrah di Bali, dilaksanakan Peresmian Replika Sumur Zam-Zam dan 7 Sumur Bor untuk Jembrana yang berlokasi di Masjid Pantai Bali, Desa Cupel, Kec. Negara, Kabupaten Jembrana, Bali.",
        "image": "https://ruzkaindonesia.id/wp-content/uploads/2026/10/Screenshot_20261024_1328072-420x229.jpg",
        "order": 1,
    },
}


def _format_indonesian_date(raw_date: str) -> str:
    import re
    if not raw_date:
        now_wita = datetime.now(WITA)
        return f"{now_wita.day} {MONTHS_ID[now_wita.month - 1]} {now_wita.year}"
    raw_date = raw_date.strip()
    # Try ISO 8601 / YYYY-MM-DD
    m = re.search(r"(\d{4})[-/](\d{1,2})[-/](\d{1,2})", raw_date)
    if m:
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if 1 <= mo <= 12 and 1 <= d <= 31:
            return f"{d} {MONTHS_ID[mo - 1]} {y}"
    # Check if already contains an Indonesian month name
    for mo_name in MONTHS_ID:
        if mo_name.lower() in raw_date.lower():
            return raw_date[:60]
    now_wita = datetime.now(WITA)
    return f"{now_wita.day} {MONTHS_ID[now_wita.month - 1]} {now_wita.year}"


def _infer_news_category_and_image(title: str, excerpt: str, url: str, raw_cat: str = "") -> tuple[str, str]:
    blob = f"{title} {excerpt} {url} {raw_cat}".lower()
    if any(k in blob for k in ["sumur", "wakaf", "manasik", "zamzam", "zam-zam", "ka'bah", "kabah", "haji", "umrah"]):
        return "Wakaf & Manasik", "/images/bpkh-3.jpg"
    if any(k in blob for k in ["jusuf kalla", "dmi", "soft opening", "resmikan", "peresmian"]):
        return "Peresmian", "/images/dmi-3.jpg"
    if any(k in blob for k in ["bpkh", "kemaslahatan", "dana abadi"]):
        return "Kemaslahatan BPKH", "/images/dtp-2.jpg"
    if any(k in blob for k in ["ekonomi", "syariah", "halal", "umkm", "kuliner"]):
        return "Ekonomi Syariah", "/images/ruzka-1.jpg"
    if any(k in blob for k in ["pelabuhan", "pengambengan", "maritim", "eco", "pesisir", "nelayan", "pantai"]):
        return "Eco-Maritime Masjid", "/images/bpkh-2.jpg"
    if any(k in blob for k in ["dt peduli", "kolaborasi", "sinergi", "festival"]):
        return "Kolaborasi", "/images/dtp-1.jpg"
    return (raw_cat.strip()[:60] if raw_cat.strip() else "Liputan Media"), "/images/dtp-1.jpg"


def _extract_meta_tag(html_text: str, keys: list[str]) -> str:
    import html as html_lib
    import re
    for key in keys:
        patterns = [
            rf'<meta[^>]+(?:property|name|itemprop)\s*=\s*["\']{re.escape(key)}["\'][^>]+content\s*=\s*["\']([^"\']+)["\']',
            rf'<meta[^>]+content\s*=\s*["\']([^"\']+)["\'][^>]+(?:property|name|itemprop)\s*=\s*["\']{re.escape(key)}["\']',
        ]
        for pat in patterns:
            m = re.search(pat, html_text, flags=re.IGNORECASE)
            if m and m.group(1).strip():
                return html_lib.unescape(m.group(1).strip())
    return ""


async def extract_news_metadata(raw_url: str) -> dict:
    import html as html_lib
    import re
    from urllib.parse import urlparse, urljoin, quote

    url = raw_url.strip()
    if not re.match(r"^https?://", url, flags=re.IGNORECASE):
        url = "https://" + url

    clean_target = url.rstrip("/").lower()

    # 1. Check known news articles dictionary
    for known_url, meta in KNOWN_NEWS_ARTICLES.items():
        if clean_target == known_url.rstrip("/").lower() or clean_target.startswith(known_url.rstrip("/").lower()):
            res = dict(meta)
            res["url"] = url
            return res

    # 2. Check if URL matches any existing or seeded news article
    for seed in SEED_NEWS:
        if seed["url"].rstrip("/").lower() == clean_target:
            return dict(seed)

    parsed = urlparse(url)
    host = (parsed.hostname or "").lower().removeprefix("www.")
    outlet = OUTLET_DOMAIN_MAP.get(host)
    if not outlet:
        for dom, name in OUTLET_DOMAIN_MAP.items():
            if host.endswith(dom):
                outlet = name
                break
    if not outlet:
        outlet = host.split(".")[0].capitalize() if host else "Media Nasional"

    title = ""
    excerpt = ""
    raw_date = ""
    raw_cat = ""
    image = ""

    # 3. Try fetching the live article page
    try:
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
            ),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
            "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
        }
        html_text = ""
        try:
            async with httpx.AsyncClient(follow_redirects=True, timeout=10.0, verify=False, headers=headers) as http_client:
                resp = await http_client.get(url)
                if resp.status_code < 400 and resp.text:
                    html_text = resp.text
        except Exception as http_err:
            logger.info("httpx fetch failed for %s: %s", url, http_err)

        if not html_text:
            def _req_fetch():
                import requests
                r = requests.get(url, headers=headers, timeout=10, verify=False)
                return r.text if r.status_code < 400 else ""
            html_text = await asyncio.to_thread(_req_fetch)

        if html_text:
            # Parse JSON-LD scripts
            for ld_match in re.finditer(
                r'<script[^>]+type\s*=\s*["\']application/ld\+json["\'][^>]*>(.*?)</script>',
                html_text,
                flags=re.IGNORECASE | re.DOTALL,
            ):
                try:
                    ld_data = json.loads(ld_match.group(1).strip())
                    candidates = ld_data if isinstance(ld_data, list) else [ld_data]
                    for item in list(candidates):
                        if isinstance(item, dict) and "@graph" in item and isinstance(item["@graph"], list):
                            candidates.extend(item["@graph"])
                    for obj in candidates:
                        if not isinstance(obj, dict):
                            continue
                        if not title and isinstance(obj.get("headline"), str):
                            title = html_lib.unescape(obj["headline"].strip())
                        if not excerpt and isinstance(obj.get("description"), str):
                            excerpt = html_lib.unescape(obj["description"].strip())
                        if not raw_date:
                            raw_date = str(obj.get("datePublished") or obj.get("dateCreated") or "")
                        if not raw_cat and isinstance(obj.get("articleSection"), str):
                            raw_cat = obj["articleSection"]
                        pub = obj.get("publisher")
                        if isinstance(pub, dict) and isinstance(pub.get("name"), str) and host not in OUTLET_DOMAIN_MAP:
                            outlet = html_lib.unescape(pub["name"].strip())
                        img_val = obj.get("image") or obj.get("thumbnailUrl")
                        if not image and img_val:
                            if isinstance(img_val, str):
                                image = img_val
                            elif isinstance(img_val, list) and img_val:
                                first_img = img_val[0]
                                image = first_img.get("url", "") if isinstance(first_img, dict) else str(first_img)
                            elif isinstance(img_val, dict):
                                image = str(img_val.get("url") or "")
                except Exception:
                    pass

            # Parse OpenGraph & Meta tags
            if not title:
                title = _extract_meta_tag(html_text, ["og:title", "twitter:title", "title"])
            if not title:
                t_m = re.search(r"<h1[^>]*>(.*?)</h1>", html_text, flags=re.IGNORECASE | re.DOTALL) or re.search(
                    r"<title[^>]*>(.*?)</title>", html_text, flags=re.IGNORECASE | re.DOTALL
                )
                if t_m:
                    title = html_lib.unescape(re.sub(r"<[^>]+>", "", t_m.group(1)).strip())

            if not excerpt:
                excerpt = _extract_meta_tag(html_text, ["og:description", "twitter:description", "description"])
            if not excerpt:
                for p_m in re.finditer(r"<p[^>]*>(.*?)</p>", html_text, flags=re.IGNORECASE | re.DOTALL):
                    cleaned_p = html_lib.unescape(re.sub(r"<[^>]+>", " ", p_m.group(1)))
                    cleaned_p = re.sub(r"\s+", " ", cleaned_p).strip()
                    if len(cleaned_p) >= 65:
                        excerpt = cleaned_p[:320]
                        break

            site_name = _extract_meta_tag(html_text, ["og:site_name", "application-name"])
            if site_name and host not in OUTLET_DOMAIN_MAP:
                outlet = site_name

            if not raw_date:
                raw_date = _extract_meta_tag(
                    html_text,
                    [
                        "article:published_time",
                        "pubdate",
                        "publishdate",
                        "date",
                        "DC.date.issued",
                        "og:updated_time",
                    ],
                )
            if not raw_date:
                time_m = re.search(r'<time[^>]+datetime\s*=\s*["\']([^"\']+)["\']', html_text, flags=re.IGNORECASE)
                if time_m:
                    raw_date = time_m.group(1)

            if not raw_cat:
                raw_cat = _extract_meta_tag(html_text, ["article:section", "section", "category"])

            if not image:
                image = _extract_meta_tag(
                    html_text,
                    ["og:image", "og:image:secure_url", "og:image:url", "twitter:image", "twitter:image:src", "image", "thumbnail"],
                )

            # Look for link rel=image_src
            if not image:
                link_m = re.search(r'<link[^>]+rel\s*=\s*["\'](?:image_src|thumbnail)["\'][^>]+href\s*=\s*["\']([^"\']+)["\']', html_text, flags=re.IGNORECASE)
                if link_m:
                    image = link_m.group(1).strip()

            # Parse article body img tags (WordPress wp-post-image, uploads, figures)
            if not image:
                for img_m in re.finditer(r'<img[^>]+>', html_text, flags=re.IGNORECASE):
                    tag = img_m.group(0)
                    if any(bad in tag.lower() for bad in ["avatar", "icon", "logo", "gravatar", "emoji", "spinner"]):
                        continue
                    for attr in ["data-orig-file", "data-large-file", "data-src", "data-lazy-src", "src"]:
                        m_src = re.search(rf'{attr}\s*=\s*["\']([^"\']+)["\']', tag, flags=re.IGNORECASE)
                        if m_src:
                            candidate = m_src.group(1).strip()
                            if candidate and not candidate.startswith("data:") and ("wp-content/uploads" in candidate or "uploads" in candidate or re.search(r'\.(jpe?g|png|webp)', candidate, re.IGNORECASE)):
                                image = candidate
                                break
                    if image:
                        break

            # Try WordPress oEmbed endpoint if image or title still missing
            if not image or not title:
                try:
                    oembed_url = f"https://{parsed.netloc}/wp-json/oembed/1.0/embed?url={quote(url)}"
                    async with httpx.AsyncClient(timeout=5.0, verify=False) as http_client:
                        o_resp = await http_client.get(oembed_url)
                        if o_resp.status_code == 200:
                            odata = o_resp.json()
                            if not title and odata.get("title"):
                                title = str(odata["title"]).strip()
                            if not image and odata.get("thumbnail_url"):
                                image = str(odata["thumbnail_url"]).strip()
                            if not outlet and odata.get("provider_name") and host not in OUTLET_DOMAIN_MAP:
                                outlet = str(odata["provider_name"]).strip()
                except Exception:
                    pass

            if image and not image.startswith(("http://", "https://", "/")):
                image = urljoin(url, image)
    except Exception as exc:
        logger.info("Direct fetch of news URL %s fell back to URL parser: %s", url, exc)

    # 4. Clean title & fallback to URL slug if needed
    if title:
        title = re.sub(r"\s+(?:[-|–—]\s*[^-|–—]{2,35})$", "", title).strip()
    if not title or len(title) < 5:
        segments = [s for s in (parsed.path or "").split("/") if s and not s.isdigit() and s.lower() not in ["berita", "news", "read", "detail", "artikel", "publikasi", "siaran-pers", "kabar"]]
        slug = segments[-1] if segments else host
        slug = re.sub(r"\.(html?|php|aspx?)$", "", slug, flags=re.IGNORECASE)
        slug = re.sub(r"^(?:d-\d+|[a-z]*\d+[a-z0-9]*)-", "", slug, flags=re.IGNORECASE)
        words = [w for w in re.split(r"[-_]+", slug) if w]
        acronyms = {"bpkh", "dmi", "dt", "umkm", "ri", "nu", "bsi", "dkm", "tpq", "kbih", "jk"}
        conjunctions = {"dan", "di", "ke", "dari", "untuk", "yang", "pada", "atau", "dengan", "oleh"}
        formatted_words = []
        for i, w in enumerate(words):
            lw = w.lower()
            if lw in acronyms:
                formatted_words.append(lw.upper())
            elif i > 0 and lw in conjunctions:
                formatted_words.append(lw)
            else:
                formatted_words.append(lw.capitalize())
        title = " ".join(formatted_words) or f"Liputan {outlet} tentang Masjid Pantai Bali"

    if not raw_date:
        raw_date = parsed.path or ""
    date_str = _format_indonesian_date(raw_date)

    inferred_cat, fallback_img = _infer_news_category_and_image(title, excerpt, url, raw_cat)
    category = inferred_cat
    if not image:
        image = fallback_img

    if not excerpt or len(excerpt) < 15:
        excerpt = (
            f"Liputan {outlet} mengenai '{title}' terkait perkembangan pembangunan, ibadah, dan syiar dakwah "
            f"kawasan wisata religi Masjid Pantai Bali di Desa Cupel, Jembrana."
        )

    return {
        "title": title[:250],
        "outlet": outlet[:110],
        "date": date_str[:75],
        "category": category[:75],
        "excerpt": excerpt[:950],
        "url": url,
        "image": image[:550],
        "order": 1,
    }


@api_router.get("/news", response_model=List[NewsItem], response_model_by_alias=False)
async def list_news():
    docs = await db.news_items.find().sort([("order", 1), ("created_at", -1)]).to_list(100)
    return [NewsItem.from_mongo(doc) for doc in docs]


@api_router.post("/news/extract")
async def extract_news(payload: NewsExtractRequest, admin: dict = Depends(get_current_admin)):
    return await extract_news_metadata(payload.url)


@api_router.post("/news", response_model=NewsItem, response_model_by_alias=False, status_code=201)
async def create_news(payload: NewsCreate, admin: dict = Depends(get_current_admin)):
    data = payload.model_dump()
    if not data.get("title") or not data.get("outlet") or not data.get("excerpt") or not data.get("date"):
        extracted = await extract_news_metadata(payload.url)
        for field in ("title", "outlet", "date", "category", "excerpt", "image"):
            if not data.get(field):
                data[field] = extracted.get(field)
    if not data.get("category"):
        data["category"] = "Liputan Media"
    if not data.get("image"):
        data["image"] = "/images/dtp-1.jpg"

    # Make new posted item top featured (order = 1) by default as requested
    target_order = int(data.get("order") or 1)
    if target_order <= 1:
        await db.news_items.update_many({}, {"$inc": {"order": 1}})
        data["order"] = 1
    data["created_at"] = datetime.now(timezone.utc).isoformat()

    item = NewsItem(**data)
    result = await db.news_items.insert_one(item.to_mongo())
    item.id = str(result.inserted_id)
    return item


@api_router.put("/news/{item_id}", response_model=NewsItem, response_model_by_alias=False)
async def update_news(item_id: str, payload: NewsCreate, admin: dict = Depends(get_current_admin)):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="ID tidak valid")
    result = await db.news_items.find_one_and_update(
        {"_id": ObjectId(item_id)}, {"$set": payload.model_dump()}, return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Berita tidak ditemukan")
    return NewsItem.from_mongo(result)


@api_router.delete("/news/{item_id}")
async def delete_news(item_id: str, admin: dict = Depends(get_current_admin)):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="ID tidak valid")
    result = await db.news_items.delete_one({"_id": ObjectId(item_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Berita tidak ditemukan")
    return {"ok": True}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


SEED_AGENDA = [
    {"title": "Kajian Ba'da Subuh", "category": "rutin", "when": "Setiap hari · ba'da Subuh",
     "description": "Kajian tafsir & hadits singkat seusai sholat Subuh berjamaah, menghadap laut.", "order": 1, "highlights": []},
    {"title": "Kajian Ahad Pagi", "category": "rutin", "when": "Setiap Ahad · 06.30 WITA",
     "description": "Kajian umum untuk keluarga bersama penceramah tamu, terbuka bagi jamaah & wisatawan.", "order": 2, "highlights": []},
    {"title": "TPQ & Tahfidz Anak Pesisir", "category": "rutin", "when": "Senin–Jumat · 16.00 WITA",
     "description": "Belajar membaca Al-Qur'an dan hafalan Juz 30 untuk anak-anak Desa Cupel di aula masjid lama.", "order": 3, "highlights": []},
    {"title": "Majelis Sholawat Remaja", "category": "rutin", "when": "Malam Jumat · ba'da Isya",
     "description": "Pembacaan sholawat & maulid bersama Remaja Masjid Raudhatul Jannah.", "order": 4, "highlights": []},
    {"title": "Festival Budaya Masjid Pantai Bali", "category": "tahunan", "when": "Agustus (tanggal & bulan tentatif)",
     "description": "Perhelatan budaya pesisir tahunan yang mempererat silaturahmi dan menggerakkan ekonomi warga.",
     "order": 1,
     "highlights": ["Pawai obor bersholawat", "Balap jukung & perahu layar", "Bazar UMKM pesisir",
                    "Lomba adzan & tahfidz Juz 30", "Pengajian akbar", "Jalan sehat berhadiah"]},
    {"title": "Simulasi Manasik Haji Terpadu", "category": "tahunan", "when": "Menjelang musim haji (jadwal menyesuaikan)",
     "description": "Praktik manasik di miniatur Ka'bah, sa'i Shafa–Marwa, dan Jamarat untuk KBIH, sekolah, dan travel umrah.",
     "order": 2, "highlights": []},
]

SEED_DONATION_PROJECTS = [
    {
        "slug": "sedekahmasjidpantaibali",
        "title": "Selesaikan Pembangunan Masjid Pantai Bali",
        "category": "Pembangunan & Wakaf",
        "organizer": "Masjid Pantai Nusantara",
        "verified": True,
        "url": "https://kitabisa.com/campaign/sedekahmasjidpantaibali",
        "image": "/images/kitabisa-1.jpg",
        "summary": "Ikhtiar menuntaskan pembangunan menara, tata suara, pencahayaan, dan fasilitas pendukung Masjid Pantai Bali di bibir pantai Desa Cupel, Jembrana.",
        "story": (
            "Assalamualaikum Sahabat! Semoga teman-teman dalam keadaan sehat dan diberikan berkah yang melimpah dari Allah SWT.\n\n"
            "Masjid Pantai Bali di Kabupaten Jembrana merupakan salah satu tonggak dakwah di Pulau Dewata. Lokasi masjid persis berada di bibir pantai, "
            "membuat pemandangan sekitar begitu indah. Namun sayang, Masjid Pantai Bali saat ini belum sepenuhnya tuntas pembangunan. Ikhtiar terus dilakukan "
            "agar sarana ibadah serta dakwah ini dapat segera selesai.\n\n"
            "Ke depannya, Masjid Pantai Bali tak sebatas menjadi tempat sholat saja, tapi insyaAllah juga akan menjadi solusi atas berbagai permasalahan masyarakat sekitar. "
            "Mari Orang Baik, ambil bagian dalam gerakan kebaikan ini. Bismillah, yuk sedekah sekarang!"
        ),
        "collected": 9712222,
        "target": 150000000,
        "status_label": "Donasi Tersedia Rp 9.712.222 · Terbuka",
        "last_update": "Update 25 Juli 2026 · 3x Pencairan Dana",
        "highlights": [
            "Penyelesaian menara & fasad pesisir",
            "Instalasi tata suara (sound system) & pencahayaan",
            "Penyempurnaan sarana wudhu & fasilitas jamaah",
            "Pengembangan kawasan Bali Manasik Center",
        ],
        "order": 1,
    },
    {
        "slug": "dakwahpantaibali",
        "title": "Kuatkan DAKWAH di Pesisir BALI",
        "category": "Dakwah & Pemberdayaan Umat",
        "organizer": "Masjid Pantai Nusantara",
        "verified": True,
        "url": "https://kitabisa.com/campaign/dakwahpantaibali",
        "image": "/images/dmi-3.jpg",
        "summary": "Gerakan penguatan dakwah Islam di pesisir Jembrana melalui kajian keagamaan, pemberdayaan UMKM warga sekitar, dan penyelenggaraan Festival Pantai Bali.",
        "story": (
            "Assalamualaikum #OrangBaik!\n\n"
            "Masjid Pantai Bali merupakan salah satu pusat dakwah di Pulau Dewata, khususnya di wilayah Jembrana. Gaung dakwah Islam kami ikhtiarkan, "
            "tak sebatas melalui agenda keagamaan, tapi juga dikemas dengan berbagai kegiatan, mulai dari pemberdayaan UMKM hingga penyelenggaraan "
            "Festival Pantai Bali yang rutin terselenggara setahun sekali.\n\n"
            "Ikhtiar menguatkan dakwah di Pesisir Bali terus kami lakukan. Melalui ajakan kebaikan ini, kami dari Masjid Pantai Bali mengajak Orang Baik "
            "untuk ambil bagian dalam penguatan dakwah yang akan kami kemas dengan berbagai kegiatan berbasis masjid. Mari bergerak bersama: "
            "Makmur masjidnya, berdaya jamaah dan warga sekitarnya!"
        ),
        "collected": 12450000,
        "target": 50000000,
        "status_label": "Program Berkelanjutan · Aktif",
        "last_update": "Kampanye Resmi Masjid Pantai Nusantara",
        "highlights": [
            "Pemberdayaan UMKM & ekonomi warga pesisir",
            "Penyelenggaraan Festival Pantai Bali tahunan",
            "Kajian keagamaan, TPQ & literasi Al-Qur'an",
            "Kegiatan sosial & kolaborasi berbasis masjid",
        ],
        "order": 2,
    },
]

SEED_NEWS = [
    {
        "title": "Hari Santri 2026, Gerakan Wakaf Hadirkan 7 Sumur Bor & Replika Sumur Zamzam di Masjid Pantai Bali",
        "outlet": "Mozaik Inilah.com",
        "date": "25 Oktober 2026",
        "category": "Wakaf & Manasik",
        "excerpt": "Tujuh sumur bor dan replika Sumur Zamzam diresmikan di Bali Manasik Center Masjid Pantai Bali pada rangkaian Hari Santri 2026 untuk memperkuat edukasi ibadah haji sekaligus penyediaan air bersih warga lintas agama.",
        "url": "https://mozaik.inilah.com/news/hari-santri-2026-gerakan-wakaf-hadirkan-7-sumur-bor-untuk-warga-bali",
        "image": "/images/bpkh-3.jpg",
        "order": 1,
    },
    {
        "title": "Pelabuhan Internasional Pengambengan Diresmikan, Masjid Pantai Bali Punya Prospek Baru Eco-Maritime",
        "outlet": "Mozaik Inilah.com",
        "date": "30 September 2026",
        "category": "Eco-Maritime Masjid",
        "excerpt": "Pengembangan Pelabuhan Perikanan Internasional Pengambengan memperkuat posisi strategis Masjid Pantai Bali sebagai destinasi wisata religi, pusat manasik haji, dan persinggahan wisatawan mancanegara.",
        "url": "https://mozaik.inilah.com/news/pelabuhan-internasional-pengambengan-diresmikan-masjid-pantai-bali-punya-prospek-baru",
        "image": "/images/bpkh-2.jpg",
        "order": 2,
    },
    {
        "title": "Masjid Pantai Jembrana Dikembangkan Jadi Pusat Wisata Halal dan Ekonomi Syariah",
        "outlet": "Republika",
        "date": "26 Agustus 2026",
        "category": "Ekonomi Syariah",
        "excerpt": "Kolaborasi bersama BPKH dan pelaku ekosistem haji-umrah mengarahkan kawasan Masjid Pantai Bali sebagai titik temu ibadah, kuliner halal, produk UMKM Jembrana, dan wisata ramah Muslim.",
        "url": "https://ameera.republika.co.id/berita/tkd07o451/masjid-pantai-jembrana-dikembangkan-jadi-pusat-wisata-halal-dan-ekonomi-syariah",
        "image": "/images/ruzka-1.jpg",
        "order": 3,
    },
    {
        "title": "Ketua Umum DMI Jusuf Kalla Resmikan Soft Opening Wisata Religi Masjid Pantai Bali",
        "outlet": "Dewan Masjid Indonesia (DMI)",
        "date": "9 Februari 2026",
        "category": "Peresmian",
        "excerpt": "Ketua Umum DMI M. Jusuf Kalla meresmikan soft opening Wisata Religi Masjid Pantai Bali dan Bali Manasik Center yang lahir dari kolaborasi pentahelix, dimeriahkan Parade Perahu Layar nelayan Cupel.",
        "url": "https://dmi.or.id/ketua-umum-dmi-jusuf-kalla-resmikan-soft-opening-wisata-religi-masjid-pantai-bali/",
        "image": "/images/dmi-3.jpg",
        "order": 4,
    },
    {
        "title": "Hadirkan Miniatur Tanah Suci, BPKH Resmikan Masjid Pantai Bali Jadi Ikon Wisata Religi Baru",
        "outlet": "BPKH RI",
        "date": "7 Februari 2026",
        "category": "Kemaslahatan BPKH",
        "excerpt": "Melalui Program Kemaslahatan dari pengembangan Dana Abadi Umat (DAU), BPKH meresmikan finishing pembangunan Masjid Raudhatul Jannah beserta sarana manasik haji terpadu di tepi Selat Bali.",
        "url": "https://bpkh.go.id/publikasi/siaran-pers/hadirkan-miniatur-tanah-suci-bpkh-resmikan-masjid-pantai-bali-jadi-ikon-wisata-religi-baru",
        "image": "/images/dtp-2.jpg",
        "order": 5,
    },
    {
        "title": "Perkuat Wisata Religi, BPKH dan DT Peduli Resmikan Masjid Pantai Bali",
        "outlet": "DT Peduli",
        "date": "9 Februari 2026",
        "category": "Kolaborasi",
        "excerpt": "DT Peduli sebagai Mitra Kemaslahatan BPKH mengapresiasi kelengkapan fasilitas manasik haji terpadu di lahan 40 are dan konsep Smart Masjid 5E (Edukasi, Ekonomi, Ekologi, Empati, Entertain).",
        "url": "https://dtpeduli.org/berita/kabar/perkuat-wisata-religi-bpkh-dan-dt-peduli-resmikan-masjid-pantai-bali",
        "image": "/images/dtp-1.jpg",
        "order": 6,
    },
]


async def seed_admin():
    admin_emails = [
        ADMIN_EMAIL,
        "admin@masjidpantaibali.id",
        "admin@masjidpantaibali.com",
    ]
    for email in set(admin_emails):
        existing = await db.users.find_one({"email": email})
        if existing is None:
            await db.users.insert_one({
                "email": email, "password_hash": hash_password(ADMIN_PASSWORD),
                "name": "Pengurus DKM", "role": "admin", "created_at": datetime.now(timezone.utc),
            })
            logger.info("Admin account seeded: %s", email)
        elif not verify_password(ADMIN_PASSWORD, existing.get("password_hash", "")):
            await db.users.update_one({"email": email}, {"$set": {"password_hash": hash_password(ADMIN_PASSWORD)}})
            logger.info("Admin password updated for %s", email)


async def seed_agenda():
    if await db.agenda_items.count_documents({}) == 0:
        await db.agenda_items.insert_many([dict(item) for item in SEED_AGENDA])
        logger.info("Agenda seeded with %d items", len(SEED_AGENDA))


async def seed_donation_projects():
    if await db.donation_projects.count_documents({}) == 0:
        await db.donation_projects.insert_many([dict(item) for item in SEED_DONATION_PROJECTS])
        logger.info("Donation projects seeded with %d items", len(SEED_DONATION_PROJECTS))


async def seed_news():
    if await db.news_items.count_documents({}) == 0:
        await db.news_items.insert_many([dict(item) for item in SEED_NEWS])
        logger.info("News items seeded with %d items", len(SEED_NEWS))


@app.on_event("startup")
async def on_startup():
    global client, db
    if mongo_url:
        try:
            test_client = AsyncIOMotorClient(mongo_url, serverSelectionTimeoutMS=2500)
            await test_client.admin.command("ping")
            client = test_client
            db = client[db_name]
            logger.info("Connected to MongoDB at %s (db=%s)", mongo_url, db_name)
        except Exception as exc:
            logger.warning("MongoDB unreachable (%s), using persistent local JSON store at %s", exc, LOCAL_DB_FILE)
            client = None
            db = LocalJsonDatabase(LOCAL_DB_FILE)
    else:
        logger.info("MONGO_URL not set, using persistent local JSON store at %s", LOCAL_DB_FILE)
        db = LocalJsonDatabase(LOCAL_DB_FILE)

    try:
        await db.users.create_index("email", unique=True)
        await db.user_sessions.create_index("session_token", unique=True)
        await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)
    except Exception as exc:
        logger.warning("Index creation skipped: %s", exc)
    await seed_admin()
    await seed_agenda()
    await seed_donation_projects()
    await seed_news()


@app.on_event("shutdown")
async def shutdown_db_client():
    if client is not None:
        client.close()


FRONTEND_BUILD_DIR = ROOT_DIR.parent / "frontend" / "build"
if FRONTEND_BUILD_DIR.exists():
    from fastapi.responses import FileResponse
    from fastapi.staticfiles import StaticFiles

    static_dir = FRONTEND_BUILD_DIR / "static"
    images_dir = FRONTEND_BUILD_DIR / "images"
    if static_dir.exists():
        app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")
    if images_dir.exists():
        app.mount("/images", StaticFiles(directory=str(images_dir)), name="images")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        candidate = (FRONTEND_BUILD_DIR / full_path).resolve()
        if full_path and candidate.is_file() and str(candidate).startswith(str(FRONTEND_BUILD_DIR.resolve())):
            return FileResponse(str(candidate))
        index_file = FRONTEND_BUILD_DIR / "index.html"
        if index_file.exists():
            return FileResponse(str(index_file))
        raise HTTPException(status_code=404, detail="Not Found")

