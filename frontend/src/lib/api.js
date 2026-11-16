import axios from "axios";
import { DONATION_PROJECTS_FALLBACK, NEWS_FALLBACK, AGENDA_FALLBACK, PRAYER_TIMINGS_FALLBACK } from "@/lib/data";

const BACKEND_BASE = (process.env.REACT_APP_BACKEND_URL || "").replace(/\/+$/, "");
const API = `${BACKEND_BASE}/api`;
const TOKEN_KEY = "mpb_admin_token";

export const isSandboxedFrame = () => {
  try {
    const p = window.location.protocol;
    const o = window.location.origin;
    return p === "about:" || p === "blob:" || p === "file:" || p === "data:" || o === "null";
  } catch {
    return true;
  }
};

export const isStandaloneMode = () => {
  return isSandboxedFrame();
};

const memStorage = {};

export const getToken = () => {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || memStorage[TOKEN_KEY] || null;
  } catch {
    return memStorage[TOKEN_KEY] || null;
  }
};

export const setToken = (t) => {
  memStorage[TOKEN_KEY] = t;
  try {
    window.localStorage.setItem(TOKEN_KEY, t);
  } catch {
    // ignore in sandbox
  }
};

export const clearToken = () => {
  delete memStorage[TOKEN_KEY];
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore in sandbox
  }
};

const LEGACY_DUMMY_IDS = new Set(["inq-1", "inq-2"]);
const LEGACY_DUMMY_NAMES = new Set([
  "H. Ahmad Fauzi (KBIH Al-Haramain)",
  "Hj. Siti Rahmawati (Surabaya)",
]);

const normalizeUrlKey = (u) =>
  String(u || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, "")
    .replace(/\/+$/, "");

const cleanDummyInquiries = (list) => {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  return list.filter((item) => {
    if (!item) return false;
    const id = String(item.id || item._id || "");
    const name = String(item.name || "").trim();
    if (LEGACY_DUMMY_IDS.has(id) || LEGACY_DUMMY_NAMES.has(name)) return false;
    if (id && seen.has(id)) return false;
    if (id) seen.add(id);
    return true;
  });
};

export const dedupeListByCollection = (key, list) => {
  if (!Array.isArray(list)) return [];
  if (key === "inquiries") return cleanDummyInquiries(list);

  const seenKeys = new Set();
  const seenIds = new Set();
  const out = [];

  for (const item of list) {
    if (!item) continue;
    const id = String(item.id || item._id || "");
    const titleKey = String(item.title || "").trim().toLowerCase();
    let itemKey = "";

    if (key === "donationProjects") {
      itemKey =
        String(item.slug || "").trim().toLowerCase() ||
        normalizeUrlKey(item.url) ||
        titleKey ||
        id;
    } else if (key === "news") {
      itemKey = normalizeUrlKey(item.url) || titleKey || id;
    } else if (key === "agenda") {
      itemKey = `${String(item.category || "rutin").trim().toLowerCase()}::${titleKey || id}`;
    } else {
      itemKey = id || titleKey;
    }

    if (
      (itemKey && seenKeys.has(itemKey)) ||
      (titleKey && seenKeys.has(`title:${titleKey}`)) ||
      (id && seenIds.has(id))
    ) {
      continue;
    }
    if (itemKey) seenKeys.add(itemKey);
    if (titleKey) seenKeys.add(`title:${titleKey}`);
    if (id) seenIds.add(id);
    out.push(item);
  }

  if (key === "news") {
    return out
      .sort(
        (a, b) =>
          (Number(a.order) || 999) - (Number(b.order) || 999) ||
          new Date(b.created_at || 0) - new Date(a.created_at || 0)
      )
      .map((n, idx) => ({ ...n, order: idx + 1 }));
  }

  return out;
};

const STORAGE_VERSION_PREFIX = "mpb_live_v3_";

// One-time cleanup of stale/duplicate v1/v2 sandbox keys in browser localStorage
try {
  if (typeof window !== "undefined" && window.localStorage) {
    if (!window.localStorage.getItem("mpb_live_v3_migrated")) {
      ["donationProjects", "news", "agenda", "inquiries"].forEach((k) => {
        window.localStorage.removeItem(`mpb_sandbox_${k}`);
      });
      window.localStorage.setItem("mpb_live_v3_migrated", "1");
    }
  }
} catch {
  // ignore
}

const loadPersisted = (key, fallback) => {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const stored = window.localStorage.getItem(`${STORAGE_VERSION_PREFIX}${key}`);
      if (stored !== null) {
        const parsed = JSON.parse(stored);
        const cleaned = dedupeListByCollection(key, parsed);
        if (key !== "inquiries" && cleaned.length === 0 && Array.isArray(fallback) && fallback.length > 0) {
          return fallback;
        }
        return cleaned;
      }
    }
  } catch {
    // ignore
  }
  return dedupeListByCollection(key, fallback);
};

const persistSandbox = (key, val) => {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const toStore = dedupeListByCollection(key, val);
      window.localStorage.setItem(`${STORAGE_VERSION_PREFIX}${key}`, JSON.stringify(toStore));
    }
  } catch {
    // ignore
  }
};

const sandboxStore = {
  prayerTimes: {
    source: "aladhan",
    date_readable: "Senin, 9 November 2026",
    hijri: { day: "28", month: "Jumadil Awal", year: "1448", label: "28 Jumadil Awal 1448 H" },
    timings: [
      { key: "imsak", name: "Imsak", arabic: "إمساك", time: "04:19" },
      { key: "subuh", name: "Subuh", arabic: "الفجر", time: "04:29" },
      { key: "terbit", name: "Terbit", arabic: "الشروق", time: "05:45" },
      { key: "dzuhur", name: "Dzuhur", arabic: "الظهر", time: "11:58" },
      { key: "ashar", name: "Ashar", arabic: "العصر", time: "15:18" },
      { key: "maghrib", name: "Maghrib", arabic: "المغرب", time: "18:11" },
      { key: "isya", name: "Isya", arabic: "العشاء", time: "19:23" },
    ],
  },
  agenda: loadPersisted("agenda", [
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
  ]),
  donationProjects: loadPersisted("donationProjects", DONATION_PROJECTS_FALLBACK.map((p) => ({ ...p }))),
  news: loadPersisted("news", NEWS_FALLBACK.map((n) => ({ ...n }))),
  inquiries: loadPersisted("inquiries", []),
  user: {
    id: "admin-preview",
    email: "admin@masjidpantaibali.id",
    name: "Pengurus DKM Masjid Pantai Bali",
    role: "admin",
  },
};

const OUTLET_MAP = {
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

const KNOWN_NEWS = [
  {
    url: "https://ruzkaindonesia.id/peresmian-replika-sumur-zam-zam-dan-7-sumur-bor-di-bali",
    title: "Peresmian Replika Sumur Zam-Zam dan 7 Sumur Bor di Bali",
    outlet: "Ruzka Indonesia",
    date: "24 Oktober 2026",
    category: "Wakaf & Manasik",
    excerpt:
      "Dalam rangka memperingati Hari Santri Nasional 2026, sekaligus mendukung pengembangan fasilitas edukasi dan pembinaan calon jamaah Haji dan Umrah di Bali, dilaksanakan Peresmian Replika Sumur Zam-Zam dan 7 Sumur Bor untuk Jembrana yang berlokasi di Masjid Pantai Bali, Desa Cupel, Kec. Negara, Kabupaten Jembrana, Bali.",
    image: "https://ruzkaindonesia.id/wp-content/uploads/2026/10/Screenshot_20261024_1328072-420x229.jpg",
    order: 1,
  },
];

const ID_MONTHS = [
  "",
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

const resolvePreviewImg = (p) => {
  if (typeof window !== "undefined" && window.__MPB_IMG__ && window.__MPB_IMG__[p]) {
    return window.__MPB_IMG__[p];
  }
  return p;
};

export const extractNewsFromUrl = (rawUrl, nextOrder = 1) => {
  let url = (rawUrl || "").trim();
  if (!url) throw new Error("URL artikel wajib diisi");
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;

  const cleanTarget = url.replace(/\/+$/, "").toLowerCase();

  const matchedKnown = KNOWN_NEWS.find(
    (n) => cleanTarget === n.url.toLowerCase() || cleanTarget.startsWith(n.url.toLowerCase())
  );
  if (matchedKnown) {
    return {
      ...matchedKnown,
      url,
      order: nextOrder || 1,
    };
  }

  const matchedSeed = NEWS_FALLBACK.find((n) => (n.url || "").replace(/\/+$/, "").toLowerCase() === cleanTarget);
  if (matchedSeed) {
    return {
      ...matchedSeed,
      image: resolvePreviewImg(matchedSeed.image),
      order: nextOrder || 1,
    };
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Format URL tidak valid");
  }

  const host = (parsed.hostname || "").toLowerCase().replace(/^www\./, "");
  let outlet = OUTLET_MAP[host];
  if (!outlet) {
    const found = Object.entries(OUTLET_MAP).find(([dom]) => host.endsWith(dom));
    outlet = found ? found[1] : (host.split(".")[0] || "Media Nasional").replace(/^./, (c) => c.toUpperCase());
  }

  const segments = (parsed.pathname || "")
    .split("/")
    .filter((s) => s && !/^\d+$/.test(s) && !["berita", "news", "read", "detail", "artikel", "publikasi", "siaran-pers", "kabar"].includes(s.toLowerCase()));
  let slug = segments[segments.length - 1] || host;
  slug = slug.replace(/\.(html?|php|aspx?)$/i, "").replace(/^(?:d-\d+|[a-z]*\d+[a-z0-9]*)-/i, "");
  const acronyms = new Set(["bpkh", "dmi", "dt", "umkm", "ri", "nu", "bsi", "dkm", "tpq", "kbih", "jk"]);
  const conjunctions = new Set(["dan", "di", "ke", "dari", "untuk", "yang", "pada", "atau", "dengan", "oleh"]);
  const words = slug.split(/[-_]+/).filter(Boolean);
  const title =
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

  let dateStr = "";
  const dateMatch = url.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (dateMatch) {
    const y = Number(dateMatch[1]);
    const m = Number(dateMatch[2]);
    const d = Number(dateMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      dateStr = `${d} ${ID_MONTHS[m]} ${y}`;
    }
  }
  if (!dateStr) {
    const now = new Date();
    dateStr = `${now.getDate()} ${ID_MONTHS[now.getMonth() + 1]} ${now.getFullYear()}`;
  }

  const blob = `${title} ${url}`.toLowerCase();
  let category = "Liputan Media";
  let rawImg = "/images/dtp-1.jpg";
  if (/(sumur|wakaf|manasik|zamzam|zam-zam|kabah|ka'bah|haji|umrah)/.test(blob)) {
    category = "Wakaf & Manasik";
    rawImg = "/images/bpkh-3.jpg";
  } else if (/(jusuf kalla|\bdmi\b|soft opening|resmikan|peresmian)/.test(blob)) {
    category = "Peresmian";
    rawImg = "/images/dmi-3.jpg";
  } else if (/(bpkh|kemaslahatan|dana abadi)/.test(blob)) {
    category = "Kemaslahatan BPKH";
    rawImg = "/images/dtp-2.jpg";
  } else if (/(ekonomi|syariah|halal|umkm|kuliner)/.test(blob)) {
    category = "Ekonomi Syariah";
    rawImg = "/images/ruzka-1.jpg";
  } else if (/(pelabuhan|pengambengan|maritim|eco|pesisir|nelayan|pantai)/.test(blob)) {
    category = "Eco-Maritime Masjid";
    rawImg = "/images/bpkh-2.jpg";
  } else if (/(dt peduli|kolaborasi|sinergi|festival)/.test(blob)) {
    category = "Kolaborasi";
    rawImg = "/images/dtp-1.jpg";
  }

  const excerpt = `Liputan ${outlet} mengenai "${title}" yang menyoroti kiprah Masjid Pantai Bali (Masjid Raudhatul Jannah Desa Cupel, Jembrana) sebagai pusat ibadah, manasik haji terpadu, dan pemberdayaan umat di pesisir Pulau Dewata.`;

  return {
    title,
    outlet,
    date: dateStr,
    category,
    excerpt,
    url,
    image: resolvePreviewImg(rawImg),
    order: nextOrder || 1,
  };
};

const sandboxAdapter = async (config) => {
  const rawUrl = config.url || "";
  const path = rawUrl.replace(/^.*\/api/, "") || "/";
  const method = (config.method || "get").toUpperCase();
  let body = {};
  if (typeof config.data === "string") {
    try {
      body = JSON.parse(config.data || "{}");
    } catch {
      try {
        const params = new URLSearchParams(config.data);
        body = Object.fromEntries(params.entries());
      } catch {
        body = {};
      }
    }
  } else if (config.data && typeof config.data === "object") {
    body = config.data;
  }

  const ok = (data, status = 200) => ({ data, status, statusText: "OK", headers: {}, config });
  const fail = (detail, status = 400) => {
    const err = new Error(typeof detail === "string" ? detail : "Request failed");
    err.response = { data: { detail }, status, statusText: status === 401 ? "Unauthorized" : "Bad Request", config };
    return Promise.reject(err);
  };

  if (path.startsWith("/prayer-times")) return ok(sandboxStore.prayerTimes);
  if (path.startsWith("/auth/me")) {
    const currentToken = getToken();
    if (!currentToken) {
      return fail("Sesi tidak ditemukan atau belum masuk", 401);
    }
    return ok(sandboxStore.user);
  }
  if (path.startsWith("/auth/google")) {
    let email = (body?.email || "").toLowerCase().trim();
    let name = body?.name || "Admin DKM";
    let picture = body?.picture || null;

    // Jika menerima Google ID token (JWT), decode payload-nya
    if (body?.credential && typeof body.credential === "string") {
      try {
        const parts = body.credential.split(".");
        if (parts.length === 3) {
          const payloadJson = atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"));
          const parsed = JSON.parse(payloadJson);
          if (parsed?.email) email = parsed.email.toLowerCase().trim();
          if (parsed?.name) name = parsed.name;
          if (parsed?.picture) picture = parsed.picture;
        }
      } catch (e) {
        // Abaikan kegagalan decode fallback ke default
      }
    }

    const ALLOWED_EMAILS = [
      "admin@masjidpantaibali.id",
      "admin@masjidpantaibali.com",
      "didik.digital@gmail.com",
      "masjidpantai.id@gmail.com",
      "firmansyahdimmy@gmail.com",
      "didik@didikdigital.biz.id",
    ];

    if (email && !ALLOWED_EMAILS.includes(email)) {
      return fail(
        `Akun Google (${email}) tidak terdaftar dalam daftar pengurus Admin DKM.`,
        403
      );
    }

    const token = `dkm-token-google-${Date.now()}`;
    setToken(token);
    const loggedUser = {
      ...sandboxStore.user,
      email: email || "didik.digital@gmail.com",
      name: name,
      picture: picture,
      provider: "google",
    };
    sandboxStore.user = loggedUser;
    return ok({ access_token: token, token_type: "bearer", user: loggedUser });
  }

  if (path.startsWith("/auth/login")) {
    const email = (body?.email || body?.username || "").toLowerCase().trim();
    const rawPass = (body?.password || body?.pass || "").trim();

    const ALLOWED_EMAILS = [
      "admin@masjidpantaibali.id",
      "admin@masjidpantaibali.com",
      "didik.digital@gmail.com",
      "masjidpantai.id@gmail.com",
      "firmansyahdimmy@gmail.com",
      "didik@didikdigital.biz.id",
    ];

    if (!email || !ALLOWED_EMAILS.includes(email)) {
      return fail("Email atau kata sandi tidak valid.", 401);
    }

    if (!rawPass || (rawPass !== "MasjidPantai2026" && rawPass.toLowerCase() !== "masjidpantai2026")) {
      return fail("Email atau kata sandi tidak valid.", 401);
    }

    const token = `dkm-token-${Date.now()}`;
    setToken(token);
    const loggedUser = {
      ...sandboxStore.user,
      email: email,
    };
    sandboxStore.user = loggedUser;
    return ok({ access_token: token, token_type: "bearer", user: loggedUser });
  }
  if (path.startsWith("/auth/logout")) {
    clearToken();
    return ok({ ok: true });
  }

  const handleCollection = (key, prefix) => {
    const idMatch = path.match(new RegExp(`^/${prefix}/([^/?#]+)`));
    const id = idMatch ? idMatch[1] : null;
    if (method === "GET") return ok(dedupeListByCollection(key, sandboxStore[key]));
    if (method === "POST") {
      const created = { ...body, id: `${prefix}-${Date.now()}` };
      sandboxStore[key] = dedupeListByCollection(key, [...sandboxStore[key], created]);
      persistSandbox(key, sandboxStore[key]);
      return ok(created, 201);
    }
    if ((method === "PUT" || method === "PATCH") && id) {
      let updated = null;
      sandboxStore[key] = sandboxStore[key].map((item) => {
        if (String(item.id) === String(id)) {
          updated = { ...item, ...body, id: item.id };
          return updated;
        }
        return item;
      });
      sandboxStore[key] = dedupeListByCollection(key, sandboxStore[key]);
      persistSandbox(key, sandboxStore[key]);
      return ok(updated || { ...body, id });
    }
    if (method === "DELETE" && id) {
      sandboxStore[key] = sandboxStore[key].filter((item) => String(item.id) !== String(id));
      persistSandbox(key, sandboxStore[key]);
      return ok({ ok: true });
    }
    return ok([]);
  };

  if (path === "/agenda/restore" && method === "POST") {
    sandboxStore.agenda = dedupeListByCollection("agenda", [
      ...sandboxStore.agenda,
      ...AGENDA_FALLBACK.map((a) => ({ ...a })),
    ]);
    persistSandbox("agenda", sandboxStore.agenda);
    return ok(sandboxStore.agenda, 200);
  }
  if (path.startsWith("/agenda")) return handleCollection("agenda", "agenda");

  if (path === "/donation-projects/restore" && method === "POST") {
    sandboxStore.donationProjects = dedupeListByCollection("donationProjects", [
      ...sandboxStore.donationProjects,
      ...DONATION_PROJECTS_FALLBACK.map((p) => ({ ...p })),
    ]);
    persistSandbox("donationProjects", sandboxStore.donationProjects);
    return ok(sandboxStore.donationProjects, 200);
  }
  if (path.startsWith("/donation-projects")) return handleCollection("donationProjects", "donation-projects");

  if (path === "/news/restore" && method === "POST") {
    sandboxStore.news = dedupeListByCollection("news", [
      ...sandboxStore.news,
      ...NEWS_FALLBACK.map((n) => ({ ...n })),
    ]);
    persistSandbox("news", sandboxStore.news);
    return ok(sandboxStore.news, 200);
  }
  if (path.startsWith("/news/extract") && method === "POST") {
    const extracted = extractNewsFromUrl(body.url, 1);
    return ok(extracted, 200);
  }
  if (path.startsWith("/news")) {
    const idMatch = path.match(/^\/news\/([^/?#]+)/);
    const id = idMatch ? idMatch[1] : null;
    if (method === "GET") {
      return ok(dedupeListByCollection("news", sandboxStore.news));
    }
    if (method === "POST") {
      let currentData = { ...body };
      if (body.url && (!body.title || !body.outlet || !body.excerpt || !body.date)) {
        const extracted = extractNewsFromUrl(body.url, 1);
        currentData = {
          ...extracted,
          ...Object.fromEntries(Object.entries(body).filter(([, v]) => v !== "" && v != null)),
        };
      }
      const targetOrder = Number(currentData.order) || 1;
      if (targetOrder <= 1) {
        // Shift existing news items order by +1 so new item takes order 1 (Liputan Utama)
        sandboxStore.news = sandboxStore.news.map((n) => ({
          ...n,
          order: (n.order || 1) + 1,
        }));
        currentData.order = 1;
      }
      const created = {
        ...currentData,
        id: `news-${Date.now()}`,
        created_at: new Date().toISOString(),
      };
      sandboxStore.news = dedupeListByCollection("news", [created, ...sandboxStore.news]);
      persistSandbox("news", sandboxStore.news);
      return ok(created, 201);
    }
    return handleCollection("news", "news");
  }
  if (path.startsWith("/admin/contacts")) return handleCollection("inquiries", "admin/contacts");
  if (path.startsWith("/contact")) {
    if (method === "GET") return ok([...sandboxStore.inquiries]);
    if (method === "POST") {
      const created = {
        id: `inq-${Date.now()}`,
        ...body,
        read: false,
        created_at: new Date().toISOString(),
      };
      sandboxStore.inquiries = [created, ...sandboxStore.inquiries];
      persistSandbox("inquiries", sandboxStore.inquiries);
      return ok(created, 201);
    }
  }
  if (path.startsWith("/inquiries")) return handleCollection("inquiries", "inquiries");

  return ok([]);
};

if (isStandaloneMode()) {
  axios.defaults.adapter = sandboxAdapter;
}

export const api = axios.create({
  baseURL: API,
  ...(isStandaloneMode() ? { adapter: sandboxAdapter } : {}),
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const syncLiveResponseToLocal = (response) => {
  try {
    const cfg = response?.config;
    if (!cfg) return;
    const method = (cfg.method || "get").toUpperCase();
    const path = normalizePath(cfg.url || "");
    const data = response?.data;

    if (path === "/contact") {
      if (method === "GET" && Array.isArray(data)) {
        const cleaned = cleanDummyInquiries(data);
        response.data = cleaned;
        sandboxStore.inquiries = cleaned;
        persistSandbox("inquiries", sandboxStore.inquiries);
      } else if (method === "POST" && data && data.id) {
        const existing = cleanDummyInquiries(sandboxStore.inquiries).filter(
          (item) => String(item.id) !== String(data.id)
        );
        sandboxStore.inquiries = [data, ...existing];
        persistSandbox("inquiries", sandboxStore.inquiries);
      }
    } else if (path.startsWith("/admin/contacts/")) {
      const id = decodeURIComponent(path.replace("/admin/contacts/", "").split("/")[0]);
      if (method === "DELETE") {
        sandboxStore.inquiries = cleanDummyInquiries(sandboxStore.inquiries).filter(
          (item) => String(item.id) !== String(id)
        );
        persistSandbox("inquiries", sandboxStore.inquiries);
      } else if (method === "PATCH" && data) {
        sandboxStore.inquiries = cleanDummyInquiries(sandboxStore.inquiries).map((item) =>
          String(item.id) === String(id) ? { ...item, ...data } : item
        );
        persistSandbox("inquiries", sandboxStore.inquiries);
      }
    } else if ((path === "/agenda" || path === "/agenda/restore") && Array.isArray(data)) {
      const cleaned = dedupeListByCollection("agenda", data);
      response.data = cleaned;
      sandboxStore.agenda = cleaned;
      persistSandbox("agenda", cleaned);
    } else if ((path === "/donation-projects" || path === "/donation-projects/restore") && Array.isArray(data)) {
      const cleaned = dedupeListByCollection("donationProjects", data);
      response.data = cleaned;
      sandboxStore.donationProjects = cleaned;
      persistSandbox("donationProjects", cleaned);
    } else if ((path === "/news" || path === "/news/restore") && Array.isArray(data)) {
      const cleaned = dedupeListByCollection("news", data);
      response.data = cleaned;
      sandboxStore.news = cleaned;
      persistSandbox("news", cleaned);
    }
  } catch {
    // ignore sync errors
  }
};

const handleFallbackResponse = async (response) => {
  const isHtml =
    typeof response.data === "string" &&
    (response.headers?.["content-type"]?.includes("text/html") ||
      response.data.trim().startsWith("<!doctype") ||
      response.data.trim().startsWith("<html"));
  if (isHtml && response.config) {
    return sandboxAdapter(response.config);
  }
  syncLiveResponseToLocal(response);
  return response;
};

const handleFallbackError = async (error) => {
  const status = error?.response?.status;
  // Preserve real authentication & validation errors from the live backend
  if (
    status &&
    [400, 401, 403, 422].includes(status) &&
    error?.response?.data &&
    typeof error.response.data === "object"
  ) {
    return Promise.reject(error);
  }
  if (error.config) {
    try {
      return await sandboxAdapter(error.config);
    } catch (adapterError) {
      return Promise.reject(adapterError || error);
    }
  }
  return Promise.reject(error);
};

axios.interceptors.response.use(handleFallbackResponse, handleFallbackError);
api.interceptors.response.use(handleFallbackResponse, handleFallbackError);

export const formatApiError = (detail, fallback = "Terjadi kesalahan. Coba lagi.") => {
  if (detail == null) return fallback;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).filter(Boolean).join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
};

export { API };
