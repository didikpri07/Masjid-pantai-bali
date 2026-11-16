import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Newspaper, ArrowUpRight, Calendar, Sparkles } from "lucide-react";
import { api, dedupeListByCollection } from "@/lib/api";
import { NEWS_FALLBACK } from "@/lib/data";
import { Reveal, SectionHeading } from "@/components/Reveal";

export const News = () => {
  const [selectedCategory, setSelectedCategory] = useState("Semua");

  const { data: apiNews } = useQuery({
    queryKey: ["news"],
    queryFn: async () => (await api.get("/news")).data,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  const rawList = dedupeListByCollection(
    "news",
    Array.isArray(apiNews) && apiNews.length ? apiNews : NEWS_FALLBACK
  );
  const items = rawList.slice().sort((a, b) => {
    const diff = (Number(a.order) || 1) - (Number(b.order) || 1);
    if (diff !== 0) return diff;
    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return timeB - timeA;
  });
  const categories = ["Semua", ...Array.from(new Set(items.map((item) => item.category).filter(Boolean)))];

  const filtered = selectedCategory === "Semua" ? items : items.filter((item) => item.category === selectedCategory);
  const featured = filtered[0];
  const rest = filtered.slice(1);

  return (
    <section id="berita" className="relative bg-sand-50 py-28 lg:py-36" data-testid="news-section">
      <div className="mx-auto max-w-[1400px] px-6 lg:px-12">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <SectionHeading
            eyebrow="Berita & Liputan Media"
            title={
              <>
                Kabar pesisir & <em>sorotan</em> nasional.
              </>
            }
            description="Jejak langkah pembangunan, peresmian bersama BPKH & DMI, kolaborasi wakaf sumur bor, hingga pengembangan ekosistem wisata religi pesisir di media nasional."
          />

          <Reveal delay={0.15}>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter kategori berita" data-testid="news-category-filters">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                const slug = cat.toLowerCase().replace(/[^a-z0-9]+/g, "-");
                return (
                  <button
                    key={cat}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-full px-4 py-2 text-xs font-semibold transition-all duration-300 ${
                      active
                        ? "bg-navy text-sand-50 shadow-md shadow-navy/15"
                        : "border border-navy/15 bg-white/70 text-navy/80 hover:border-navy hover:text-navy"
                    }`}
                    data-testid={`news-filter-${slug}`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </Reveal>
        </div>

        {featured && (
          <Reveal delay={0.1} className="mt-14">
            <article
              className="group relative grid overflow-hidden rounded-[2.5rem] border border-navy/10 bg-white shadow-sm transition-all duration-500 hover:border-gold/60 hover:shadow-xl lg:grid-cols-12"
              data-testid={`news-featured-${featured.id || featured.order}`}
            >
              <div className="relative min-h-[280px] overflow-hidden bg-navy lg:col-span-6 lg:min-h-[400px]">
                <img
                  src={featured.image}
                  alt={featured.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/images/bpkh-3.jpg";
                  }}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy/70 via-navy/15 to-transparent" />
                <div className="absolute left-6 top-6 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3.5 py-1.5 font-grotesk text-[11px] font-bold uppercase tracking-wider text-navy">
                    <Sparkles className="h-3.5 w-3.5" /> Liputan Utama
                  </span>
                  <span className="rounded-full bg-navy/80 px-3.5 py-1.5 text-xs font-medium text-sand-50 backdrop-blur-md">
                    {featured.category}
                  </span>
                </div>
              </div>

              <div className="flex flex-col justify-between p-8 sm:p-10 lg:col-span-6 lg:p-12">
                <div>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-teal">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-sand-100 px-3 py-1">
                      <Newspaper className="h-3.5 w-3.5" /> {featured.outlet}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <Calendar className="h-3.5 w-3.5" /> {featured.date}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-3xl leading-[1.15] text-navy sm:text-4xl">
                    {featured.title}
                  </h3>
                  <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                    {featured.excerpt}
                  </p>
                </div>

                <div className="mt-8 border-t border-navy/10 pt-6">
                  <a
                    href={featured.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary !px-6 !py-3.5"
                    data-testid="news-featured-link"
                  >
                    Baca Liputan di {featured.outlet} <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </article>
          </Reveal>
        )}

        {rest.length > 0 && (
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3" data-testid="news-grid">
            {rest.map((item, idx) => {
              const itemKey = item.id || `news-${idx}`;
              return (
                <Reveal key={itemKey} delay={0.08 * (idx + 1)} className="h-full">
                  <article
                    className="group flex h-full flex-col justify-between overflow-hidden rounded-[2rem] border border-navy/10 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-gold/60 hover:shadow-xl"
                    data-testid={`news-card-${itemKey}`}
                  >
                    <div>
                      <div className="relative aspect-[16/10] overflow-hidden bg-navy">
                        <img
                          src={item.image}
                          alt={item.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = "/images/dtp-1.jpg";
                          }}
                          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-navy/60 via-transparent to-transparent" />
                        <span className="absolute left-4 top-4 rounded-full bg-sand-50/90 px-3 py-1 font-grotesk text-[10px] font-bold uppercase tracking-wider text-navy backdrop-blur-md">
                          {item.category}
                        </span>
                      </div>

                      <div className="p-6 sm:p-7">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-teal">{item.outlet}</span>
                          <span>{item.date}</span>
                        </div>
                        <h3 className="mt-3 font-display text-2xl leading-snug text-navy group-hover:text-azure">
                          {item.title}
                        </h3>
                        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600">
                          {item.excerpt}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 pb-6 pt-2 sm:px-7">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy transition-colors group-hover:text-teal"
                        data-testid={`news-link-${itemKey}`}
                      >
                        Baca Selengkapnya <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </a>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
