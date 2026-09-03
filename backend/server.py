from fastapi import FastAPI, APIRouter, HTTPException, Query, Request, Depends, status
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
from pydantic import BaseModel, Field, ConfigDict, BeforeValidator
from typing import List, Optional, Annotated
from datetime import datetime, timezone, date, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
import os
import logging
import httpx
import bcrypt
import jwt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ---------------- Auth config ----------------
JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = 60 * 12
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@example.com").lower()
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "admin123")


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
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
    auth = request.headers.get("Authorization", "")
    token = auth[7:] if auth.startswith("Bearer ") else None
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sesi tidak ditemukan. Silakan login.")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Token tidak valid")
        sub = payload.get("sub", "")
        if not ObjectId.is_valid(sub):
            raise HTTPException(status_code=401, detail="Token tidak valid")
        user = await db.users.find_one({"_id": ObjectId(sub)})
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Sesi telah berakhir. Silakan login kembali.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token tidak valid")
    if not user or user.get("role") != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Akses ditolak")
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


@api_router.get("/")
async def root():
    return {"message": "Masjid Pantai Bali API"}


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
        async with httpx.AsyncClient(timeout=10, follow_redirects=True) as http:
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
        return {**base, "source": "fallback", "hijri": None, "timings": _build_timings(FALLBACK_TIMINGS)}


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


# ---------------- Auth ----------------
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
    return {"email": admin["email"], "name": admin.get("name", "Admin"), "role": admin.get("role", "admin")}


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


async def seed_admin():
    existing = await db.users.find_one({"email": ADMIN_EMAIL})
    if existing is None:
        await db.users.insert_one({
            "email": ADMIN_EMAIL, "password_hash": hash_password(ADMIN_PASSWORD),
            "name": "Pengurus DKM", "role": "admin", "created_at": datetime.now(timezone.utc),
        })
        logger.info("Admin account seeded: %s", ADMIN_EMAIL)
    elif not verify_password(ADMIN_PASSWORD, existing.get("password_hash", "")):
        await db.users.update_one({"email": ADMIN_EMAIL}, {"$set": {"password_hash": hash_password(ADMIN_PASSWORD)}})
        logger.info("Admin password updated for %s", ADMIN_EMAIL)


async def seed_agenda():
    if await db.agenda_items.count_documents({}) == 0:
        await db.agenda_items.insert_many([dict(item) for item in SEED_AGENDA])
        logger.info("Agenda seeded with %d items", len(SEED_AGENDA))


@app.on_event("startup")
async def on_startup():
    try:
        await db.users.create_index("email", unique=True)
    except Exception as exc:
        logger.warning("Index creation skipped: %s", exc)
    await seed_admin()
    await seed_agenda()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
