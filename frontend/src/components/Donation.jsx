import {
  Copy,
  ExternalLink,
  ShieldCheck,
  Check,
  BadgeCheck,
  QrCode,
  BookOpen,
  X,
  MessageCircle,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { api, dedupeListByCollection } from "@/lib/api";
import { DONATION, DONATION_PROJECTS_FALLBACK, SITE, buildWhatsAppUrl } from "@/lib/data";
import { Reveal, SectionHeading } from "@/components/Reveal";

const fmtIDR = (amount) => {
  if (!amount || Number.isNaN(Number(amount))) return null;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(amount));
};

export const Donation = () => {
  const [copied, setCopied] = useState(false);
  const [activeQrIndex, setActiveQrIndex] = useState(0);
  const [selectedProject, setSelectedProject] = useState(null);
  const { bank, overallProgress } = DONATION;

  const { data: apiProjects } = useQuery({
    queryKey: ["donation-projects"],
    queryFn: async () => (await api.get("/donation-projects")).data,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  const projects = dedupeListByCollection(
    "donationProjects",
    Array.isArray(apiProjects) && apiProjects.length ? apiProjects : DONATION_PROJECTS_FALLBACK
  )
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const currentQrProject = projects[activeQrIndex] || projects[0] || {
    title: "Selesaikan Pembangunan Masjid Pantai Bali",
    url: SITE.kitabisa,
  };

  const copyAccount = async () => {
    try {
      await navigator.clipboard.writeText(bank.number.replace(/\s/g, ""));
      setCopied(true);
      toast.success("Nomor rekening disalin", { description: `${bank.name} · a.n. ${bank.holder}` });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Tidak dapat menyalin otomatis", { description: "Silakan salin nomor rekening secara manual." });
    }
  };

  return (
    <section id="donasi" className="dark-surface relative overflow-hidden bg-teal py-28 text-sand-50 lg:py-36" data-testid="donation-section">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -bottom-40 -right-20 h-[34rem] w-[34rem] rounded-full bg-cyan/20 blur-3xl" />
        <div className="absolute -left-20 top-10 h-[24rem] w-[24rem] rounded-full bg-gold/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-[1400px] px-6 lg:px-12">
        <div className="grid items-start gap-14 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <SectionHeading
              dark
              eyebrow="Donasi & Infaq"
              title={
                <>
                  Salurkan infaq terbaik, <em>rawat</em> rumah Allah di tepi laut.
                </>
              }
              description="Bangunan telah berdiri, namun menara, tata suara, dan pencahayaan masih dalam penyempurnaan. Setiap rupiah membantu masjid ini terus hidup—dengan ilmu, kegiatan sosial, dan pemberdayaan pesisir."
            />

            {overallProgress && (
              <Reveal delay={0.12}>
                <div
                  className="mt-10 rounded-[2rem] border border-sand-50/15 bg-navy/45 p-6 backdrop-blur-md sm:p-7"
                  data-testid="donation-progress-card"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <span className="eyebrow text-gold">Status Pembangunan & Wakaf</span>
                      <h3 className="mt-1 font-display text-2xl text-sand-50">{overallProgress.label}</h3>
                    </div>
                    <span className="font-grotesk text-3xl font-extrabold text-gold" data-testid="donation-overall-percent">
                      {overallProgress.percent}%
                    </span>
                  </div>
                  <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-sand-50/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-gold to-amber transition-all duration-1000"
                      style={{ width: `${overallProgress.percent}%` }}
                    />
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-sand-50/75">{overallProgress.subtitle}</p>

                  <div className="mt-5 grid gap-3 border-t border-sand-50/10 pt-5 sm:grid-cols-2">
                    {overallProgress.milestones.map((m) => (
                      <div key={m.label} className="rounded-2xl bg-white/[0.04] p-3.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-sand-50/90">{m.label}</span>
                          <span className="font-grotesk font-bold text-gold">{m.percent}%</span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sand-50/15">
                          <div className="h-full rounded-full bg-gold" style={{ width: `${m.percent}%` }} />
                        </div>
                        <span className="mt-1.5 block text-[11px] text-sand-50/55">{m.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </Reveal>
            )}

            <ul className="mt-10 space-y-6">
              {DONATION.uses.map((u, i) => (
                <Reveal key={u.title} delay={0.15 + i * 0.08}>
                  <li className="flex gap-5 border-t border-sand-50/15 pt-6">
                    <span className="font-grotesk text-2xl font-extrabold text-gold">0{i + 1}</span>
                    <span>
                      <span className="block font-display text-2xl">{u.title}</span>
                      <span className="mt-1 block text-sm text-sand-50/70">{u.desc}</span>
                    </span>
                  </li>
                </Reveal>
              ))}
            </ul>
          </div>

          <Reveal delay={0.2} className="lg:col-span-6">
            <div className="rounded-[2.5rem] bg-sand-50 p-7 text-navy shadow-2xl shadow-navy/30 sm:p-10" data-testid="donation-card">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="eyebrow text-teal">Transfer Bank Resmi</p>
                  <p className="mt-2 font-display text-2xl">{bank.name}</p>
                </div>
                <span className="grid h-11 w-11 place-items-center rounded-full bg-navy text-gold">
                  <ShieldCheck className="h-5 w-5" />
                </span>
              </div>

              <div className="mt-6 rounded-3xl border border-navy/10 bg-white p-6">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Nomor rekening</span>
                  {bank.code && <span className="font-semibold text-teal">Kode Bank: {bank.code}</span>}
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                  <span className="font-grotesk text-3xl font-extrabold tabular-nums tracking-wide sm:text-4xl" data-testid="donation-account-number">
                    {bank.number}
                  </span>
                  <button onClick={copyAccount} className="btn-primary !px-5 !py-3" data-testid="copy-account-button">
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Tersalin" : "Salin"}
                  </button>
                </div>
                <p className="mt-3 text-sm text-slate-600">
                  a.n. <span className="font-semibold text-navy">{bank.holder}</span>
                </p>
                {bank.isSample && (
                  <p className="mt-3 rounded-xl bg-gold/15 px-3 py-2 text-xs text-navy/80" data-testid="donation-sample-note">
                    Nomor rekening contoh—mohon dikonfirmasi & diperbarui oleh pengurus DKM sebelum dipublikasikan.
                  </p>
                )}
              </div>

              <div className="mt-6 rounded-3xl border border-navy/10 bg-white p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="eyebrow text-teal">Pilih QR Kampanye Kitabisa</span>
                  <div className="flex flex-wrap gap-1.5" data-testid="donation-qr-switcher">
                    {projects.map((proj, idx) => (
                      <button
                        key={proj.slug || idx}
                        type="button"
                        onClick={() => setActiveQrIndex(idx)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                          activeQrIndex === idx
                            ? "bg-navy text-sand-50"
                            : "bg-sand-100 text-navy/70 hover:bg-sand-200 hover:text-navy"
                        }`}
                        data-testid={`qr-switch-${proj.slug || idx}`}
                      >
                        {idx === 0 ? "Pembangunan" : idx === 1 ? "Dakwah Pesisir" : proj.title.slice(0, 14)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-[auto,1fr] sm:items-center">
                  <div className="mx-auto rounded-2xl border border-navy/10 bg-sand-50 p-3 text-center" data-testid="donation-qr">
                    <QRCodeSVG value={currentQrProject.url} size={148} bgColor="transparent" fgColor="#0B2545" level="M" />
                    <span className="mt-2 block font-grotesk text-[10px] font-bold uppercase tracking-wider text-teal">
                      Scan QR Donasi
                    </span>
                  </div>
                  <div>
                    <p className="eyebrow text-teal">Donasi Daring Terverifikasi</p>
                    <p className="mt-1.5 font-display text-2xl leading-tight" data-testid="donation-qr-title">
                      {currentQrProject.title}
                    </p>
                    <p className="mt-2 text-sm text-slate-600">
                      Kampanye resmi <span className="font-semibold text-navy">Masjid Pantai Nusantara</span> (identitas terverifikasi). Tersedia QRIS, GoPay,
                      BCA, BNI, BRI, Mandiri, BSI, & kartu kredit.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <a
                        href={currentQrProject.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-accent !px-5 !py-3"
                        data-testid="kitabisa-link"
                      >
                        Donasi via Kitabisa <ExternalLink className="h-4 w-4" />
                      </a>
                      <a
                        href={buildWhatsAppUrl(
                          `Assalamualaikum Pengurus DKM Masjid Pantai Bali, saya ingin konfirmasi transfer infaq/donasi ke rekening BSI ${bank.number} a.n. ${bank.holder}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-ghost !px-4 !py-3 text-xs"
                        data-testid="donation-whatsapp-confirm"
                      >
                        <MessageCircle className="h-4 w-4 text-teal" /> Konfirmasi via WA
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <p className="mt-6 text-center text-xs text-slate-500">
                Konfirmasi transfer dapat dikirim melalui WhatsApp DKM, formulir kontak, atau Instagram {SITE.instagramHandle}.
              </p>
            </div>
          </Reveal>
        </div>

        {/* ---------------- Specific Donation Projects (Kitabisa Campaigns) ---------------- */}
        <div id="program-donasi" className="mt-24 border-t border-sand-50/15 pt-20" data-testid="donation-projects-section">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="eyebrow text-gold">Program Penggalangan Dana Spesifik</p>
              <h3 className="mt-3 font-display text-3xl leading-tight text-sand-50 sm:text-4xl lg:text-5xl">
                Pilih <em>program kebaikan</em> yang ingin Anda dukung.
              </h3>
            </div>
            <p className="max-w-md text-sm text-sand-50/75">
              Dua gerakan kebaikan resmi yang dikelola oleh <strong className="text-sand-50">Yayasan Masjid Pantai Nusantara</strong> melalui platform Kitabisa maupun transfer langsung rekening yayasan.
            </p>
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-2" data-testid="donation-projects-grid">
            {projects.map((project, idx) => {
              const projId = project.slug || project.id || `project-${idx}`;
              const hasNumericProgress = project.collected > 0 && project.target > 0;
              const pct = hasNumericProgress
                ? Math.min(100, Math.max(8, Math.round((project.collected / project.target) * 100)))
                : 70;

              return (
                <Reveal key={projId} delay={0.12 * (idx + 1)} className="h-full">
                  <article
                    className="group flex h-full flex-col justify-between overflow-hidden rounded-[2.5rem] bg-sand-50 text-navy shadow-2xl shadow-navy/25 transition-transform duration-500 hover:-translate-y-1"
                    data-testid={`donation-project-card-${projId}`}
                  >
                    <div>
                      <div className="relative aspect-[16/9] overflow-hidden bg-navy">
                        <img
                          src={project.image}
                          alt={project.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-navy/20 to-transparent" />
                        <div className="absolute left-6 top-5 flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-gold px-3.5 py-1.5 font-grotesk text-[11px] font-bold uppercase tracking-wider text-navy">
                            {project.category}
                          </span>
                          {project.last_update && (
                            <span className="rounded-full bg-navy/80 px-3.5 py-1.5 text-xs text-sand-50 backdrop-blur-md">
                              {project.last_update}
                            </span>
                          )}
                        </div>
                        <div className="absolute bottom-4 left-6 right-6 flex items-center justify-between text-sand-50">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                            <BadgeCheck className="h-4 w-4 text-gold" /> {project.organizer} · Identitas Terverifikasi
                          </span>
                        </div>
                      </div>

                      <div className="p-7 sm:p-9">
                        <h4 className="font-display text-3xl leading-snug text-navy sm:text-4xl">
                          {project.title}
                        </h4>
                        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                          {project.summary}
                        </p>

                        {/* Progress / Donasi Tersedia box */}
                        <div className="mt-6 rounded-2xl border border-navy/10 bg-white p-5">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                              <span className="text-xs text-slate-500">Donasi tersedia / terkumpul</span>
                              <p
                                className="font-grotesk text-2xl font-extrabold text-navy"
                                data-testid={`project-collected-${projId}`}
                              >
                                {project.collected > 0 ? fmtIDR(project.collected) : project.status_label}
                              </p>
                            </div>
                            <span className="rounded-full bg-teal/10 px-3 py-1 text-xs font-semibold text-teal">
                              {project.status_label}
                            </span>
                          </div>
                          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-sand-200">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-teal to-gold transition-all duration-700"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="mt-2 text-xs text-slate-500">
                            Semakin banyak donasi yang tersedia, semakin besar manfaat yang disalurkan gerakan ini.
                          </p>
                        </div>

                        {project.highlights?.length > 0 && (
                          <div className="mt-6">
                            <p className="eyebrow text-teal">Fokus Penyaluran Program</p>
                            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                              {project.highlights.map((item) => (
                                <li key={item} className="flex items-start gap-2 text-xs font-medium text-navy/85">
                                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy/10 bg-white/60 px-7 py-5 sm:px-9">
                      <a
                        href={project.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-accent flex-1 !px-6 !py-3.5 text-center"
                        data-testid={`project-donate-link-${projId}`}
                      >
                        Donasi Sekarang <ExternalLink className="h-4 w-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setSelectedProject(project)}
                        className="btn-ghost !px-5 !py-3.5"
                        data-testid={`project-story-button-${projId}`}
                      >
                        <BookOpen className="h-4 w-4" /> Cerita & QR
                      </button>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>

      {/* Modal Cerita Penggalangan Dana & QR Kampanye */}
      <AnimatePresence>
        {selectedProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedProject(null)}
            className="fixed inset-0 z-50 grid place-items-center bg-navy/80 p-4 backdrop-blur-md sm:p-6"
            data-testid="project-story-modal"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[2.5rem] bg-sand-50 p-6 text-navy shadow-2xl sm:p-10"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="eyebrow text-teal">{selectedProject.category}</span>
                  <h3 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">{selectedProject.title}</h3>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-teal">
                    <BadgeCheck className="h-4 w-4" /> {selectedProject.organizer} (Identitas Terverifikasi)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="rounded-full border border-navy/15 p-2.5 text-navy transition-colors hover:bg-navy hover:text-sand-50"
                  aria-label="Tutup modal"
                  data-testid="project-modal-close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-6 rounded-3xl border border-navy/10 bg-white p-6">
                <p className="eyebrow text-teal">Cerita Penggalangan Dana</p>
                <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {selectedProject.story || selectedProject.summary}
                </div>
              </div>

              <div className="mt-6 grid gap-6 rounded-3xl border border-navy/10 bg-white p-6 sm:grid-cols-[auto,1fr] sm:items-center">
                <div className="mx-auto rounded-2xl border border-navy/10 bg-sand-50 p-3 text-center">
                  <QRCodeSVG value={selectedProject.url} size={140} bgColor="transparent" fgColor="#0B2545" level="M" />
                  <span className="mt-2 flex items-center justify-center gap-1 font-grotesk text-[10px] font-bold uppercase tracking-wider text-teal">
                    <QrCode className="h-3 w-3" /> Scan QR Kampanye
                  </span>
                </div>
                <div>
                  <p className="eyebrow text-teal">Cara Berdonasi (Bismillah, yuk sedekah sekarang!)</p>
                  <ol className="mt-2 list-inside list-decimal space-y-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    <li>Scan kode QR di samping atau klik tombol <strong>Donasi Sekarang</strong>.</li>
                    <li>Masukkan nominal donasi terbaik Anda.</li>
                    <li>Pilih metode pembayaran (QRIS / GoPay / Dompet Kebaikan / BCA / BNI / BRI / Mandiri / BSI / Kartu Kredit).</li>
                    <li>Atau transfer langsung ke <strong>{bank.name} {bank.number}</strong> a.n. {bank.holder}.</li>
                  </ol>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
                <button type="button" onClick={copyAccount} className="btn-ghost !px-5 !py-3">
                  <Copy className="h-4 w-4" /> Salin Rek BSI ({bank.number})
                </button>
                <a
                  href={selectedProject.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-accent !px-6 !py-3"
                  data-testid="project-modal-donate-link"
                >
                  <Sparkles className="h-4 w-4" /> Donasi Sekarang di Kitabisa <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
