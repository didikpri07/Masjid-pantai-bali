# PRD — Masjid Pantai Bali Landing Page

## Original Problem Statement
"Build a landing page: Saya ingin membuat website untuk Masjid Pantai Bali."
User choices: sections Hero, Tentang, Jadwal Sholat (otomatis wilayah Bali), Kegiatan/Program, Galeri, Donasi (info rekening/QRIS + cara berdonasi), Lokasi & Kontak with form saved to DB. Style: cerah & tropis (biru laut/pasir). Content sourced from press links (BPKH, detik, DMI, DT Peduli, Ruzka, Dinkesos Jembrana, Kitabisa).

## Architecture
- Frontend: React 19 (CRA/craco), Tailwind, framer-motion, Lenis smooth scroll, react-query, sonner, qrcode.react. Files: `src/pages/Home.jsx`, `src/components/{Nav,Hero,Marquee,Manifesto,PrayerTimes,Programs,Gallery,Donation,Contact,Footer,Reveal}.jsx`, `src/hooks/{useLenis,usePrayerTimes}.js`, `src/lib/data.js` (all copy/content), `public/images/*` (real press photos).
- Backend: FastAPI `backend/server.py`
  - `GET /api/prayer-times?day=YYYY-MM-DD` → proxies Aladhan (method 20 Kemenag, Desa Cupel coords, WITA), in-memory cache, static fallback.
  - `POST /api/contact`, `GET /api/contact` → MongoDB `contact_messages` (BaseDocument/PyObjectId pattern).
- Design tokens: sand #FAF6F0, navy #0B2545, azure #134074, teal #0F4C5C, gold #E3A857; fonts Instrument Serif / Cabinet Grotesk / Plus Jakarta Sans. Guidelines in `/app/design_guidelines.json`.

## User Personas
- Jamaah lokal & wisatawan Muslim (jadwal sholat, lokasi, kegiatan)
- Donatur (rekening, QR, Kitabisa)
- KBIH/sekolah/travel umrah (manasik haji, kunjungan rombongan via form)

## Core Requirements (static)
- Bahasa Indonesia, tropical bright design, real facts about Masjid Raudhatul Jannah (est. 1961, Desa Cupel, 1 ha, manasik 40 are, 5E concept, peresmian Feb 2026).

## Implemented (2026-06)
- Full landing page with kinetic hero (masked line reveal, parallax + 3D tilt), marquee, 4 numbered chapters, live prayer times + WITA clock + countdown + Hijri date, bento programs, filterable gallery with lightbox, donation card (copy rekening, QR → Kitabisa), contact form persisted to Mongo, Google Maps embed, footer.
- Public "Agenda Kegiatan" section (`/api/agenda`): 4 kajian rutin + 2 agenda tahunan (Festival Budaya, Manasik Haji) with highlight chips.
- Admin panel (JWT email/password, Bearer token in localStorage) at `/admin` (login `/admin/login`): read/mark-read/delete contact messages; full CRUD for agenda items. Endpoints: `/api/auth/login`, `/api/auth/me`, admin-gated `/api/contact`, `/api/admin/contacts/{id}` (PATCH/DELETE), `/api/agenda` (POST/PUT/DELETE). Admin seeded from env idempotently.
- Google login (Emergent-managed) for admin, alongside password login: "Masuk dengan Google" on `/admin/login` → `auth.emergentagent.com` → `/admin#session_id` → POST `/api/auth/session` (X-Session-ID) exchanges via Emergent, enforces email allowlist (`ADMIN_ALLOWED_EMAILS`: admin@masjidpantaibali.com, didik.digital@gmail.com, didik@didikdigital.biz.id), stores 7-day `session_token`. `get_current_admin` accepts BOTH JWT access tokens and Google session_tokens. `/api/auth/logout` clears session. Verified: password login, session-token auth on all protected routes, allowlist rejection, agenda CRUD via Google session (backend/curl + injected session); full Google consent screen is external and not automatable.
- Tested end-to-end: iteration_1 (public site) 100%; iteration_2 (auth+admin+agenda) 15/15 backend + frontend 100%.
- Admin creds in `/app/memory/test_credentials.md`.

## Notes / Placeholders
- Official brand logo added (2026-07): saved to `src/assets/logo-mpb.jpg` + `public/logo-mpb.jpg`, reusable `<Logo />` component (`src/components/Logo.jsx`) used in Nav, Footer, AdminLogin, AdminDashboard header; also set as browser favicon/apple-touch-icon in `public/index.html`. Replaced the old SVG placeholder mark.
- Official donation bank account set (2026-07): Bank Syariah Indonesia, no. 7500170071, a.n. Yayasan Masjid Pantai Nusantara (`src/lib/data.js` `DONATION.bank`, `isSample: false` — sample warning removed).
- Specific Donation Projects added (2026-11):
  - `https://kitabisa.com/campaign/sedekahmasjidpantaibali` ("Selesaikan Pembangunan Masjid Pantai Bali")
  - `https://kitabisa.com/campaign/dakwahpantaibali` ("Kuatkan DAKWAH di Pesisir BALI")
  - Served via `/api/donation-projects` (with CRUD in Admin Dashboard + static fallback in `src/lib/data.js`), interactive QR switcher, story modal, and overall progress bar.
- News / Press Coverage section (`src/components/News.jsx` + `/api/news` + Admin CRUD) added with 6 verified national press articles (Mozaik Inilah.com, Republika, DMI, BPKH RI, DT Peduli).
- Floating WhatsApp Care Center widget (`src/components/WhatsAppFloating.jsx`) + WhatsApp confirmation CTAs added.
- Migrated away from Emergent-specific dependencies (`@emergentbase/visual-edits`, `emergentintegrations`, `auth.emergentagent.com` redirect, `assets.emergent.sh` scripts) to standard Google Identity Services OAuth 2.0 (`/api/auth/google`), craco `/api` proxy, and resilient MongoDB + persistent local JSON store fallback.

