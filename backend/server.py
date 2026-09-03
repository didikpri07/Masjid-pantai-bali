from fastapi import FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, ConfigDict, BeforeValidator
from typing import List, Optional, Annotated
from datetime import datetime, timezone, date
from zoneinfo import ZoneInfo
from pathlib import Path
import os
import logging
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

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
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ContactCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    contact: str = Field(min_length=5, max_length=120)
    subject: str = Field(min_length=2, max_length=120)
    message: str = Field(min_length=10, max_length=2000)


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
async def list_contacts(limit: int = Query(default=50, le=200)):
    docs = await db.contact_messages.find().sort("created_at", -1).to_list(limit)
    return [ContactMessage.from_mongo(doc) for doc in docs]


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
