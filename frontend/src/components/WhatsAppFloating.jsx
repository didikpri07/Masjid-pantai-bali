import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MessageCircle, X, ExternalLink, HeartHandshake, Compass, Users } from "lucide-react";
import { buildWhatsAppUrl, SITE } from "@/lib/data";

const QUICK_TOPICS = [
  {
    key: "donasi",
    label: "Konfirmasi Donasi & Infaq",
    desc: `Konfirmasi transfer BSI ${SITE.name}`,
    icon: HeartHandshake,
    message:
      "Assalamualaikum Pengurus DKM Masjid Pantai Bali, saya ingin melakukan konfirmasi transfer donasi/infaq ke rekening BSI 7500170071 a.n. Yayasan Masjid Pantai Nusantara.",
  },
  {
    key: "manasik",
    label: "Reservasi Manasik Haji",
    desc: "Jadwal KBIH, sekolah, atau travel umrah",
    icon: Compass,
    message:
      "Assalamualaikum Pengurus DKM Masjid Pantai Bali, kami ingin menanyakan jadwal dan prosedur reservasi simulasi Manasik Haji Terpadu di Bali Manasik Center.",
  },
  {
    key: "kunjungan",
    label: "Kunjungan Rombongan & Umum",
    desc: "Informasi fasilitas, kajian & wisata religi",
    icon: Users,
    message:
      "Assalamualaikum Pengurus DKM Masjid Pantai Bali, kami berencana melakukan kunjungan rombongan ke Masjid Pantai Bali (Desa Cupel, Jembrana) dan mohon informasi lebih lanjut.",
  },
];

export const WhatsAppFloating = () => {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-6 left-6 z-40" data-testid="whatsapp-floating-widget">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="mb-3 w-[320px] overflow-hidden rounded-3xl border border-navy/15 bg-sand-50 shadow-2xl shadow-navy/25 sm:w-[350px]"
            data-testid="whatsapp-floating-menu"
          >
            <div className="bg-navy p-5 text-sand-50">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="eyebrow text-gold">Layanan Jamaah & Donatur</span>
                  <h4 className="mt-1 font-display text-2xl">DKM Masjid Pantai Bali</h4>
                  <p className="mt-1 text-xs text-sand-50/70">
                    Pilih topik pesan untuk terhubung langsung via WhatsApp.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup menu WhatsApp"
                  className="rounded-full bg-white/10 p-1.5 text-sand-50/80 transition-colors hover:bg-white/20 hover:text-white"
                  data-testid="whatsapp-floating-close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="divide-y divide-navy/10 bg-white p-3">
              {QUICK_TOPICS.map((topic) => {
                const Icon = topic.icon;
                return (
                  <a
                    key={topic.key}
                    href={buildWhatsAppUrl(topic.message)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-3.5 rounded-2xl p-3 transition-colors hover:bg-sand-100/80"
                    data-testid={`whatsapp-topic-${topic.key}`}
                  >
                    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal/10 text-teal">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="flex-1">
                      <span className="flex items-center justify-between text-sm font-semibold text-navy">
                        {topic.label}
                        <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">{topic.desc}</span>
                    </span>
                  </a>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="group flex items-center gap-3 rounded-full border border-white/20 bg-[#0F4C5C] px-5 py-3.5 text-sm font-semibold text-sand-50 shadow-xl shadow-navy/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-navy"
        aria-label="Hubungi via WhatsApp"
        data-testid="whatsapp-floating-button"
      >
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-gold" />
        </span>
        <MessageCircle className="h-4 w-4 text-gold" />
        <span>Chat DKM via WhatsApp</span>
      </button>
    </div>
  );
};
