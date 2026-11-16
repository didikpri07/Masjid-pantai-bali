import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  LogOut,
  Inbox,
  CalendarDays,
  HeartHandshake,
  Newspaper,
  Trash2,
  MailOpen,
  Mail,
  Plus,
  Pencil,
  X,
  Check,
  ExternalLink,
  Sparkles,
  Loader2,
  Link2,
  RotateCcw,
} from "lucide-react";
import { api, formatApiError, extractNewsFromUrl, dedupeListByCollection } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/Logo";

const fmtDate = (iso) => {
  try {
    return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
};

const EMPTY_AGENDA = { title: "", category: "rutin", when: "", description: "", highlights: "", order: 0 };
const EMPTY_PROJECT = {
  slug: "",
  title: "",
  category: "Pembangunan & Wakaf",
  organizer: "Masjid Pantai Nusantara",
  verified: true,
  url: "https://kitabisa.com/campaign/",
  image: "/images/kitabisa-1.jpg",
  summary: "",
  story: "",
  collected: 0,
  target: 50000000,
  status_label: "Donasi Terbuka",
  last_update: "",
  highlights: "",
  order: 1,
};
const EMPTY_NEWS = {
  title: "",
  outlet: "",
  date: "",
  category: "Liputan Media",
  excerpt: "",
  url: "",
  image: "/images/dtp-1.jpg",
  order: 1,
};

function MessagesTab() {
  const qc = useQueryClient();
  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["admin-contacts"],
    queryFn: async () => (await api.get("/contact")).data,
    refetchOnMount: "always",
    refetchInterval: 30000,
  });

  const markRead = useMutation({
    mutationFn: ({ id, read }) => api.patch(`/admin/contacts/${id}`, { read }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-contacts"] }),
    onError: (e) => toast.error("Gagal memperbarui", { description: formatApiError(e.response?.data?.detail) }),
  });
  const remove = useMutation({
    mutationFn: (id) => api.delete(`/admin/contacts/${id}`),
    onSuccess: () => {
      toast.success("Pesan dihapus");
      qc.invalidateQueries({ queryKey: ["admin-contacts"] });
    },
    onError: (e) => toast.error("Gagal menghapus", { description: formatApiError(e.response?.data?.detail) }),
  });

  const safeMessages = Array.isArray(messages) ? messages : [];
  const unread = safeMessages.filter((m) => !m.read).length;

  if (isLoading) return <p className="text-sm text-slate-500" data-testid="messages-loading">Memuat pesan…</p>;

  return (
    <div data-testid="messages-tab">
      <div className="mb-6 flex items-center gap-3">
        <p className="font-grotesk text-4xl font-extrabold text-navy" data-testid="messages-total">{safeMessages.length}</p>
        <p className="text-sm text-slate-500">
          total pesan
          {unread > 0 && <span className="ml-2 rounded-full bg-gold px-2.5 py-1 text-xs font-semibold text-navy" data-testid="messages-unread">{unread} belum dibaca</span>}
        </p>
      </div>

      {safeMessages.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-navy/15 p-12 text-center text-slate-500" data-testid="messages-empty">
          Belum ada pesan masuk.
        </div>
      ) : (
        <div className="space-y-4">
          {safeMessages.map((m) => (
            <article
              key={m.id}
              className={`rounded-3xl border p-6 transition-colors ${m.read ? "border-navy/10 bg-white" : "border-gold bg-gold/[0.06]"}`}
              data-testid={`message-card-${m.id}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-2xl text-navy">{m.name}</h3>
                    {!m.read && <span className="h-2 w-2 rounded-full bg-gold" />}
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {m.contact} · <span className="font-medium text-teal">{m.subject}</span>
                  </p>
                </div>
                <span className="text-xs text-slate-400">{fmtDate(m.created_at)}</span>
              </div>
              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">{m.message}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  onClick={() => markRead.mutate({ id: m.id, read: !m.read })}
                  className="inline-flex items-center gap-2 rounded-full border border-navy/15 px-4 py-2 text-xs font-semibold text-navy transition-colors hover:border-navy hover:bg-navy hover:text-sand-50"
                  data-testid={`message-toggle-read-${m.id}`}
                >
                  {m.read ? <Mail className="h-3.5 w-3.5" /> : <MailOpen className="h-3.5 w-3.5" />}
                  {m.read ? "Tandai belum dibaca" : "Tandai sudah dibaca"}
                </button>
                <a
                  href={m.contact.includes("@") ? `mailto:${m.contact}` : `https://wa.me/${m.contact.replace(/[^0-9]/g, "").replace(/^0/, "62")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-navy/15 px-4 py-2 text-xs font-semibold text-navy transition-colors hover:border-teal hover:bg-teal hover:text-sand-50"
                  data-testid={`message-reply-${m.id}`}
                >
                  Balas <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  onClick={() => window.confirm("Hapus pesan ini?") && remove.mutate(m.id)}
                  className="inline-flex items-center gap-2 rounded-full border border-terracotta/30 px-4 py-2 text-xs font-semibold text-terracotta transition-colors hover:bg-terracotta hover:text-sand-50"
                  data-testid={`message-delete-${m.id}`}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Hapus
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function AgendaForm({ initial, onDone }) {
  const qc = useQueryClient();
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState(
    initial
      ? { ...initial, highlights: (initial.highlights || []).join("\n") }
      : EMPTY_AGENDA,
  );
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const payload = () => ({
    title: form.title.trim(),
    category: form.category,
    when: form.when.trim(),
    description: form.description.trim(),
    highlights: form.highlights.split("\n").map((s) => s.trim()).filter(Boolean),
    order: Number(form.order) || 0,
  });

  const save = useMutation({
    mutationFn: () => (isEdit ? api.put(`/agenda/${initial.id}`, payload()) : api.post("/agenda", payload())),
    onSuccess: () => {
      toast.success(isEdit ? "Agenda diperbarui" : "Agenda ditambahkan");
      qc.invalidateQueries({ queryKey: ["admin-agenda"] });
      qc.invalidateQueries({ queryKey: ["agenda"] });
      onDone();
    },
    onError: (e) => toast.error("Gagal menyimpan", { description: formatApiError(e.response?.data?.detail) }),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="rounded-3xl border border-navy/15 bg-white p-6"
      data-testid="agenda-form"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="eyebrow text-teal">Judul</span>
          <input required minLength={2} value={form.title} onChange={set("title")} className="field mt-2" data-testid="agenda-title-input" />
        </label>
        <label className="block">
          <span className="eyebrow text-teal">Kategori</span>
          <select value={form.category} onChange={set("category")} className="field mt-2 appearance-none" data-testid="agenda-category-select">
            <option value="rutin">Kegiatan Rutin</option>
            <option value="tahunan">Agenda Tahunan</option>
          </select>
        </label>
        <label className="block">
          <span className="eyebrow text-teal">Urutan</span>
          <input type="number" value={form.order} onChange={set("order")} className="field mt-2" data-testid="agenda-order-input" />
        </label>
        <label className="block sm:col-span-2">
          <span className="eyebrow text-teal">Waktu / Jadwal</span>
          <input value={form.when} onChange={set("when")} placeholder="mis. Setiap Ahad · 06.30 WITA" className="field mt-2" data-testid="agenda-when-input" />
        </label>
        <label className="block sm:col-span-2">
          <span className="eyebrow text-teal">Deskripsi</span>
          <textarea rows={3} value={form.description} onChange={set("description")} className="field mt-2 resize-none" data-testid="agenda-description-input" />
        </label>
        <label className="block sm:col-span-2">
          <span className="eyebrow text-teal">Sorotan acara (satu per baris — untuk agenda tahunan)</span>
          <textarea rows={4} value={form.highlights} onChange={set("highlights")} placeholder={"Pawai obor\nBalap jukung\nBazar UMKM"} className="field mt-2 resize-none" data-testid="agenda-highlights-input" />
        </label>
      </div>
      <div className="mt-6 flex gap-3">
        <button type="submit" disabled={save.isPending} className="btn-primary !px-6 !py-3 disabled:opacity-70" data-testid="agenda-save-button">
          <Check className="h-4 w-4" /> {isEdit ? "Simpan Perubahan" : "Tambah Agenda"}
        </button>
        <button type="button" onClick={onDone} className="btn-ghost !px-6 !py-3" data-testid="agenda-cancel-button">
          <X className="h-4 w-4" /> Batal
        </button>
      </div>
    </form>
  );
}

function AgendaTab() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);
  const { data: rawItems = [], isLoading } = useQuery({
    queryKey: ["admin-agenda"],
    queryFn: async () => (await api.get("/agenda")).data,
  });
  const items = dedupeListByCollection("agenda", Array.isArray(rawItems) ? rawItems : []);

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/agenda/${id}`),
    onSuccess: () => {
      toast.success("Agenda dihapus");
      qc.invalidateQueries({ queryKey: ["admin-agenda"] });
      qc.invalidateQueries({ queryKey: ["agenda"] });
    },
    onError: (e) => toast.error("Gagal menghapus", { description: formatApiError(e.response?.data?.detail) }),
  });

  const restoreDefaults = useMutation({
    mutationFn: () => api.post("/agenda/restore"),
    onSuccess: () => {
      toast.success("Agenda bawaan berhasil dipulihkan & dirapikan");
      qc.invalidateQueries({ queryKey: ["admin-agenda"] });
      qc.invalidateQueries({ queryKey: ["agenda"] });
    },
    onError: (e) => toast.error("Gagal memulihkan agenda", { description: formatApiError(e.response?.data?.detail) }),
  });

  return (
    <div data-testid="agenda-tab">
      {editing !== null ? (
        <AgendaForm initial={editing.id ? editing : null} onDone={() => setEditing(null)} />
      ) : (
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <button onClick={() => setEditing({})} className="btn-accent" data-testid="agenda-add-button">
            <Plus className="h-4 w-4" /> Tambah Agenda
          </button>
          <button
            type="button"
            disabled={restoreDefaults.isPending}
            onClick={() => restoreDefaults.mutate()}
            className="btn-ghost !px-4 !py-3 text-xs"
            data-testid="agenda-restore-button"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Pulihkan Agenda Bawaan
          </button>
        </div>
      )}

      {isLoading ? (
        <p className="mt-6 text-sm text-slate-500">Memuat agenda…</p>
      ) : (
        <div className="mt-6 space-y-4">
          {items.map((it) => (
            <article key={it.id} className="rounded-3xl border border-navy/10 bg-white p-6" data-testid={`agenda-card-${it.id}`}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className={`eyebrow ${it.category === "tahunan" ? "text-amber" : "text-teal"}`}>
                    {it.category === "tahunan" ? "Agenda Tahunan" : "Kegiatan Rutin"} · #{it.order}
                  </span>
                  <h3 className="mt-1 font-display text-2xl text-navy">{it.title}</h3>
                  {it.when && <p className="mt-1 text-sm font-medium text-slate-500">{it.when}</p>}
                  {it.description && <p className="mt-2 max-w-2xl text-sm text-slate-600">{it.description}</p>}
                  {it.highlights?.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {it.highlights.map((h) => (
                        <li key={h} className="rounded-full bg-sand-100 px-3 py-1 text-xs text-navy">{h}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setEditing(it)} className="grid h-10 w-10 place-items-center rounded-full border border-navy/15 text-navy transition-colors hover:border-navy hover:bg-navy hover:text-sand-50" data-testid={`agenda-edit-${it.id}`}>
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button onClick={() => window.confirm("Hapus agenda ini?") && remove.mutate(it.id)} className="grid h-10 w-10 place-items-center rounded-full border border-terracotta/30 text-terracotta transition-colors hover:bg-terracotta hover:text-sand-50" data-testid={`agenda-delete-${it.id}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function DonationProjectsTab() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);
  const { data: rawItems = [], isLoading } = useQuery({
    queryKey: ["admin-donation-projects"],
    queryFn: async () => (await api.get("/donation-projects")).data,
  });
  const items = dedupeListByCollection("donationProjects", Array.isArray(rawItems) ? rawItems : []);

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/donation-projects/${id}`),
    onSuccess: () => {
      toast.success("Program donasi dihapus");
      qc.invalidateQueries({ queryKey: ["admin-donation-projects"] });
      qc.invalidateQueries({ queryKey: ["donation-projects"] });
    },
    onError: (e) => toast.error("Gagal menghapus", { description: formatApiError(e.response?.data?.detail) }),
  });

  const restoreDefaults = useMutation({
    mutationFn: () => api.post("/donation-projects/restore"),
    onSuccess: () => {
      toast.success("Program donasi bawaan berhasil dipulihkan & duplikat dibersihkan");
      qc.invalidateQueries({ queryKey: ["admin-donation-projects"] });
      qc.invalidateQueries({ queryKey: ["donation-projects"] });
    },
    onError: (e) => toast.error("Gagal memulihkan program donasi", { description: formatApiError(e.response?.data?.detail) }),
  });

  return (
    <div data-testid="donation-projects-tab">
      {editing !== null ? (
        <DonationProjectForm initial={editing.id ? editing : null} onDone={() => setEditing(null)} />
      ) : (
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <button onClick={() => setEditing({})} className="btn-accent" data-testid="project-add-button">
            <Plus className="h-4 w-4" /> Tambah Program Donasi
          </button>
          <button
            type="button"
            disabled={restoreDefaults.isPending}
            onClick={() => restoreDefaults.mutate()}
            className="btn-ghost !px-4 !py-3 text-xs"
            data-testid="project-restore-button"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Kembalikan Program Bawaan
          </button>
        </div>
      )}

      {isLoading ? (
        <p className="mt-6 text-sm text-slate-500">Memuat program donasi…</p>
      ) : (
        <div className="mt-6 space-y-4">
          {items.map((it) => (
            <article key={it.id} className="rounded-3xl border border-navy/10 bg-white p-6" data-testid={`admin-project-card-${it.id}`}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="eyebrow text-teal">{it.category} · #{it.order}</span>
                  <h3 className="mt-1 font-display text-2xl text-navy">{it.title}</h3>
                  <p className="mt-1 text-xs font-medium text-slate-500">{it.status_label} · {it.url}</p>
                  <p className="mt-2 max-w-2xl text-sm text-slate-600">{it.summary}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setEditing(it)} className="grid h-10 w-10 place-items-center rounded-full border border-navy/15 text-navy transition-colors hover:border-navy hover:bg-navy hover:text-sand-50" data-testid={`project-edit-${it.id}`}>
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button onClick={() => window.confirm("Hapus program donasi ini?") && remove.mutate(it.id)} className="grid h-10 w-10 place-items-center rounded-full border border-terracotta/30 text-terracotta transition-colors hover:bg-terracotta hover:text-sand-50" data-testid={`project-delete-${it.id}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function DonationProjectForm({ initial, onDone }) {
  const qc = useQueryClient();
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState(
    initial ? { ...initial, highlights: (initial.highlights || []).join("\n") } : EMPTY_PROJECT
  );
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const payload = () => ({
    slug: form.slug.trim() || form.title.toLowerCase().replace(/[^a-z0-9]+/g, ""),
    title: form.title.trim(),
    category: form.category.trim(),
    organizer: form.organizer.trim(),
    verified: true,
    url: form.url.trim(),
    image: form.image.trim() || "/images/kitabisa-1.jpg",
    summary: form.summary.trim(),
    story: form.story.trim(),
    collected: Number(form.collected) || 0,
    target: Number(form.target) || 0,
    status_label: form.status_label.trim() || "Donasi Terbuka",
    last_update: form.last_update.trim(),
    highlights: form.highlights.split("\n").map((s) => s.trim()).filter(Boolean),
    order: Number(form.order) || 1,
  });

  const save = useMutation({
    mutationFn: () =>
      isEdit ? api.put(`/donation-projects/${initial.id}`, payload()) : api.post("/donation-projects", payload()),
    onSuccess: () => {
      toast.success(isEdit ? "Program donasi diperbarui" : "Program donasi ditambahkan");
      qc.invalidateQueries({ queryKey: ["admin-donation-projects"] });
      qc.invalidateQueries({ queryKey: ["donation-projects"] });
      onDone();
    },
    onError: (e) => toast.error("Gagal menyimpan", { description: formatApiError(e.response?.data?.detail) }),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="rounded-3xl border border-navy/15 bg-white p-6"
      data-testid="donation-project-form"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="eyebrow text-teal">Judul Kampanye / Program</span>
          <input required minLength={2} value={form.title} onChange={set("title")} className="field mt-2" />
        </label>
        <label className="block">
          <span className="eyebrow text-teal">Slug ID</span>
          <input required minLength={2} value={form.slug} onChange={set("slug")} placeholder="sedekahmasjidpantaibali" className="field mt-2" />
        </label>
        <label className="block">
          <span className="eyebrow text-teal">Kategori</span>
          <input required value={form.category} onChange={set("category")} className="field mt-2" />
        </label>
        <label className="block sm:col-span-2">
          <span className="eyebrow text-teal">Link Kampanye Kitabisa</span>
          <input required value={form.url} onChange={set("url")} className="field mt-2" />
        </label>
        <label className="block">
          <span className="eyebrow text-teal">Dana Terkumpul / Tersedia (Rp)</span>
          <input type="number" value={form.collected} onChange={set("collected")} className="field mt-2" />
        </label>
        <label className="block">
          <span className="eyebrow text-teal">Target Dana (Rp)</span>
          <input type="number" value={form.target} onChange={set("target")} className="field mt-2" />
        </label>
        <label className="block">
          <span className="eyebrow text-teal">Label Status</span>
          <input value={form.status_label} onChange={set("status_label")} className="field mt-2" />
        </label>
        <label className="block">
          <span className="eyebrow text-teal">Path Foto Sampul</span>
          <input value={form.image} onChange={set("image")} placeholder="/images/kitabisa-1.jpg" className="field mt-2" />
        </label>
        <label className="block sm:col-span-2">
          <span className="eyebrow text-teal">Ringkasan Singkat</span>
          <textarea required rows={2} value={form.summary} onChange={set("summary")} className="field mt-2 resize-none" />
        </label>
        <label className="block sm:col-span-2">
          <span className="eyebrow text-teal">Cerita Lengkap Penggalangan Dana</span>
          <textarea rows={4} value={form.story} onChange={set("story")} className="field mt-2 resize-none" />
        </label>
        <label className="block sm:col-span-2">
          <span className="eyebrow text-teal">Fokus Penyaluran (satu per baris)</span>
          <textarea rows={3} value={form.highlights} onChange={set("highlights")} className="field mt-2 resize-none" />
        </label>
      </div>
      <div className="mt-6 flex gap-3">
        <button type="submit" disabled={save.isPending} className="btn-primary !px-6 !py-3 disabled:opacity-70">
          <Check className="h-4 w-4" /> {isEdit ? "Simpan Perubahan" : "Tambah Program"}
        </button>
        <button type="button" onClick={onDone} className="btn-ghost !px-6 !py-3">
          <X className="h-4 w-4" /> Batal
        </button>
      </div>
    </form>
  );
}

async function fetchExtractedNews(url, nextOrder = 1) {
  try {
    const { data } = await api.post("/news/extract", { url });
    if (data && data.title) return { ...data, order: data.order || nextOrder || 1 };
  } catch {
    // Fallback to client-side extractor if backend endpoint is unreachable
  }
  return extractNewsFromUrl(url, nextOrder || 1);
}

function NewsTab() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [quickUrl, setQuickUrl] = useState("");
  const [extracting, setExtracting] = useState(false);

  const { data: rawItems = [], isLoading } = useQuery({
    queryKey: ["admin-news"],
    queryFn: async () => (await api.get("/news")).data,
  });

  const safeRaw = dedupeListByCollection("news", Array.isArray(rawItems) ? rawItems : []);
  const items = safeRaw.slice().sort(
    (a, b) => (Number(a.order) || 1) - (Number(b.order) || 1) || new Date(b.created_at || 0) - new Date(a.created_at || 0)
  );

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/news/${id}`),
    onSuccess: () => {
      toast.success("Berita dihapus");
      qc.invalidateQueries({ queryKey: ["admin-news"] });
      qc.invalidateQueries({ queryKey: ["news"] });
    },
    onError: (e) => toast.error("Gagal menghapus", { description: formatApiError(e.response?.data?.detail) }),
  });

  const restoreDefaults = useMutation({
    mutationFn: () => api.post("/news/restore"),
    onSuccess: () => {
      toast.success("Berita bawaan berhasil dipulihkan & duplikat dibersihkan");
      qc.invalidateQueries({ queryKey: ["admin-news"] });
      qc.invalidateQueries({ queryKey: ["news"] });
    },
    onError: (e) => toast.error("Gagal memulihkan berita", { description: formatApiError(e.response?.data?.detail) }),
  });

  const handleQuickExtractAndSave = async (e) => {
    e?.preventDefault();
    if (!quickUrl.trim()) {
      toast.error("Masukkan URL artikel berita terlebih dahulu");
      return;
    }
    setExtracting(true);
    try {
      const extracted = await fetchExtractedNews(quickUrl.trim(), 1);
      await api.post("/news", extracted);
      toast.success("Berita berhasil ditarik & disimpan sebagai Liputan Utama!", {
        description: `${extracted.outlet} · "${extracted.title}"`,
      });
      setQuickUrl("");
      qc.invalidateQueries({ queryKey: ["admin-news"] });
      qc.invalidateQueries({ queryKey: ["news"] });
    } catch (err) {
      toast.error("Gagal menarik berita dari URL", {
        description: err.message || formatApiError(err.response?.data?.detail),
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleExtractToForm = async () => {
    if (!quickUrl.trim()) {
      toast.error("Masukkan URL artikel berita terlebih dahulu");
      return;
    }
    setExtracting(true);
    try {
      const extracted = await fetchExtractedNews(quickUrl.trim(), 1);
      setEditing(extracted);
      setQuickUrl("");
      toast.success("Data artikel berhasil diambil", {
        description: "Silakan tinjau judul, sumber, tanggal, kategori, foto, dan ringkasan sebelum menyimpan.",
      });
    } catch (err) {
      toast.error("Gagal menarik data artikel", {
        description: err.message || formatApiError(err.response?.data?.detail),
      });
    } finally {
      setExtracting(false);
    }
  };

  return (
    <div data-testid="news-tab">
      {editing !== null ? (
        <NewsForm
          initial={editing.id ? editing : editing.url ? editing : null}
          nextOrder={1}
          onDone={() => setEditing(null)}
        />
      ) : (
        <div className="mb-8 space-y-4">
          <div
            className="rounded-3xl border border-gold/40 bg-gradient-to-br from-navy to-[#1b4965] p-6 text-sand-50 shadow-lg"
            data-testid="news-url-extractor-box"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-grotesk text-xs font-bold uppercase tracking-wider text-gold">
                <Sparkles className="h-4 w-4" /> Tambah Berita Otomatis dari URL Artikel
              </span>
              <span className="text-xs text-sand-50/70">
                Otomatis mengambil Judul, Media, Tanggal, Kategori, Foto & Ringkasan (Default Liputan Utama Teratas)
              </span>
            </div>

            <form onSubmit={handleQuickExtractAndSave} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-navy/50" />
                <input
                  type="url"
                  required
                  value={quickUrl}
                  onChange={(e) => setQuickUrl(e.target.value)}
                  placeholder="Tempel link artikel berita (mis. https://ruzkaindonesia.id/... atau https://www.detik.com/...)"
                  className="w-full rounded-2xl border border-white/20 bg-sand-50 py-3.5 pl-11 pr-4 text-sm text-navy placeholder:text-slate-400 focus:border-gold focus:outline-none"
                  data-testid="news-quick-url-input"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={extracting}
                  className="btn-accent !px-5 !py-3.5 disabled:opacity-60"
                  data-testid="news-quick-submit-button"
                >
                  {extracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  Submit URL & Simpan
                </button>
                <button
                  type="button"
                  disabled={extracting}
                  onClick={handleExtractToForm}
                  className="inline-flex items-center gap-2 rounded-full border border-sand-50/30 bg-white/10 px-5 py-3.5 text-xs font-semibold text-sand-50 transition-colors hover:bg-white/20 disabled:opacity-60"
                  data-testid="news-extract-review-button"
                >
                  Tarik ke Form & Tinjau
                </button>
              </div>
            </form>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-sand-50/75">
              <span>Coba contoh URL:</span>
              <button
                type="button"
                onClick={() =>
                  setQuickUrl(
                    "https://ruzkaindonesia.id/peresmian-replika-sumur-zam-zam-dan-7-sumur-bor-di-bali/"
                  )
                }
                className="rounded-full border border-sand-50/25 bg-white/10 px-3 py-1 text-[11px] hover:border-gold hover:text-gold"
                data-testid="news-sample-url-ruzka"
              >
                + Contoh Ruzka Indonesia (Wakaf Sumur Zam-Zam)
              </button>
              <button
                type="button"
                onClick={() =>
                  setQuickUrl(
                    "https://www.detik.com/bali/berita/2026/02/10/masjid-pantai-bali-jembrana-punya-miniatur-kabah-dan-manasik-haji-terpadu"
                  )
                }
                className="rounded-full border border-sand-50/25 bg-white/10 px-3 py-1 text-[11px] hover:border-gold hover:text-gold"
                data-testid="news-sample-url-detik"
              >
                + Contoh Detik.com
              </button>
              <button
                type="button"
                onClick={() =>
                  setQuickUrl(
                    "https://bali.antaranews.com/berita/2026/08/18/festival-budaya-pesisir-masjid-pantai-bali-gerakkan-umkm-halal-jembrana"
                  )
                }
                className="rounded-full border border-sand-50/25 bg-white/10 px-3 py-1 text-[11px] hover:border-gold hover:text-gold"
                data-testid="news-sample-url-antara"
              >
                + Contoh ANTARA Bali
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">Atau tambahkan / edit data liputan secara manual:</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={restoreDefaults.isPending}
                onClick={() => restoreDefaults.mutate()}
                className="btn-ghost !px-4 !py-2 text-xs"
                data-testid="news-restore-button"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Pulihkan Berita Bawaan
              </button>
              <button onClick={() => setEditing({ order: 1 })} className="btn-ghost !px-4 !py-2 text-xs" data-testid="news-add-button">
                <Plus className="h-3.5 w-3.5" /> Form Manual Lengkap
              </button>
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <p className="mt-6 text-sm text-slate-500">Memuat berita…</p>
      ) : (
        <div className="mt-6 space-y-4">
          {items.map((it, idx) => (
            <article key={it.id} className="rounded-3xl border border-navy/10 bg-white p-5 sm:p-6" data-testid={`admin-news-card-${it.id}`}>
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  {it.image && (
                    <img
                      src={it.image}
                      alt={it.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "/images/dtp-1.jpg";
                      }}
                      className="h-24 w-full shrink-0 rounded-2xl bg-navy object-cover sm:w-36"
                    />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {idx === 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-navy">
                          <Sparkles className="h-3 w-3" /> Liputan Utama
                        </span>
                      )}
                      <span className="eyebrow text-teal">{it.outlet} · {it.date}</span>
                      {it.category && (
                        <span className="rounded-full bg-sand-100 px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                          {it.category}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 font-display text-2xl text-navy">{it.title}</h3>
                    <p className="mt-2 max-w-2xl text-sm text-slate-600">{it.excerpt}</p>
                    {it.url && (
                      <a
                        href={it.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline"
                      >
                        Lihat artikel sumber <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button onClick={() => setEditing(it)} className="grid h-10 w-10 place-items-center rounded-full border border-navy/15 text-navy transition-colors hover:border-navy hover:bg-navy hover:text-sand-50" data-testid={`news-edit-${it.id}`}>
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button onClick={() => window.confirm("Hapus berita ini?") && remove.mutate(it.id)} className="grid h-10 w-10 place-items-center rounded-full border border-terracotta/30 text-terracotta transition-colors hover:bg-terracotta hover:text-sand-50" data-testid={`news-delete-${it.id}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function NewsForm({ initial, nextOrder = 1, onDone }) {
  const qc = useQueryClient();
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState(initial ? { ...EMPTY_NEWS, ...initial } : { ...EMPTY_NEWS, order: nextOrder || 1 });
  const [extracting, setExtracting] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleExtractFromUrl = async () => {
    if (!form.url.trim()) {
      toast.error("Masukkan URL Artikel Sumber terlebih dahulu");
      return;
    }
    setExtracting(true);
    try {
      const extracted = await fetchExtractedNews(form.url.trim(), 1);
      setForm((prev) => ({
        ...prev,
        title: extracted.title || prev.title,
        outlet: extracted.outlet || prev.outlet,
        date: extracted.date || prev.date,
        category: extracted.category || prev.category,
        image: extracted.image || prev.image,
        excerpt: extracted.excerpt || prev.excerpt,
        url: extracted.url || prev.url,
        order: prev.order || 1,
      }));
      toast.success("Data artikel berhasil ditarik!", {
        description: `${extracted.outlet} · ${extracted.date}`,
      });
    } catch (err) {
      toast.error("Gagal mengambil data dari URL", {
        description: err.message || "Periksa format URL artikel.",
      });
    } finally {
      setExtracting(false);
    }
  };

  const save = useMutation({
    mutationFn: async () => {
      let current = { ...form };
      if (current.url.trim() && (!current.title.trim() || !current.outlet.trim() || !current.excerpt.trim() || !current.date.trim())) {
        const extracted = await fetchExtractedNews(current.url.trim(), Number(current.order) || 1);
        current = {
          ...extracted,
          ...Object.fromEntries(Object.entries(current).filter(([, v]) => String(v || "").trim() !== "")),
        };
      }
      const body = {
        title: (current.title || "").trim(),
        outlet: (current.outlet || "").trim(),
        date: (current.date || "").trim(),
        category: (current.category || "Liputan Media").trim(),
        excerpt: (current.excerpt || "").trim(),
        url: (current.url || "").trim(),
        image: (current.image || "/images/dtp-1.jpg").trim(),
        order: Number(current.order) || 1,
      };
      return isEdit ? api.put(`/news/${initial.id}`, body) : api.post("/news", body);
    },
    onSuccess: () => {
      toast.success(isEdit ? "Berita diperbarui" : "Berita ditambahkan sebagai Liputan Utama!");
      qc.invalidateQueries({ queryKey: ["admin-news"] });
      qc.invalidateQueries({ queryKey: ["news"] });
      onDone();
    },
    onError: (e) => toast.error("Gagal menyimpan", { description: formatApiError(e.response?.data?.detail) }),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="rounded-3xl border border-navy/15 bg-white p-6"
      data-testid="news-form"
    >
      <div className="mb-6 rounded-2xl border border-gold/40 bg-sand-100/70 p-4">
        <span className="eyebrow flex items-center gap-1.5 text-teal">
          <Sparkles className="h-3.5 w-3.5" /> URL Artikel Sumber (Bisa Tarik Data Otomatis)
        </span>
        <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
          <input
            required
            type="url"
            value={form.url}
            onChange={set("url")}
            placeholder="https://..."
            className="field flex-1 bg-white"
            data-testid="news-form-url-input"
          />
          <button
            type="button"
            disabled={extracting}
            onClick={handleExtractFromUrl}
            className="btn-accent shrink-0 !px-5 !py-3 disabled:opacity-60"
            data-testid="news-form-extract-button"
          >
            {extracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Ambil Data dari URL
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Tempel URL berita lalu klik <strong>Ambil Data dari URL</strong> (atau langsung klik Simpan) untuk mengisi otomatis judul, media, tanggal, kategori, foto, dan ringkasan.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="eyebrow text-teal">Judul Berita <span className="font-normal text-slate-400">(otomatis jika kosong)</span></span>
          <input value={form.title} onChange={set("title")} placeholder="Akan terisi otomatis dari URL artikel" className="field mt-2" data-testid="news-form-title-input" />
        </label>
        <label className="block">
          <span className="eyebrow text-teal">Media / Sumber <span className="font-normal text-slate-400">(otomatis)</span></span>
          <input value={form.outlet} onChange={set("outlet")} placeholder="mis. Republika / BPKH RI" className="field mt-2" data-testid="news-form-outlet-input" />
        </label>
        <label className="block">
          <span className="eyebrow text-teal">Tanggal Publikasi <span className="font-normal text-slate-400">(otomatis)</span></span>
          <input value={form.date} onChange={set("date")} placeholder="mis. 25 Oktober 2026" className="field mt-2" data-testid="news-form-date-input" />
        </label>
        <label className="block">
          <span className="eyebrow text-teal">Kategori <span className="font-normal text-slate-400">(otomatis)</span></span>
          <input value={form.category} onChange={set("category")} placeholder="Liputan Media" className="field mt-2" data-testid="news-form-category-input" />
        </label>
        <label className="block">
          <span className="eyebrow text-teal">Urutan (1 = Liputan Utama Teratas)</span>
          <input type="number" value={form.order} onChange={set("order")} className="field mt-2" data-testid="news-form-order-input" />
        </label>
        <div className="sm:col-span-2">
          <label className="block">
            <span className="eyebrow text-teal">URL / Path Foto <span className="font-normal text-slate-400">(otomatis og:image / fallback)</span></span>
            <input value={form.image} onChange={set("image")} placeholder="/images/dtp-1.jpg atau https://..." className="field mt-2" data-testid="news-form-image-input" />
          </label>
          {form.image && (
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-navy/10 bg-sand-50 p-2.5">
              <img
                src={form.image}
                alt="Preview sampul berita"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "/images/dtp-1.jpg";
                }}
                className="h-16 w-24 rounded-xl bg-navy object-cover"
              />
              <span className="text-xs text-slate-500">Preview foto sampul berita (Liputan Utama)</span>
            </div>
          )}
        </div>
        <label className="block sm:col-span-2">
          <span className="eyebrow text-teal">Ringkasan Liputan <span className="font-normal text-slate-400">(otomatis jika kosong)</span></span>
          <textarea rows={3} value={form.excerpt} onChange={set("excerpt")} placeholder="Ringkasan akan diambil otomatis dari deskripsi/isi artikel" className="field mt-2 resize-none" data-testid="news-form-excerpt-input" />
        </label>
      </div>
      <div className="mt-6 flex gap-3">
        <button type="submit" disabled={save.isPending || extracting} className="btn-primary !px-6 !py-3 disabled:opacity-70" data-testid="news-form-save-button">
          <Check className="h-4 w-4" /> {isEdit ? "Simpan Perubahan" : "Tambah Berita"}
        </button>
        <button type="button" onClick={onDone} className="btn-ghost !px-6 !py-3" data-testid="news-form-cancel-button">
          <X className="h-4 w-4" /> Batal
        </button>
      </div>
    </form>
  );
}

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState("messages");

  const doLogout = () => {
    logout();
    toast.success("Anda telah keluar");
    navigate("/admin/login", { replace: true });
  };

  const tabs = [
    { key: "messages", label: "Pesan Masuk", icon: Inbox },
    { key: "agenda", label: "Agenda Kegiatan", icon: CalendarDays },
    { key: "projects", label: "Program Donasi", icon: HeartHandshake },
    { key: "news", label: "Berita & Media", icon: Newspaper },
  ];

  return (
    <div className="min-h-screen bg-sand-50" data-testid="admin-dashboard">
      <header className="sticky top-0 z-20 border-b border-navy/10 bg-sand-50/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Logo className="h-11 w-11" />
            <div>
              <p className="eyebrow text-teal">Panel Pengurus DKM</p>
              <p className="font-display text-2xl text-navy">Masjid Pantai Bali</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-500 md:block" data-testid="admin-user-email">{user?.email}</span>
            <button onClick={() => navigate("/")} className="btn-ghost !px-4 !py-2.5" data-testid="admin-back-home-button">
              Lihat Website
            </button>
            <button onClick={doLogout} className="btn-ghost !px-4 !py-2.5" data-testid="admin-logout-button">
              <LogOut className="h-4 w-4" /> Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-8 flex flex-wrap gap-2" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-colors ${
                tab === t.key ? "bg-navy text-sand-50" : "border border-navy/15 text-navy hover:border-navy"
              }`}
              data-testid={`admin-tab-${t.key}`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
            </button>
          ))}
        </div>
        {tab === "messages" && <MessagesTab />}
        {tab === "agenda" && <AgendaTab />}
        {tab === "projects" && <DonationProjectsTab />}
        {tab === "news" && <NewsTab />}
      </main>
    </div>
  );
}
