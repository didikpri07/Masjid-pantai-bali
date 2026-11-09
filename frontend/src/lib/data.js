export const SITE = {
  name: "Masjid Pantai Bali",
  officialName: "Masjid Raudhatul Jannah",
  foundation: "Yayasan Masjid Pantai Nusantara (YMPN)",
  address: "Desa Cupel, Kec. Negara, Kabupaten Jembrana, Bali 82218",
  instagram: "https://www.instagram.com/masjidpantai.id/",
  instagramHandle: "@masjidpantai.id",
  kitabisa: "https://kitabisa.com/campaign/sedekahmasjidpantaibali",
  kitabisaDakwah: "https://kitabisa.com/campaign/dakwahpantaibali",
  whatsapp: process.env.REACT_APP_WHATSAPP_NUMBER || "6281238881961",
  whatsappDisplay: process.env.REACT_APP_WHATSAPP_DISPLAY || "+62 812-3888-1961 (Layanan Jamaah & Donatur)",
  mapsEmbed:
    "https://www.google.com/maps?q=Masjid%20Raudhatul%20Jannah%20Cupel%20Negara%20Jembrana%20Bali&z=14&output=embed",
  mapsLink:
    "https://www.google.com/maps/search/?api=1&query=Masjid%20Pantai%20Bali%20Raudhatul%20Jannah%20Cupel%20Jembrana",
};

export const buildWhatsAppUrl = (message = "Assalamualaikum Pengurus DKM Masjid Pantai Bali, saya ingin bertanya mengenai informasi kegiatan / donasi.") => {
  const cleanPhone = (SITE.whatsapp || "").replace(/[^0-9]/g, "").replace(/^0/, "62");
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
};

export const NAV_LINKS = [
  { href: "#tentang", label: "Tentang" },
  { href: "#jadwal", label: "Jadwal Sholat" },
  { href: "#program", label: "Program" },
  { href: "#agenda", label: "Agenda" },
  { href: "#berita", label: "Berita" },
  { href: "#galeri", label: "Galeri" },
  { href: "#donasi", label: "Donasi" },
  { href: "#kontak", label: "Kontak" },
];

export const STATS = [
  { value: "1961", label: "Tahun berdiri" },
  { value: "1 Ha", label: "Kawasan tepi laut" },
  { value: "700", label: "Kapasitas jamaah" },
  { value: "40 Are", label: "Area manasik haji" },
];

export const MARQUEE_ITEMS = [
  "Masjid Pantai Bali",
  "Manasik Haji Terpadu",
  "Festival Budaya Pesisir",
  "Smart Masjid 5E",
  "Sunset Selat Bali",
  "Desa Cupel · Jembrana",
  "Yayasan Masjid Pantai Nusantara",
];

export const FIVE_E = [
  { word: "Edukasi", desc: "Manasik haji & umrah, tahfidz, literasi pesisir" },
  { word: "Ekonomi", desc: "UMKM, kuliner halal, ekonomi kreatif nelayan" },
  { word: "Ekologi", desc: "Pantai bersih, energi surya, kawasan hijau" },
  { word: "Empati", desc: "Infaq, santunan, posko kepedulian pesisir" },
  { word: "Entertain", desc: "Festival budaya, syiar & wisata religi" },
];

export const CHAPTERS = [
  {
    number: "01",
    title: "Dari surau pesisir 1961",
    em: "menuju ikon di tebing pantai.",
    body:
      "Masjid Raudhatul Jannah telah berdiri sejak 1961 di Banjar Rening, Desa Cupel. Pada 2019 pengurus meletakkan batu pertama bangunan baru di atas lahan wakaf; pembangunan sempat terhenti oleh pandemi, lalu berlanjut pada 2023 berkat para donatur. Melalui Program Kemaslahatan BPKH bersama DT Peduli, sekitar 35% pekerjaan akhir—fasad, plafon, mihrab, mimbar, hingga tempat wudu—dirampungkan, dan masjid diresmikan pada 7 Februari 2026. Masjid lama kini menjadi aula dan ruang belajar.",
    bullets: [
      "1961 — Masjid Raudhatul Jannah berdiri",
      "2019 — Peletakan batu pertama bangunan baru",
      "2023 — Pembangunan berlanjut berkat donatur",
      "6–7 Feb 2026 — Soft opening (DMI) & peresmian (BPKH)",
    ],
    image: "/images/dtp-1.jpg",
    caption: "Peresmian program finishing oleh Kepala Badan Pelaksana BPKH, 7 Februari 2026.",
    frame: "rounded-t-[999px] rounded-b-[2rem]",
  },
  {
    number: "02",
    title: "Arsitektur yang menyatu",
    em: "dengan tanah Bali.",
    body:
      "Bangunan dua lantai berkapasitas 600–700 jamaah ini bermahkota kubah hijau, namun tetap merawat identitas lokal: pintu gebyok, ukiran khas Bali pada list atas dan interior, serta bukaan lebar yang mengundang angin laut. Berdiri di lahan satu hektare yang berbatasan langsung dengan pantai, setiap sudutnya menghadap panorama tebing dan matahari terbenam.",
    bullets: [
      "2 lantai · 600–700 jamaah",
      "Pintu gebyok & ukiran khas Bali",
      "Rencana kelistrikan tenaga surya",
      "Menara, tata suara & pencahayaan dalam penyempurnaan",
    ],
    image: "/images/detik-1.jpg",
    caption: "Kubah hijau masjid berlatar miniatur Ka'bah di pelataran manasik.",
    frame: "rounded-[2rem] rounded-tr-[8rem]",
  },
  {
    number: "03",
    title: "Manasik haji terpadu",
    em: "pertama di Pulau Dewata.",
    body:
      "Di lahan 40 are berdiri miniatur Ka'bah berukuran 4×5 meter lengkap dengan Hajar Aswad, Hijr Ismail, Maqam Ibrahim, jalur sa'i Shafa–Marwa, Jamarat, hingga miniatur Masjidil Haram, replika Sumur Zamzam, dan 7 sumur bor wakaf. Inilah satu-satunya sarana manasik terpadu di Bali—telah digunakan Kementerian Agama dan biro perjalanan umrah, dengan peserta yang datang dari luar Bali.",
    bullets: [
      "Miniatur Ka'bah 4×5 m & Hajar Aswad",
      "Hijr Ismail, Maqam Ibrahim & Replika Sumur Zamzam",
      "Jalur sa'i Shafa–Marwa",
      "Jamarat & miniatur Masjidil Haram",
    ],
    image: "/images/dmi-2.jpg",
    caption: "Miniatur Ka'bah di senja hari—area manasik seluas 40 are.",
    frame: "rounded-[2rem] rounded-bl-[8rem]",
  },
  {
    number: "04",
    title: "Smart Masjid",
    em: "berbasis 5E.",
    body:
      "Yayasan Masjid Pantai Nusantara mengembangkan masjid dengan konsep Smart Masjid 5E—menjadikan masjid bukan hanya ruang ibadah, melainkan ruang edukasi, pemberdayaan ekonomi umat, pelestarian lingkungan pesisir, kepedulian sosial, dan syiar budaya yang rahmatan lil 'alamin.",
    fiveE: true,
    image: "/images/dmi-3.jpg",
    caption: "Parade perahu layar nelayan Cupel pada soft opening, Februari 2026.",
    frame: "rounded-[2rem] [clip-path:polygon(0_0,100%_5%,100%_100%,0_95%)]",
  },
];

export const PROGRAMS = [
  {
    key: "manasik",
    type: "image",
    image: "/images/bpkh-1.jpg",
    tag: "Edukasi",
    title: "Manasik Haji & Umrah Terpadu",
    desc: "Simulasi rukun haji di miniatur Ka'bah, sa'i, dan jamarat—terbuka untuk KBIH, sekolah, travel umrah, dan rombongan.",
    span: "md:col-span-4 md:row-span-2",
  },
  {
    key: "festival",
    type: "image",
    image: "/images/dmi-3.jpg",
    tag: "Entertain",
    title: "Festival Budaya Masjid Pantai Bali",
    desc: "Agenda tahunan Agustus: pawai obor bersholawat, balap jukung & perahu layar, bazar UMKM, lomba adzan & tahfidz.",
    span: "md:col-span-2 md:row-span-2",
  },
  {
    key: "kajian",
    type: "text",
    icon: "BookOpen",
    tag: "Edukasi",
    title: "Kajian, TPQ & Tahfidz",
    desc: "Pengajian rutin, pengajian akbar, dan pembelajaran Al-Qur'an di aula masjid lama.",
    span: "md:col-span-2",
  },
  {
    key: "wisata",
    type: "image",
    image: "/images/ruzka-1.jpg",
    tag: "Wisata Religi",
    title: "Dek Sunset & Wisata Religi",
    desc: "Sholat Maghrib berlatar matahari terbenam Selat Bali dari dek pandang di tepi tebing.",
    span: "md:col-span-2 md:row-span-2",
  },
  {
    key: "umkm",
    type: "text",
    icon: "Store",
    tag: "Ekonomi",
    title: "UMKM & Kuliner Halal Pesisir",
    desc: "Ruang bagi nelayan, pengrajin tenun Jembrana, dan pelaku kuliner halal untuk tumbuh bersama masjid.",
    span: "md:col-span-2",
  },
  {
    key: "hijau",
    type: "text",
    icon: "Leaf",
    tag: "Ekologi",
    title: "Masjid Hijau",
    desc: "Rencana kelistrikan tenaga surya dan gerakan pantai bersih Cupel.",
    span: "md:col-span-2",
  },
  {
    key: "cta",
    type: "cta",
    title: "Ajukan kunjungan rombongan atau jadwal manasik",
    desc: "Tim DKM siap membantu KBIH, sekolah, dan komunitas.",
    span: "md:col-span-2",
  },
];

export const GALLERY_CATEGORIES = [
  { key: "semua", label: "Semua" },
  { key: "pesisir", label: "Arsitektur & Pesisir" },
  { key: "manasik", label: "Manasik Haji" },
  { key: "acara", label: "Peresmian & Festival" },
];

export const GALLERY = [
  { src: "/images/bpkh-2.jpg", alt: "Pemandangan udara Masjid Pantai Bali di tepi Selat Bali", cat: "pesisir", span: "md:col-span-2 md:row-span-2" },
  { src: "/images/dmi-2.jpg", alt: "Miniatur Ka'bah saat senja", cat: "manasik", span: "" },
  { src: "/images/ruzka-1.jpg", alt: "Dek pandang bertuliskan Masjid Pantai Bali", cat: "pesisir", span: "md:row-span-2" },
  { src: "/images/detik-1.jpg", alt: "Miniatur Ka'bah dan masjid berkubah hijau", cat: "manasik", span: "" },
  { src: "/images/dmi-3.jpg", alt: "Parade perahu layar nelayan di depan masjid", cat: "acara", span: "md:col-span-2" },
  { src: "/images/bpkh-1.jpg", alt: "Rombongan peresmian di depan miniatur Ka'bah", cat: "manasik", span: "" },
  { src: "/images/bpkh-3.jpg", alt: "Replika Hajar Aswad di miniatur Ka'bah", cat: "manasik", span: "md:row-span-2" },
  { src: "/images/dtp-1.jpg", alt: "Pemotongan pita peresmian masjid", cat: "acara", span: "" },
  { src: "/images/bpkh-4.jpg", alt: "Serah terima Program Kemaslahatan BPKH", cat: "acara", span: "" },
];

export const DONATION = {
  bank: {
    name: "Bank Syariah Indonesia",
    code: "451 (BSI)",
    number: "7500170071",
    holder: "Yayasan Masjid Pantai Nusantara",
    isSample: false,
  },
  overallProgress: {
    percent: 82,
    label: "Progres Pembangunan & Sarana Kawasan Masjid",
    subtitle: "Bangunan utama 2 lantai & Bali Manasik Center telah beroperasi; saat ini fokus pada penyelesaian menara, tata suara, pencahayaan pesisir, dan dakwah UMKM.",
    milestones: [
      { label: "Bangunan Utama 2 Lantai & Kubah", percent: 100, status: "Tuntas" },
      { label: "Bali Manasik Center (40 Are) & 7 Sumur Bor", percent: 95, status: "Beroperasi" },
      { label: "Menara, Tata Suara & Pencahayaan Pesisir", percent: 65, status: "Dalam Penyelesaian" },
      { label: "Energi Surya & Pemberdayaan UMKM Pesisir", percent: 50, status: "Berjalan" },
    ],
  },
  uses: [
    { title: "Penyempurnaan bangunan", desc: "Menara, tata suara, dan pencahayaan masjid yang masih dalam tahap penyelesaian." },
    { title: "Operasional & dakwah", desc: "Kebersihan, listrik, imam & muadzin, kajian rutin, dan TPQ." },
    { title: "Program 5E", desc: "Manasik haji, festival budaya, UMKM pesisir, dan masjid hijau bertenaga surya." },
  ],
};

export const DONATION_PROJECTS_FALLBACK = [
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

export const NEWS_FALLBACK = [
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

export const AGENDA_FALLBACK = [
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

export const PRAYER_TIMINGS_FALLBACK = [
  { key: "imsak", name: "Imsak", arabic: "إمساك", time: "04:19" },
  { key: "subuh", name: "Subuh", arabic: "الفجر", time: "04:29" },
  { key: "terbit", name: "Terbit", arabic: "الشروق", time: "05:45" },
  { key: "dzuhur", name: "Dzuhur", arabic: "الظهر", time: "11:58" },
  { key: "ashar", name: "Ashar", arabic: "العصر", time: "15:18" },
  { key: "maghrib", name: "Maghrib", arabic: "المغرب", time: "18:11" },
  { key: "isya", name: "Isya", arabic: "العشاء", time: "19:23" },
];

export const CONTACT_SUBJECTS = [
  "Informasi Umum",
  "Jadwal Manasik Haji",
  "Kunjungan Rombongan",
  "Donasi & Konfirmasi Transfer",
  "Kerja Sama & Media",
];

export const VISIT_INFO = [
  { title: "Alamat", lines: ["Desa Cupel, Kec. Negara", "Kabupaten Jembrana, Bali 82218"] },
  { title: "Waktu kunjung", lines: ["Terbuka setiap hari untuk jamaah & pengunjung", "Manasik rombongan dengan reservasi"] },
  { title: "Rute", lines: ["±15 menit dari pusat Kota Negara", "±45 menit dari Pelabuhan Gilimanuk", "±3,5 jam dari Denpasar"] },
];
