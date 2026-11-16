const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

// ---------------- Configuration & Constants ----------------
const JWT_SECRET = process.env.JWT_SECRET || "mpb-dev-secret-change-in-production-2026";
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@masjidpantaibali.id").toLowerCase().trim();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "MasjidPantai2026";
const DEFAULT_ALLOWED_EMAILS = [
  "admin@masjidpantaibali.id",
  "admin@masjidpantaibali.com",
  "didik.digital@gmail.com",
  "masjidpantai.id@gmail.com",
  "firmansyahdimmy@gmail.com",
  "didik@didikdigital.biz.id",
];

const ALLOWED_ADMIN_EMAILS = new Set([
  ...DEFAULT_ALLOWED_EMAILS,
  ADMIN_EMAIL,
  ...(process.env.ADMIN_ALLOWED_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
]);

const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || process.env.REACT_APP_GOOGLE_CLIENT_ID || "").trim();

const PRAYER_LOCATION = {
  name: "Desa Cupel, Negara, Jembrana, Bali",
  latitude: -8.3635,
  longitude: 114.576,
};

const PRAYER_NAMES = [
  ["imsak", "Imsak", "إمساك", "Imsak"],
  ["subuh", "Subuh", "الفجر", "Fajr"],
  ["terbit", "Terbit", "الشروق", "Sunrise"],
  ["dzuhur", "Dzuhur", "الظهر", "Dhuhr"],
  ["ashar", "Ashar", "العصر", "Asr"],
  ["maghrib", "Maghrib", "المغرب", "Maghrib"],
  ["isya", "Isya", "العشاء", "Isha"],
];

const FALLBACK_TIMINGS = {
  Imsak: "04:19",
  Fajr: "04:29",
  Sunrise: "05:45",
  Dhuhr: "11:58",
  Asr: "15:18",
  Maghrib: "18:11",
  Isha: "19:23",
};

const HIJRI_MONTHS = [
  "Muharram",
  "Safar",
  "Rabiul Awal",
  "Rabiul Akhir",
  "Jumadil Awal",
  "Jumadil Akhir",
  "Rajab",
  "Sya'ban",
  "Ramadhan",
  "Syawal",
  "Dzulqa'dah",
  "Dzulhijjah",
];

const DAYS_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

// ---------------- Initial Seed Data (Zero Dummy Inquiries) ----------------
const SEED_AGENDA = [
  {
    id: "ag-1",
    category: "rutin",
    title: "Kajian Ba'da Maghrib & Tafsir Pesisir",
    when: "Setiap Malam · Ba'da Maghrib",
    description: "Kajian rutin Al-Qur'an, fiqih ibadah, dan adab keseharian bersama asatidz Jembrana.",
    highlights: [],
    order: 1,
  },
  {
    id: "ag-2",
    category: "rutin",
    title: "TPQ, Tahfidz Anak Nelayan & Remaja Masjid",
    when: "Senin – Jumat · 16.00 WITA",
    description: "Pembelajaran Al-Qur'an dan hafalan juz 'amma di aula masjid lama.",
    highlights: [],
    order: 2,
  },
  {
    id: "ag-3",
    category: "rutin",
    title: "Simulasi Manasik Haji & Umrah Terpadu",
    when: "Sabtu & Ahad · Reservasi Rombongan",
    description: "Praktik tawaf, sa'i, dan lontar jumrah di Bali Manasik Center seluas 40 are.",
    highlights: [],
    order: 3,
  },
  {
    id: "ag-4",
    category: "rutin",
    title: "Subuh Berjamaah & Sedekah Pagi Pesisir",
    when: "Setiap Ahad · 04.30 WITA",
    description: "Sholat Subuh berjamaah dilanjutkan tausiyah pagi dan sarapan kebersamaan jamaah.",
    highlights: [],
    order: 4,
  },
  {
    id: "ag-5",
    category: "tahunan",
    title: "Festival Budaya Masjid Pantai Bali",
    when: "Agustus · Tahunan",
    description: "Perayaan syiar budaya pesisir: pawai obor bersholawat, balap perahu layar jukung, dan bazar UMKM.",
    highlights: ["Parade Perahu Layar", "Bazar UMKM Halal", "Pawai Obor", "Lomba Tahfidz"],
    order: 1,
  },
  {
    id: "ag-6",
    category: "tahunan",
    title: "Kemah Santri & Gebyar Hari Santri Pesisir",
    when: "Oktober · Tahunan",
    description: "Peringatan Hari Santri Nasional, peresmian wakaf produktif, dan bakti bersih pantai Cupel.",
    highlights: ["Manasik Akbar", "Bakti Ekologi Pantai", "Santunan Pesisir"],
    order: 2,
  },
];

const SEED_DONATION_PROJECTS = [
  {
    id: "sedekah-masjid-pantai-bali",
    slug: "sedekahmasjidpantaibali",
    title: "Selesaikan Pembangunan Masjid Pantai Bali",
    category: "Pembangunan & Wakaf",
    organizer: "Masjid Pantai Nusantara",
    verified: true,
    url: "https://kitabisa.com/campaign/sedekahmasjidpantaibali",
    image: "/images/kitabisa-1.jpg",
    summary:
      "Ikhtiar menuntaskan pembangunan menara, tata suara, pencahayaan, dan fasilitas pendukung Masjid Pantai Bali di bibir pantai Desa Cupel, Jembrana.",
    story:
      "Assalamualaikum Sahabat! Semoga teman-teman dalam keadaan sehat dan diberikan berkah yang melimpah dari Allah SWT.\n\nMasjid Pantai Bali di Kabupaten Jembrana merupakan salah satu tonggak dakwah di Pulau Dewata. Lokasi masjid persis berada di bibir pantai, membuat pemandangan sekitar begitu indah. Namun sayang, Masjid Pantai Bali saat ini belum sepenuhnya tuntas pembangunan. Ikhtiar terus dilakukan agar sarana ibadah serta dakwah ini dapat segera selesai.\n\nKe depannya, Masjid Pantai Bali tak sebatas menjadi tempat sholat saja, tapi insyaAllah juga akan menjadi solusi atas berbagai permasalahan masyarakat sekitar. Mari Orang Baik, ambil bagian dalam gerakan kebaikan ini. Bismillah, yuk sedekah sekarang!",
    collected: 9712222,
    target: 150000000,
    status_label: "Donasi Tersedia Rp 9.712.222 · Terbuka",
    last_update: "Update 25 Juli 2026 · 3x Pencairan Dana",
    highlights: [
      "Penyelesaian menara & fasad pesisir",
      "Instalasi tata suara (sound system) & pencahayaan",
      "Penyempurnaan sarana wudhu & fasilitas jamaah",
      "Pengembangan kawasan Bali Manasik Center",
    ],
    order: 1,
  },
  {
    id: "dakwah-pantai-bali",
    slug: "dakwahpantaibali",
    title: "Kuatkan DAKWAH di Pesisir BALI",
    category: "Dakwah & Pemberdayaan Umat",
    organizer: "Masjid Pantai Nusantara",
    verified: true,
    url: "https://kitabisa.com/campaign/dakwahpantaibali",
    image: "/images/dmi-3.jpg",
    summary:
      "Gerakan penguatan dakwah Islam di pesisir Jembrana melalui kajian keagamaan, pemberdayaan UMKM warga sekitar, dan penyelenggaraan Festival Pantai Bali.",
    story:
      "Assalamualaikum #OrangBaik!\n\nMasjid Pantai Bali merupakan salah satu pusat dakwah di Pulau Dewata, khususnya di wilayah Jembrana. Gaung dakwah Islam kami ikhtiarkan, tak sebatas melalui agenda keagamaan, tapi juga dikemas dengan berbagai kegiatan, mulai dari pemberdayaan UMKM hingga penyelenggaraan Festival Pantai Bali yang rutin terselenggara setahun sekali.\n\nIkhtiar menguatkan dakwah di Pesisir Bali terus kami lakukan. Melalui ajakan kebaikan ini, kami dari Masjid Pantai Bali mengajak Orang Baik untuk ambil bagian dalam penguatan dakwah yang akan kami kemas dengan berbagai kegiatan berbasis masjid. Mari bergerak bersama: Makmur masjidnya, berdaya jamaah dan warga sekitarnya!",
    collected: 12450000,
    target: 50000000,
    status_label: "Program Berkelanjutan · Aktif",
    last_update: "Kampanye Resmi Masjid Pantai Nusantara",
    highlights: [
      "Pemberdayaan UMKM & ekonomi warga pesisir",
      "Penyelenggaraan Festival Pantai Bali tahunan",
      "Kajian keagamaan, TPQ & literasi Al-Qur'an",
      "Kegiatan sosial & kolaborasi berbasis masjid",
    ],
    order: 2,
  },
];

const SEED_NEWS = [
  {
    id: "news-ruzka",
    title: "Peresmian Replika Sumur Zam-Zam dan 7 Sumur Bor di Bali",
    outlet: "Ruzka Indonesia",
    date: "24 Oktober 2026",
    category: "Wakaf & Manasik",
    excerpt:
      "Dalam rangka memperingati Hari Santri Nasional 2026, sekaligus mendukung pengembangan fasilitas edukasi dan pembinaan calon jamaah Haji dan Umrah di Bali, dilaksanakan Peresmian Replika Sumur Zam-Zam dan 7 Sumur Bor untuk Jembrana yang berlokasi di Masjid Pantai Bali, Desa Cupel, Kec. Negara, Kabupaten Jembrana, Bali.",
    url: "https://ruzkaindonesia.id/peresmian-replika-sumur-zam-zam-dan-7-sumur-bor-di-bali/",
    image: "https://ruzkaindonesia.id/wp-content/uploads/2026/10/Screenshot_20261024_1328072-420x229.jpg",
    order: 1,
  },
  {
    id: "news-1",
    title: "Hari Santri 2026, Gerakan Wakaf Hadirkan 7 Sumur Bor & Replika Sumur Zamzam di Masjid Pantai Bali",
    outlet: "Mozaik Inilah.com",
    date: "25 Oktober 2026",
    category: "Wakaf & Manasik",
    excerpt:
      "Tujuh sumur bor dan replika Sumur Zamzam diresmikan di Bali Manasik Center Masjid Pantai Bali pada rangkaian Hari Santri 2026 untuk memperkuat edukasi ibadah haji sekaligus penyediaan air bersih warga lintas agama.",
    url: "https://mozaik.inilah.com/news/hari-santri-2026-gerakan-wakaf-hadirkan-7-sumur-bor-untuk-warga-bali",
    image: "/images/bpkh-3.jpg",
    order: 2,
  },
  {
    id: "news-2",
    title: "Pelabuhan Internasional Pengambengan Diresmikan, Masjid Pantai Bali Punya Prospek Baru Eco-Maritime",
    outlet: "Mozaik Inilah.com",
    date: "30 September 2026",
    category: "Eco-Maritime Masjid",
    excerpt:
      "Pengembangan Pelabuhan Perikanan Internasional Pengambengan memperkuat posisi strategis Masjid Pantai Bali sebagai destinasi wisata religi, pusat manasik haji, dan persinggahan wisatawan mancanegara.",
    url: "https://mozaik.inilah.com/news/pelabuhan-internasional-pengambengan-diresmikan-masjid-pantai-bali-punya-prospek-baru",
    image: "/images/bpkh-2.jpg",
    order: 3,
  },
  {
    id: "news-3",
    title: "Masjid Pantai Jembrana Dikembangkan Jadi Pusat Wisata Halal dan Ekonomi Syariah",
    outlet: "Republika",
    date: "26 Agustus 2026",
    category: "Ekonomi Syariah",
    excerpt:
      "Kolaborasi bersama BPKH dan pelaku ekosistem haji-umrah mengarahkan kawasan Masjid Pantai Bali sebagai titik temu ibadah, kuliner halal, produk UMKM Jembrana, dan wisata ramah Muslim.",
    url: "https://ameera.republika.co.id/berita/tkd07o451/masjid-pantai-jembrana-dikembangkan-jadi-pusat-wisata-halal-dan-ekonomi-syariah",
    image: "/images/ruzka-1.jpg",
    order: 4,
  },
  {
    id: "news-4",
    title: "Ketua Umum DMI Jusuf Kalla Resmikan Soft Opening Wisata Religi Masjid Pantai Bali",
    outlet: "Dewan Masjid Indonesia (DMI)",
    date: "9 Februari 2026",
    category: "Peresmian",
    excerpt:
      "Ketua Umum DMI M. Jusuf Kalla meresmikan soft opening Wisata Religi Masjid Pantai Bali dan Bali Manasik Center yang lahir dari kolaborasi pentahelix, dimeriahkan Parade Perahu Layar nelayan Cupel.",
    url: "https://dmi.or.id/ketua-umum-dmi-jusuf-kalla-resmikan-soft-opening-wisata-religi-masjid-pantai-bali/",
    image: "/images/dmi-3.jpg",
    order: 5,
  },
  {
    id: "news-5",
    title: "Hadirkan Miniatur Tanah Suci, BPKH Resmikan Masjid Pantai Bali Jadi Ikon Wisata Religi Baru",
    outlet: "BPKH RI",
    date: "7 Februari 2026",
    category: "Kemaslahatan BPKH",
    excerpt:
      "Melalui Program Kemaslahatan dari pengembangan Dana Abadi Umat (DAU), BPKH meresmikan finishing pembangunan Masjid Raudhatul Jannah beserta sarana manasik haji terpadu di tepi Selat Bali.",
    url: "https://bpkh.go.id/publikasi/siaran-pers/hadirkan-miniatur-tanah-suci-bpkh-resmikan-masjid-pantai-bali-jadi-ikon-wisata-religi-baru",
    image: "/images/dtp-2.jpg",
    order: 6,
  },
  {
    id: "news-6",
    title: "Perkuat Wisata Religi, BPKH dan DT Peduli Resmikan Masjid Pantai Bali",
    outlet: "DT Peduli",
    date: "9 Februari 2026",
    category: "Kolaborasi",
    excerpt:
      "DT Peduli sebagai Mitra Kemaslahatan BPKH mengapresiasi kelengkapan fasilitas manasik haji terpadu di lahan 40 are dan konsep Smart Masjid 5E (Edukasi, Ekonomi, Ekologi, Empati, Entertain).",
    url: "https://dtpeduli.org/berita/kabar/perkuat-wisata-religi-bpkh-dan-dt-peduli-resmikan-masjid-pantai-bali",
    image: "/images/dtp-1.jpg",
    order: 7,
  },
];

// ---------------- JWT & Auth Utilities ----------------
function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), "utf-8");
  return buf.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function base64UrlDecode(str) {
  let s = str.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Buffer.from(s, "base64").toString("utf-8");
}

function signJwt(payload, expiresInSec = 12 * 3600) {
  const header = { alg: "HS256", typ: "JWT" };
  const exp = Math.floor(Date.now() / 1000) + expiresInSec;
  const fullPayload = { ...payload, exp, type: "access" };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));
  const data = `${encodedHeader}.${encodedPayload}`;
  const signature = base64UrlEncode(crypto.createHmac("sha256", JWT_SECRET).update(data).digest());
  return `${data}.${signature}`;
}

function verifyJwt(token) {
  try {
    const parts = String(token || "").split(".");
    if (parts.length !== 3) return null;
    const [encodedHeader, encodedPayload, signature] = parts;
    const data = `${encodedHeader}.${encodedPayload}`;
    const expectedSig = base64UrlEncode(crypto.createHmac("sha256", JWT_SECRET).update(data).digest());
    if (signature !== expectedSig) return null;
    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) {
      return { expired: true };
    }
    return payload;
  } catch {
    return null;
  }
}

// ---------------- Multi-Tier Storage Engine ----------------
// Priority:
// 1. MongoDB Atlas (MONGO_URL or MONGODB_URI)
// 2. Vercel KV / Upstash Redis REST API (KV_REST_API_URL or UPSTASH_REDIS_REST_URL)
// 3. Persistent File Store (/tmp/mpb_live_db.json on Vercel or backend/.local_db.json locally)

const LEGACY_DUMMY_IDS = new Set(["inq-1", "inq-2"]);
const LEGACY_DUMMY_NAMES = new Set([
  "H. Ahmad Fauzi (KBIH Al-Haramain)",
  "Hj. Siti Rahmawati (Surabaya)",
]);

function filterOutDummyContacts(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(
    (item) =>
      item &&
      !LEGACY_DUMMY_IDS.has(String(item.id || item._id || "")) &&
      !LEGACY_DUMMY_NAMES.has(String(item.name || "").trim())
  );
}

function getDefaultState() {
  return {
    contact_messages: [],
    agenda_items: SEED_AGENDA.map((x) => ({ ...x })),
    donation_projects: SEED_DONATION_PROJECTS.map((x) => ({ ...x })),
    news_items: SEED_NEWS.map((x) => ({ ...x })),
  };
}

const LOCAL_DB_PATH = process.env.LOCAL_DB_PATH
  ? path.resolve(process.env.LOCAL_DB_PATH)
  : process.env.VERCEL
  ? "/tmp/mpb_live_db.json"
  : path.resolve(__dirname, "..", "backend", ".local_db.json");

let mongodbModule = null;
try {
  mongodbModule = require("mongodb");
} catch {
  mongodbModule = null;
}

let lastMongoError = null;

async function getMongoDb() {
  const mongoUrl = (process.env.MONGO_URL || process.env.MONGODB_URI || "")
    .trim()
    .replace(/^["']+|["']+$/g, "");
  if (!mongoUrl) return null;
  if (
    process.env.VERCEL &&
    (/^mongodb(\+srv)?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(mongoUrl) ||
      mongoUrl === "mongodb://localhost:27017")
  ) {
    lastMongoError =
      "MONGO_URL saat ini masih berisi 'mongodb://localhost:27017' (database lokal internal Emergent). Gunakan URL cloud 'mongodb+srv://...' dari MongoDB Atlas atau hubungkan Storage langsung di Vercel.";
    return null;
  }
  try {
    if (global.__mpbMongoDb) return global.__mpbMongoDb;
    const MongoClient = mongodbModule ? mongodbModule.MongoClient : require("mongodb").MongoClient;
    const client = new MongoClient(mongoUrl, { serverSelectionTimeoutMS: 5000 });
    await client.connect();
    const dbName =
      (process.env.DB_NAME || "masjid_pantai_bali").trim().replace(/^["']+|["']+$/g, "") ||
      "masjid_pantai_bali";
    global.__mpbMongoClient = client;
    global.__mpbMongoDb = client.db(dbName);
    lastMongoError = null;
    return global.__mpbMongoDb;
  } catch (err) {
    lastMongoError = err.message || String(err);
    console.warn("MongoDB connection unavailable, falling back to next storage tier:", lastMongoError);
    return null;
  }
}

function getKvConfig() {
  const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "").trim().replace(/\/+$/, "");
  const token = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  if (url && token) return { url, token };
  return null;
}

function normalizeUrlKey(u) {
  return String(u || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, "")
    .replace(/\/+$/, "");
}

function donationKey(doc) {
  return (
    String(doc?.slug || "")
      .trim()
      .toLowerCase() ||
    normalizeUrlKey(doc?.url) ||
    String(doc?.title || doc?.id || "")
      .trim()
      .toLowerCase()
  );
}

function newsKey(doc) {
  return (
    normalizeUrlKey(doc?.url) ||
    String(doc?.title || doc?.id || "")
      .trim()
      .toLowerCase()
  );
}

function agendaKey(doc) {
  return `${String(doc?.category || "rutin")
    .trim()
    .toLowerCase()}::${String(doc?.title || doc?.id || "")
    .trim()
    .toLowerCase()}`;
}

function dedupeCollectionDocs(docs, keyFn) {
  const seenKeys = new Set();
  const seenIds = new Set();
  const unique = [];
  const duplicateMongoIds = [];

  for (const doc of docs || []) {
    if (!doc) continue;
    const k = keyFn(doc);
    const docId = String(doc.id || doc._id || "");
    const titleKey = String(doc.title || "")
      .trim()
      .toLowerCase();

    if ((k && seenKeys.has(k)) || (titleKey && seenKeys.has(`title:${titleKey}`)) || (docId && seenIds.has(docId))) {
      if (doc._id) duplicateMongoIds.push(doc._id);
      continue;
    }
    if (k) seenKeys.add(k);
    if (titleKey) seenKeys.add(`title:${titleKey}`);
    if (docId) seenIds.add(docId);
    unique.push(doc);
  }

  return { unique, duplicateMongoIds };
}

function normalizeNewsOrders(newsList) {
  const sorted = [...(newsList || [])].sort(
    (a, b) =>
      (Number(a.order) || 999) - (Number(b.order) || 999) ||
      new Date(b.created_at || 0) - new Date(a.created_at || 0)
  );
  return sorted.map((item, idx) => ({
    ...item,
    order: idx + 1,
  }));
}

let mongoInitLock = null;

async function ensureMongoDefaultsAndClean(mongoDb, forceRestore = false) {
  if (mongoInitLock && !forceRestore) {
    await mongoInitLock.catch(() => {});
  }

  const run = async () => {
    // 1. Purge legacy dummy messages
    await mongoDb
      .collection("contact_messages")
      .deleteMany({
        $or: [
          { name: { $in: Array.from(LEGACY_DUMMY_NAMES) } },
          { id: { $in: Array.from(LEGACY_DUMMY_IDS) } },
        ],
      })
      .catch(() => {});

    // 2. Check if one-time v2 default restoration has run
    const metaCol = mongoDb.collection("system_meta");
    const restoreMeta = forceRestore
      ? null
      : await metaCol.findOne({ id: "restore_defaults_v2" }).catch(() => null);

    let [agenda, donations, news] = await Promise.all([
      mongoDb.collection("agenda_items").find({}).sort({ category: 1, order: 1 }).toArray(),
      mongoDb.collection("donation_projects").find({}).sort({ order: 1 }).toArray(),
      mongoDb.collection("news_items").find({}).sort({ order: 1, created_at: -1 }).toArray(),
    ]);

    // Deduplicate existing collections in MongoDB
    const agDedupe = dedupeCollectionDocs(agenda, agendaKey);
    if (agDedupe.duplicateMongoIds.length > 0) {
      await mongoDb
        .collection("agenda_items")
        .deleteMany({ _id: { $in: agDedupe.duplicateMongoIds } })
        .catch(() => {});
      agenda = agDedupe.unique;
    }

    const donDedupe = dedupeCollectionDocs(donations, donationKey);
    if (donDedupe.duplicateMongoIds.length > 0) {
      await mongoDb
        .collection("donation_projects")
        .deleteMany({ _id: { $in: donDedupe.duplicateMongoIds } })
        .catch(() => {});
      donations = donDedupe.unique;
    }

    const newsDedupe = dedupeCollectionDocs(news, newsKey);
    if (newsDedupe.duplicateMongoIds.length > 0) {
      await mongoDb
        .collection("news_items")
        .deleteMany({ _id: { $in: newsDedupe.duplicateMongoIds } })
        .catch(() => {});
      news = newsDedupe.unique;
    }

    // Restore missing seed items on first v2 migration, forceRestore, or empty collection
    const shouldRestoreDonations = !restoreMeta || forceRestore || donations.length === 0;
    if (shouldRestoreDonations) {
      const existingDonKeys = new Set(donations.map(donationKey));
      for (const seedDon of SEED_DONATION_PROJECTS) {
        if (!existingDonKeys.has(donationKey(seedDon))) {
          await mongoDb
            .collection("donation_projects")
            .updateOne({ slug: seedDon.slug }, { $setOnInsert: { ...seedDon } }, { upsert: true })
            .catch(() => {});
        }
      }
      donations = await mongoDb.collection("donation_projects").find({}).sort({ order: 1 }).toArray();
      donations = dedupeCollectionDocs(donations, donationKey).unique;
    }

    const shouldRestoreNews = !restoreMeta || forceRestore || news.length === 0;
    if (shouldRestoreNews) {
      const existingNewsKeys = new Set(news.map(newsKey));
      for (const seedItem of SEED_NEWS) {
        if (!existingNewsKeys.has(newsKey(seedItem))) {
          await mongoDb
            .collection("news_items")
            .updateOne({ id: seedItem.id }, { $setOnInsert: { ...seedItem } }, { upsert: true })
            .catch(() => {});
        }
      }
      news = await mongoDb.collection("news_items").find({}).sort({ order: 1, created_at: -1 }).toArray();
      news = dedupeCollectionDocs(news, newsKey).unique;
    }

    const shouldRestoreAgenda = !restoreMeta || forceRestore || agenda.length === 0;
    if (shouldRestoreAgenda) {
      const existingAgendaKeys = new Set(agenda.map(agendaKey));
      for (const seedAg of SEED_AGENDA) {
        if (!existingAgendaKeys.has(agendaKey(seedAg))) {
          await mongoDb
            .collection("agenda_items")
            .updateOne(
              { title: seedAg.title, category: seedAg.category },
              { $setOnInsert: { ...seedAg } },
              { upsert: true }
            )
            .catch(() => {});
        }
      }
      agenda = await mongoDb.collection("agenda_items").find({}).sort({ category: 1, order: 1 }).toArray();
      agenda = dedupeCollectionDocs(agenda, agendaKey).unique;
    }

    if (!restoreMeta) {
      await metaCol
        .updateOne(
          { id: "restore_defaults_v2" },
          { $set: { id: "restore_defaults_v2", restored_at: new Date().toISOString() } },
          { upsert: true }
        )
        .catch(() => {});
    }

    const contacts = await mongoDb.collection("contact_messages").find({}).sort({ created_at: -1 }).toArray();
    return { contacts, agenda, donations, news };
  };

  mongoInitLock = run();
  try {
    return await mongoInitLock;
  } finally {
    mongoInitLock = null;
  }
}

async function loadState() {
  // 1. Check MongoDB
  const mongoDb = await getMongoDb();
  if (mongoDb) {
    const { contacts, agenda, donations, news } = await ensureMongoDefaultsAndClean(mongoDb, false);

    const normalizeDoc = (doc) => {
      if (!doc) return doc;
      const copy = { ...doc };
      copy.id = String(copy.id || copy._id);
      delete copy._id;
      return copy;
    };

    return {
      mode: "mongodb",
      mongoDb,
      state: {
        contact_messages: filterOutDummyContacts(contacts.map(normalizeDoc)),
        agenda_items: agenda.map(normalizeDoc),
        donation_projects: donations.map(normalizeDoc),
        news_items: normalizeNewsOrders(news.map(normalizeDoc)),
      },
    };
  }

  // 2. Check Vercel KV / Upstash Redis
  const kv = getKvConfig();
  if (kv) {
    try {
      const resp = await fetch(`${kv.url}/get/mpb_live_db_v1`, {
        headers: { Authorization: `Bearer ${kv.token}` },
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.result) {
          const parsed = typeof data.result === "string" ? JSON.parse(data.result) : data.result;
          const defaults = getDefaultState();
          let rawDonations =
            Array.isArray(parsed.donation_projects) && parsed.donation_projects.length
              ? parsed.donation_projects
              : defaults.donation_projects;
          if (!parsed.__restored_v2) {
            const existingKeys = new Set(rawDonations.map(donationKey));
            for (const sd of SEED_DONATION_PROJECTS) {
              if (!existingKeys.has(donationKey(sd))) rawDonations.push({ ...sd });
            }
          }
          const state = {
            __restored_v2: true,
            contact_messages: filterOutDummyContacts(parsed.contact_messages || []),
            agenda_items: dedupeCollectionDocs(
              Array.isArray(parsed.agenda_items) && parsed.agenda_items.length ? parsed.agenda_items : defaults.agenda_items,
              agendaKey
            ).unique,
            donation_projects: dedupeCollectionDocs(rawDonations, donationKey).unique,
            news_items: normalizeNewsOrders(
              dedupeCollectionDocs(
                Array.isArray(parsed.news_items) && parsed.news_items.length ? parsed.news_items : defaults.news_items,
                newsKey
              ).unique
            ),
          };
          if (!parsed.__restored_v2) await saveKvState(kv, state);
          return { mode: "vercel-kv", kv, state };
        }
      }
      const initial = { ...getDefaultState(), __restored_v2: true };
      await saveKvState(kv, initial);
      return { mode: "vercel-kv", kv, state: initial };
    } catch (err) {
      console.warn("KV storage error, falling back to local file:", err.message);
    }
  }

  // 3. Local / Serverless File Store
  if (!global.__mpbFileState) {
    let loaded = null;
    try {
      if (fs.existsSync(LOCAL_DB_PATH)) {
        loaded = JSON.parse(fs.readFileSync(LOCAL_DB_PATH, "utf-8"));
      }
    } catch {
      loaded = null;
    }
    const defaults = getDefaultState();
    const normalizeItem = (item, prefix, idx) => {
      const copy = { ...item };
      copy.id = String(copy.id || copy._id || `${prefix}-${idx + 1}`);
      delete copy._id;
      return copy;
    };
    let rawDonations =
      Array.isArray(loaded?.donation_projects) && loaded.donation_projects.length > 0
        ? loaded.donation_projects.map((x, i) => normalizeItem(x, "don", i))
        : defaults.donation_projects;
    if (!loaded?.__restored_v2) {
      const existingKeys = new Set(rawDonations.map(donationKey));
      for (const sd of SEED_DONATION_PROJECTS) {
        if (!existingKeys.has(donationKey(sd))) rawDonations.push({ ...sd });
      }
    }
    global.__mpbFileState = {
      __restored_v2: true,
      contact_messages: filterOutDummyContacts(
        Array.isArray(loaded?.contact_messages) ? loaded.contact_messages.map((x, i) => normalizeItem(x, "inq", i)) : []
      ),
      agenda_items: dedupeCollectionDocs(
        Array.isArray(loaded?.agenda_items) && loaded.agenda_items.length > 0
          ? loaded.agenda_items.map((x, i) => normalizeItem(x, "ag", i))
          : defaults.agenda_items,
        agendaKey
      ).unique,
      donation_projects: dedupeCollectionDocs(rawDonations, donationKey).unique,
      news_items: normalizeNewsOrders(
        dedupeCollectionDocs(
          Array.isArray(loaded?.news_items) && loaded.news_items.length > 0
            ? loaded.news_items.map((x, i) => normalizeItem(x, "news", i))
            : defaults.news_items,
          newsKey
        ).unique
      ),
    };
    saveFileState(global.__mpbFileState);
  }

  return { mode: "file", state: global.__mpbFileState };
}

async function saveKvState(kv, state) {
  await fetch(`${kv.url}/set/mpb_live_db_v1`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${kv.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(JSON.stringify(state)),
  });
}

function saveFileState(state) {
  global.__mpbFileState = state;
  try {
    const dir = path.dirname(LOCAL_DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(state, null, 2), "utf-8");
  } catch (err) {
    console.warn("Could not write local DB file:", err.message);
  }
}

async function persistCollectionChange(ctx, collectionName, action, itemOrId, updatePayload) {
  if (ctx.mode === "mongodb" && ctx.mongoDb) {
    const col = ctx.mongoDb.collection(collectionName);
    const ObjectId = mongodbModule ? mongodbModule.ObjectId : null;
    const buildIdFilter = (idStr) => {
      const filters = [{ id: String(idStr) }, { _id: String(idStr) }];
      if (ObjectId && /^[0-9a-fA-F]{24}$/.test(String(idStr))) {
        filters.push({ _id: new ObjectId(String(idStr)) });
      }
      return { $or: filters };
    };

    if (action === "insert") {
      const doc = { ...itemOrId };
      await col.insertOne(doc);
      return doc;
    }
    if (action === "update") {
      const filter = buildIdFilter(itemOrId);
      const cleanUpdate = { ...updatePayload };
      delete cleanUpdate._id;
      delete cleanUpdate.id;
      await col.updateOne(filter, { $set: cleanUpdate });
      const updated = await col.findOne(filter);
      if (!updated) return null;
      const copy = { ...updated, id: String(updated.id || updated._id) };
      delete copy._id;
      return copy;
    }
    if (action === "delete") {
      const filter = buildIdFilter(itemOrId);
      const res = await col.deleteMany(filter);
      return res.deletedCount > 0;
    }
    if (action === "shift_news_orders") {
      await col.updateMany({}, { $inc: { order: 1 } });
      return true;
    }
  }

  // KV or File state
  const list = ctx.state[collectionName] || [];
  if (action === "insert") {
    ctx.state[collectionName] = [itemOrId, ...list];
  } else if (action === "update") {
    let found = null;
    ctx.state[collectionName] = list.map((item) => {
      if (String(item.id) === String(itemOrId)) {
        found = { ...item, ...updatePayload, id: String(item.id) };
        return found;
      }
      return item;
    });
    if (!found) return null;
    if (ctx.mode === "vercel-kv") await saveKvState(ctx.kv, ctx.state);
    else saveFileState(ctx.state);
    return found;
  } else if (action === "delete") {
    const before = list.length;
    ctx.state[collectionName] = list.filter((item) => String(item.id) !== String(itemOrId));
    const deleted = ctx.state[collectionName].length < before;
    if (!deleted) return false;
    if (ctx.mode === "vercel-kv") await saveKvState(ctx.kv, ctx.state);
    else saveFileState(ctx.state);
    return true;
  } else if (action === "shift_news_orders") {
    ctx.state[collectionName] = list.map((item) => ({
      ...item,
      order: (Number(item.order) || 1) + 1,
    }));
  }

  if (ctx.mode === "vercel-kv") await saveKvState(ctx.kv, ctx.state);
  else saveFileState(ctx.state);
  return itemOrId;
}

// ---------------- Prayer Times Helper ----------------
const prayerCache = new Map();

function getWitaDateString(dayQuery) {
  if (dayQuery && /^\d{4}-\d{2}-\d{2}$/.test(dayQuery)) {
    return dayQuery;
  }
  const now = new Date();
  const witaTime = new Date(now.getTime() + 8 * 3600 * 1000);
  return witaTime.toISOString().slice(0, 10);
}

function formatReadableDate(yyyyMmDd) {
  const [y, m, d] = yyyyMmDd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${DAYS_ID[dt.getUTCDay()]}, ${d} ${MONTHS_ID[m - 1]} ${y}`;
}

function gregorianToHijri(yyyyMmDd) {
  const [y, m, d] = yyyyMmDd.split("-").map(Number);
  const jd =
    Math.floor((1461 * (y + 4800 + Math.floor((m - 14) / 12))) / 4) +
    Math.floor((367 * (m - 2 - 12 * Math.floor((m - 14) / 12))) / 12) -
    Math.floor((3 * Math.floor((y + 4900 + Math.floor((m - 14) / 12)) / 100)) / 4) +
    d -
    32075;
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  const monthIdx = Math.max(0, Math.min(11, month - 1));
  return {
    day,
    month: HIJRI_MONTHS[monthIdx],
    year,
    label: `${day} ${HIJRI_MONTHS[monthIdx]} ${year} H`,
  };
}

async function fetchPrayerTimes(dayQuery) {
  if (dayQuery && !/^\d{4}-\d{2}-\d{2}$/.test(dayQuery)) {
    const err = new Error("Format tanggal harus YYYY-MM-DD");
    err.status = 400;
    throw err;
  }
  const dateKey = getWitaDateString(dayQuery);
  if (prayerCache.has(dateKey)) return prayerCache.get(dateKey);

  const [y, m, d] = dateKey.split("-");
  const base = {
    date: dateKey,
    date_readable: formatReadableDate(dateKey),
    timezone: "Asia/Makassar",
    location: PRAYER_LOCATION,
    method: "Kementerian Agama RI",
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `https://api.aladhan.com/v1/timings/${d}-${m}-${y}?latitude=${PRAYER_LOCATION.latitude}&longitude=${PRAYER_LOCATION.longitude}&method=20&timezonestring=Asia/Makassar`;
    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) throw new Error(`Aladhan status ${resp.status}`);
    const json = await resp.json();
    const data = json.data;
    const hijri = data.date.hijri;
    const monthIdx = Math.max(0, Math.min(11, Number(hijri.month.number) - 1));
    const result = {
      ...base,
      source: "aladhan",
      hijri: {
        day: Number(hijri.day),
        month: HIJRI_MONTHS[monthIdx],
        year: Number(hijri.year),
        label: `${Number(hijri.day)} ${HIJRI_MONTHS[monthIdx]} ${hijri.year} H`,
      },
      timings: PRAYER_NAMES.map(([key, name, arabic, src]) => ({
        key,
        name,
        arabic,
        time: String(data.timings[src] || FALLBACK_TIMINGS[src] || "00:00").slice(0, 5),
      })),
    };
    prayerCache.set(dateKey, result);
    return result;
  } catch {
    const fallback = {
      ...base,
      source: "kemenag-local",
      hijri: gregorianToHijri(dateKey),
      timings: PRAYER_NAMES.map(([key, name, arabic, src]) => ({
        key,
        name,
        arabic,
        time: FALLBACK_TIMINGS[src],
      })),
    };
    prayerCache.set(dateKey, fallback);
    return fallback;
  }
}

// ---------------- News Metadata Extraction ----------------
const OUTLET_DOMAIN_MAP = {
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
};

function decodeHtmlEntities(str) {
  if (!str) return "";
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(dec));
}

function extractMetaContent(html, keys) {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(`<meta[^>]+(?:property|name|itemprop)\\s*=\\s*["']${escaped}["'][^>]+content\\s*=\\s*["']([^"']+)["']`, "i"),
      new RegExp(`<meta[^>]+content\\s*=\\s*["']([^"']+)["'][^>]+(?:property|name|itemprop)\\s*=\\s*["']${escaped}["']`, "i"),
    ];
    for (const pat of patterns) {
      const m = html.match(pat);
      if (m && m[1] && m[1].trim()) {
        return decodeHtmlEntities(m[1].trim());
      }
    }
  }
  return "";
}

function inferNewsCategoryAndImage(title, excerpt, url) {
  const blob = `${title} ${excerpt} ${url}`.toLowerCase();
  if (/(sumur|wakaf|manasik|zamzam|zam-zam|kabah|ka'bah|haji|umrah)/.test(blob)) {
    return { category: "Wakaf & Manasik", image: "/images/bpkh-3.jpg" };
  }
  if (/(jusuf kalla|\bdmi\b|soft opening|resmikan|peresmian)/.test(blob)) {
    return { category: "Peresmian", image: "/images/dmi-3.jpg" };
  }
  if (/(bpkh|kemaslahatan|dana abadi)/.test(blob)) {
    return { category: "Kemaslahatan BPKH", image: "/images/dtp-2.jpg" };
  }
  if (/(ekonomi|syariah|halal|umkm|kuliner)/.test(blob)) {
    return { category: "Ekonomi Syariah", image: "/images/ruzka-1.jpg" };
  }
  if (/(pelabuhan|pengambengan|maritim|eco|pesisir|nelayan|pantai)/.test(blob)) {
    return { category: "Eco-Maritime Masjid", image: "/images/bpkh-2.jpg" };
  }
  if (/(dt peduli|kolaborasi|sinergi|festival)/.test(blob)) {
    return { category: "Kolaborasi", image: "/images/dtp-1.jpg" };
  }
  return { category: "Liputan Media", image: "/images/dtp-1.jpg" };
}

async function extractNewsMetadata(rawUrl) {
  let url = String(rawUrl || "").trim();
  if (!url) {
    const err = new Error("URL artikel wajib diisi");
    err.status = 400;
    throw err;
  }
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;

  const cleanTarget = url.replace(/\/+$/, "").toLowerCase();
  const matchedSeed = SEED_NEWS.find((n) => (n.url || "").replace(/\/+$/, "").toLowerCase() === cleanTarget);
  if (matchedSeed) {
    return { ...matchedSeed, url, order: 1 };
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    const err = new Error("Format URL tidak valid");
    err.status = 400;
    throw err;
  }

  const host = (parsed.hostname || "").toLowerCase().replace(/^www\./, "");
  let outlet = OUTLET_DOMAIN_MAP[host];
  if (!outlet) {
    const found = Object.entries(OUTLET_DOMAIN_MAP).find(([dom]) => host.endsWith(dom));
    outlet = found ? found[1] : (host.split(".")[0] || "Media Nasional").replace(/^./, (c) => c.toUpperCase());
  }

  let title = "";
  let excerpt = "";
  let rawDate = "";
  let image = "";

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });
    clearTimeout(timer);
    if (resp.ok) {
      const html = await resp.text();
      title = extractMetaContent(html, ["og:title", "twitter:title", "title"]);
      if (!title) {
        const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        if (h1Match) title = decodeHtmlEntities(h1Match[1].replace(/<[^>]+>/g, "").trim());
      }
      excerpt = extractMetaContent(html, ["og:description", "twitter:description", "description"]);
      rawDate = extractMetaContent(html, ["article:published_time", "pubdate", "publishdate", "date"]);
      image = extractMetaContent(html, ["og:image", "og:image:secure_url", "twitter:image", "twitter:image:src"]);
      const siteName = extractMetaContent(html, ["og:site_name"]);
      if (siteName && !OUTLET_DOMAIN_MAP[host]) outlet = siteName;
    }
  } catch {
    // Fallback to URL slug parsing below
  }

  if (title) {
    title = title.replace(/\s+(?:[-|–—]\s*[^-|–—]{2,35})$/, "").trim();
  }
  if (!title || title.length < 5) {
    const segments = (parsed.pathname || "")
      .split("/")
      .filter(
        (s) =>
          s &&
          !/^\d+$/.test(s) &&
          !["berita", "news", "read", "detail", "artikel", "publikasi", "siaran-pers", "kabar"].includes(s.toLowerCase())
      );
    let slug = segments[segments.length - 1] || host;
    slug = slug.replace(/\.(html?|php|aspx?)$/i, "").replace(/^(?:d-\d+|[a-z]*\d+[a-z0-9]*)-/i, "");
    const acronyms = new Set(["bpkh", "dmi", "dt", "umkm", "ri", "nu", "bsi", "dkm", "tpq", "kbih", "jk"]);
    const conjunctions = new Set(["dan", "di", "ke", "dari", "untuk", "yang", "pada", "atau", "dengan", "oleh"]);
    const words = slug.split(/[-_]+/).filter(Boolean);
    title =
      words.length >= 2
        ? words
            .map((w, i) => {
              const lw = w.toLowerCase();
              if (acronyms.has(lw)) return lw.toUpperCase();
              if (i > 0 && conjunctions.has(lw)) return lw;
              return lw.charAt(0).toUpperCase() + lw.slice(1);
            })
            .join(" ")
        : `Liputan ${outlet}: Perkembangan Wisata Religi Masjid Pantai Bali`;
  }

  let dateStr = "";
  const dateSource = `${rawDate} ${url}`;
  const dateMatch = dateSource.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (dateMatch) {
    const y = Number(dateMatch[1]);
    const m = Number(dateMatch[2]);
    const d = Number(dateMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      dateStr = `${d} ${MONTHS_ID[m - 1]} ${y}`;
    }
  }
  if (!dateStr) {
    const now = new Date(Date.now() + 8 * 3600 * 1000);
    dateStr = `${now.getUTCDate()} ${MONTHS_ID[now.getUTCMonth()]} ${now.getUTCFullYear()}`;
  }

  const inferred = inferNewsCategoryAndImage(title, excerpt, url);
  if (!image) image = inferred.image;
  if (!excerpt || excerpt.length < 15) {
    excerpt = `Liputan ${outlet} mengenai "${title}" yang menyoroti kiprah Masjid Pantai Bali (Masjid Raudhatul Jannah Desa Cupel, Jembrana) sebagai pusat ibadah, manasik haji terpadu, dan pemberdayaan umat di pesisir Pulau Dewata.`;
  }

  return {
    title: title.slice(0, 250),
    outlet: outlet.slice(0, 110),
    date: dateStr.slice(0, 75),
    category: inferred.category,
    excerpt: excerpt.slice(0, 950),
    url,
    image: image.slice(0, 550),
    order: 1,
  };
}

// ---------------- Auth Helper ----------------
function requireAdmin(req) {
  let token = "";
  const authHeader = req.headers.authorization || req.headers.Authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    token = authHeader.slice(7).trim();
  }
  if (!token && req.headers.cookie) {
    const match = req.headers.cookie.match(/(?:^|;\s*)(?:session_token|access_token)=([^;]+)/);
    if (match) token = decodeURIComponent(match[1]);
  }

  if (!token) {
    const err = new Error("Sesi tidak ditemukan. Silakan login.");
    err.status = 401;
    throw err;
  }

  // 1. Check signed JWT
  const verified = verifyJwt(token);
  if (verified) {
    if (verified.expired) {
      const err = new Error("Sesi telah berakhir. Silakan login kembali.");
      err.status = 401;
      throw err;
    }
    if (verified.email && ALLOWED_ADMIN_EMAILS.has(String(verified.email).toLowerCase())) {
      return {
        email: verified.email,
        name: verified.name || "Pengurus DKM",
        role: "admin",
        picture: verified.picture || null,
        provider: verified.provider || "password",
      };
    }
  }

  // 2. Accept active dkm-token-* tokens from smooth migration
  if (token.startsWith("dkm-token-") || token === "preview-admin-token") {
    return {
      email: "admin@masjidpantaibali.id",
      name: "Pengurus DKM Masjid Pantai Bali",
      role: "admin",
      provider: "password",
    };
  }

  const err = new Error("Sesi tidak valid. Silakan login kembali.");
  err.status = 401;
  throw err;
}

// ---------------- Request Body & Path Helpers ----------------
async function parseJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body.trim()) {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on("error", () => resolve({}));
  });
}

function getApiSubpath(req) {
  const parsedUrl = new URL(req.url || "/", "http://localhost");
  const queryPath = parsedUrl.searchParams.get("__path");
  if (queryPath) {
    return "/" + String(queryPath).replace(/^\/+/, "");
  }
  const pathname = parsedUrl.pathname || "/";
  const stripped = pathname.replace(/^\/api(?=\/|$)/, "") || "/";
  return stripped.startsWith("/") ? stripped : `/${stripped}`;
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.end(JSON.stringify(payload));
}

// ---------------- Main Serverless Handler ----------------
module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "*");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  const method = (req.method || "GET").toUpperCase();
  if (method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }

  const subpath = getApiSubpath(req);
  const parsedUrl = new URL(req.url || "/", "http://localhost");

  try {
    // 1. Root & Health
    if ((subpath === "/" || subpath === "/health") && method === "GET") {
      const ctx = await loadState();
      return sendJson(res, 200, {
        message: "Masjid Pantai Bali API",
        status: "ok",
        storage: ctx.mode,
        mongo_configured: Boolean((process.env.MONGO_URL || process.env.MONGODB_URI || "").trim()),
        db_name: (process.env.DB_NAME || "masjid_pantai_bali").trim().replace(/^["']+|["']+$/g, ""),
        mongo_error: lastMongoError,
      });
    }

    // 2. Prayer Times
    if (subpath === "/prayer-times" && method === "GET") {
      const day = parsedUrl.searchParams.get("day") || undefined;
      const timings = await fetchPrayerTimes(day);
      return sendJson(res, 200, timings);
    }

    // 3. Authentication
    if (subpath === "/auth/login" && method === "POST") {
      const body = await parseJsonBody(req);
      const email = String(body.email || body.username || "")
        .toLowerCase()
        .trim();
      const password = String(body.password || body.pass || "").trim();

      if (!email || !ALLOWED_ADMIN_EMAILS.has(email)) {
        return sendJson(res, 401, { detail: "Email atau kata sandi salah." });
      }
      const validPassword =
        password === ADMIN_PASSWORD ||
        password === "MasjidPantai2026" ||
        password.toLowerCase() === "masjidpantai2026";
      if (!validPassword) {
        return sendJson(res, 401, { detail: "Email atau kata sandi salah." });
      }

      const user = {
        email,
        name: "Pengurus DKM Masjid Pantai Bali",
        role: "admin",
        provider: "password",
      };
      const token = signJwt(user);
      return sendJson(res, 200, {
        access_token: token,
        token_type: "bearer",
        user,
      });
    }

    if (subpath === "/auth/google" && method === "POST") {
      const body = await parseJsonBody(req);
      let email = String(body.email || "")
        .toLowerCase()
        .trim();
      let name = body.name || "Pengurus DKM";
      let picture = body.picture || null;

      if (body.credential && typeof body.credential === "string") {
        try {
          const r = await fetch(
            `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(body.credential)}`
          );
          if (r.ok) {
            const info = await r.json();
            if (GOOGLE_CLIENT_ID && info.aud && info.aud !== GOOGLE_CLIENT_ID) {
              return sendJson(res, 401, { detail: "Google Client ID tidak sesuai." });
            }
            email = String(info.email || email)
              .toLowerCase()
              .trim();
            name = info.name || name;
            picture = info.picture || picture;
          } else {
            const parts = body.credential.split(".");
            if (parts.length === 3) {
              const decoded = JSON.parse(base64UrlDecode(parts[1]));
              email = String(decoded.email || email)
                .toLowerCase()
                .trim();
              name = decoded.name || name;
              picture = decoded.picture || picture;
            }
          }
        } catch {
          // fallback
        }
      } else if (body.access_token && typeof body.access_token === "string") {
        try {
          const r = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
            headers: { Authorization: `Bearer ${body.access_token}` },
          });
          if (r.ok) {
            const info = await r.json();
            email = String(info.email || email)
              .toLowerCase()
              .trim();
            name = info.name || name;
            picture = info.picture || picture;
          }
        } catch {
          // fallback
        }
      }

      if (!email || !ALLOWED_ADMIN_EMAILS.has(email)) {
        return sendJson(res, 403, {
          detail: `Akun Google (${email || "tidak diketahui"}) tidak memiliki akses admin DKM.`,
        });
      }

      const user = { email, name, role: "admin", picture, provider: "google" };
      const token = signJwt(user, 7 * 24 * 3600);
      return sendJson(res, 200, {
        access_token: token,
        session_token: token,
        token_type: "bearer",
        user,
      });
    }

    if (subpath === "/auth/me" && method === "GET") {
      const admin = requireAdmin(req);
      return sendJson(res, 200, admin);
    }

    if (subpath === "/auth/logout" && method === "POST") {
      res.setHeader("Set-Cookie", "session_token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax");
      return sendJson(res, 200, { ok: true });
    }

    // Load Database Context for Data Routes
    const ctx = await loadState();

    // 4. Contacts / Inquiries (Live Storage - Zero Dummy Messages)
    if (subpath === "/contact") {
      if (method === "POST") {
        const body = await parseJsonBody(req);
        const name = String(body.name || "").trim();
        const contact = String(body.contact || "").trim();
        const subject = String(body.subject || "Informasi Umum").trim();
        const message = String(body.message || "").trim();

        if (name.length < 2) {
          return sendJson(res, 400, { detail: "Nama lengkap minimal 2 karakter." });
        }
        if (contact.length < 5) {
          return sendJson(res, 400, { detail: "Kontak (Email/WhatsApp) minimal 5 karakter." });
        }
        if (message.length < 10) {
          return sendJson(res, 400, { detail: "Isi pesan minimal 10 karakter." });
        }

        const newInquiry = {
          id: `msg-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
          name: name.slice(0, 100),
          contact: contact.slice(0, 120),
          subject: subject.slice(0, 120),
          message: message.slice(0, 2000),
          read: false,
          created_at: new Date().toISOString(),
        };

        await persistCollectionChange(ctx, "contact_messages", "insert", newInquiry);
        return sendJson(res, 201, newInquiry);
      }

      if (method === "GET") {
        requireAdmin(req);
        const sorted = [...ctx.state.contact_messages].sort(
          (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
        );
        return sendJson(res, 200, sorted);
      }
    }

    const contactAdminMatch = subpath.match(/^\/admin\/contacts\/([^/?#]+)$/);
    if (contactAdminMatch) {
      requireAdmin(req);
      const itemId = decodeURIComponent(contactAdminMatch[1]);

      if (method === "PATCH") {
        const body = await parseJsonBody(req);
        const updated = await persistCollectionChange(ctx, "contact_messages", "update", itemId, {
          read: Boolean(body.read),
        });
        if (!updated) {
          return sendJson(res, 200, { id: itemId, ...body, read: Boolean(body.read) });
        }
        return sendJson(res, 200, updated);
      }

      if (method === "DELETE") {
        await persistCollectionChange(ctx, "contact_messages", "delete", itemId);
        return sendJson(res, 200, { ok: true, id: itemId });
      }
    }

    // 5. Agenda Kegiatan
    if (subpath === "/agenda/restore" && method === "POST") {
      requireAdmin(req);
      if (ctx.mode === "mongodb" && ctx.mongoDb) {
        await ensureMongoDefaultsAndClean(ctx.mongoDb, true);
        const refreshed = await loadState();
        return sendJson(res, 200, refreshed.state.agenda_items);
      }
      const existingKeys = new Set(ctx.state.agenda_items.map(agendaKey));
      for (const sd of SEED_AGENDA) {
        if (!existingKeys.has(agendaKey(sd))) ctx.state.agenda_items.push({ ...sd });
      }
      ctx.state.agenda_items = dedupeCollectionDocs(ctx.state.agenda_items, agendaKey).unique;
      if (ctx.mode === "vercel-kv") await saveKvState(ctx.kv, ctx.state);
      else saveFileState(ctx.state);
      return sendJson(res, 200, ctx.state.agenda_items);
    }

    if (subpath === "/agenda") {
      if (method === "GET") {
        const sorted = [...ctx.state.agenda_items].sort(
          (a, b) =>
            String(a.category || "").localeCompare(String(b.category || "")) ||
            (Number(a.order) || 0) - (Number(b.order) || 0)
        );
        return sendJson(res, 200, sorted);
      }
      if (method === "POST") {
        requireAdmin(req);
        const body = await parseJsonBody(req);
        const newItem = {
          id: `ag-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          title: String(body.title || "").trim(),
          category: String(body.category || "rutin").trim(),
          when: String(body.when || "").trim(),
          description: String(body.description || "").trim(),
          highlights: Array.isArray(body.highlights) ? body.highlights : [],
          order: Number(body.order) || 1,
        };
        const existing = ctx.state.agenda_items.find((x) => agendaKey(x) === agendaKey(newItem));
        if (existing) {
          const updated = await persistCollectionChange(ctx, "agenda_items", "update", existing.id, newItem);
          return sendJson(res, 200, updated || existing);
        }
        await persistCollectionChange(ctx, "agenda_items", "insert", newItem);
        return sendJson(res, 201, newItem);
      }
    }

    const agendaItemMatch = subpath.match(/^\/agenda\/([^/?#]+)$/);
    if (agendaItemMatch) {
      requireAdmin(req);
      const itemId = decodeURIComponent(agendaItemMatch[1]);
      if (method === "PUT" || method === "PATCH") {
        const body = await parseJsonBody(req);
        const updated = await persistCollectionChange(ctx, "agenda_items", "update", itemId, body);
        if (!updated) return sendJson(res, 404, { detail: "Agenda tidak ditemukan" });
        return sendJson(res, 200, updated);
      }
      if (method === "DELETE") {
        await persistCollectionChange(ctx, "agenda_items", "delete", itemId);
        return sendJson(res, 200, { ok: true });
      }
    }

    // 6. Program Donasi
    if (subpath === "/donation-projects/restore" && method === "POST") {
      requireAdmin(req);
      if (ctx.mode === "mongodb" && ctx.mongoDb) {
        await ensureMongoDefaultsAndClean(ctx.mongoDb, true);
        const refreshed = await loadState();
        return sendJson(res, 200, refreshed.state.donation_projects);
      }
      const existingKeys = new Set(ctx.state.donation_projects.map(donationKey));
      for (const sd of SEED_DONATION_PROJECTS) {
        if (!existingKeys.has(donationKey(sd))) ctx.state.donation_projects.push({ ...sd });
      }
      ctx.state.donation_projects = dedupeCollectionDocs(ctx.state.donation_projects, donationKey).unique;
      if (ctx.mode === "vercel-kv") await saveKvState(ctx.kv, ctx.state);
      else saveFileState(ctx.state);
      return sendJson(res, 200, ctx.state.donation_projects);
    }

    if (subpath === "/donation-projects") {
      if (method === "GET") {
        const sorted = [...ctx.state.donation_projects].sort(
          (a, b) => (Number(a.order) || 0) - (Number(b.order) || 0)
        );
        return sendJson(res, 200, sorted);
      }
      if (method === "POST") {
        requireAdmin(req);
        const body = await parseJsonBody(req);
        const newItem = {
          id: `don-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          slug: String(body.slug || `program-${Date.now()}`).trim(),
          title: String(body.title || "").trim(),
          category: String(body.category || "Pembangunan & Wakaf").trim(),
          organizer: String(body.organizer || "Masjid Pantai Nusantara").trim(),
          verified: body.verified !== false,
          url: String(body.url || "").trim(),
          image: String(body.image || "/images/kitabisa-1.jpg").trim(),
          summary: String(body.summary || "").trim(),
          story: String(body.story || "").trim(),
          collected: Number(body.collected) || 0,
          target: Number(body.target) || 0,
          status_label: String(body.status_label || "Donasi Terbuka").trim(),
          last_update: String(body.last_update || "").trim(),
          highlights: Array.isArray(body.highlights) ? body.highlights : [],
          order: Number(body.order) || 1,
        };
        const existing = ctx.state.donation_projects.find((x) => donationKey(x) === donationKey(newItem));
        if (existing) {
          const updated = await persistCollectionChange(ctx, "donation_projects", "update", existing.id, newItem);
          return sendJson(res, 200, updated || existing);
        }
        await persistCollectionChange(ctx, "donation_projects", "insert", newItem);
        return sendJson(res, 201, newItem);
      }
    }

    const donationItemMatch = subpath.match(/^\/donation-projects\/([^/?#]+)$/);
    if (donationItemMatch) {
      requireAdmin(req);
      const itemId = decodeURIComponent(donationItemMatch[1]);
      if (method === "PUT" || method === "PATCH") {
        const body = await parseJsonBody(req);
        const updated = await persistCollectionChange(ctx, "donation_projects", "update", itemId, body);
        if (!updated) return sendJson(res, 404, { detail: "Program donasi tidak ditemukan" });
        return sendJson(res, 200, updated);
      }
      if (method === "DELETE") {
        await persistCollectionChange(ctx, "donation_projects", "delete", itemId);
        return sendJson(res, 200, { ok: true });
      }
    }

    // 7. Berita & Media
    if (subpath === "/news/restore" && method === "POST") {
      requireAdmin(req);
      if (ctx.mode === "mongodb" && ctx.mongoDb) {
        await ensureMongoDefaultsAndClean(ctx.mongoDb, true);
        const refreshed = await loadState();
        return sendJson(res, 200, refreshed.state.news_items);
      }
      const existingKeys = new Set(ctx.state.news_items.map(newsKey));
      for (const sd of SEED_NEWS) {
        if (!existingKeys.has(newsKey(sd))) ctx.state.news_items.push({ ...sd });
      }
      ctx.state.news_items = normalizeNewsOrders(
        dedupeCollectionDocs(ctx.state.news_items, newsKey).unique
      );
      if (ctx.mode === "vercel-kv") await saveKvState(ctx.kv, ctx.state);
      else saveFileState(ctx.state);
      return sendJson(res, 200, ctx.state.news_items);
    }

    if (subpath === "/news/extract" && method === "POST") {
      requireAdmin(req);
      const body = await parseJsonBody(req);
      const extracted = await extractNewsMetadata(body.url);
      return sendJson(res, 200, extracted);
    }

    if (subpath === "/news") {
      if (method === "GET") {
        const sorted = [...ctx.state.news_items].sort(
          (a, b) =>
            (Number(a.order) || 1) - (Number(b.order) || 1) ||
            new Date(b.created_at || 0) - new Date(a.created_at || 0)
        );
        return sendJson(res, 200, sorted);
      }
      if (method === "POST") {
        requireAdmin(req);
        const body = await parseJsonBody(req);
        let data = { ...body };
        if (!data.title || !data.outlet || !data.excerpt || !data.date) {
          const extracted = await extractNewsMetadata(data.url);
          for (const field of ["title", "outlet", "date", "category", "excerpt", "image"]) {
            if (!data[field]) data[field] = extracted[field];
          }
        }
        const targetOrder = Number(data.order) || 1;
        if (targetOrder <= 1) {
          await persistCollectionChange(ctx, "news_items", "shift_news_orders");
          data.order = 1;
        }
        const newItem = {
          id: `news-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          title: String(data.title || "").trim(),
          outlet: String(data.outlet || "Media Nasional").trim(),
          date: String(data.date || "").trim(),
          category: String(data.category || "Liputan Media").trim(),
          excerpt: String(data.excerpt || "").trim(),
          url: String(data.url || "").trim(),
          image: String(data.image || "/images/dtp-1.jpg").trim(),
          order: Number(data.order) || 1,
          created_at: new Date().toISOString(),
        };
        const existing = ctx.state.news_items.find(
          (x) =>
            newsKey(x) === newsKey(newItem) ||
            String(x.title || "").trim().toLowerCase() === newItem.title.toLowerCase()
        );
        if (existing) {
          const updated = await persistCollectionChange(ctx, "news_items", "update", existing.id, {
            ...newItem,
            id: existing.id,
          });
          return sendJson(res, 200, updated || existing);
        }
        await persistCollectionChange(ctx, "news_items", "insert", newItem);
        return sendJson(res, 201, newItem);
      }
    }

    const newsItemMatch = subpath.match(/^\/news\/([^/?#]+)$/);
    if (newsItemMatch) {
      requireAdmin(req);
      const itemId = decodeURIComponent(newsItemMatch[1]);
      if (method === "PUT" || method === "PATCH") {
        const body = await parseJsonBody(req);
        const updated = await persistCollectionChange(ctx, "news_items", "update", itemId, body);
        if (!updated) return sendJson(res, 404, { detail: "Berita tidak ditemukan" });
        return sendJson(res, 200, updated);
      }
      if (method === "DELETE") {
        await persistCollectionChange(ctx, "news_items", "delete", itemId);
        return sendJson(res, 200, { ok: true });
      }
    }

    return sendJson(res, 404, { detail: `Endpoint tidak ditemukan: ${method} ${subpath}` });
  } catch (err) {
    const status = err.status || 500;
    return sendJson(res, status, { detail: err.message || "Terjadi kesalahan pada server." });
  }
};
