import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Lock, LogIn } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { formatApiError } from "@/lib/api";

export default function AdminLogin() {
  const { login, user, ready } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && user) navigate("/admin", { replace: true });
  }, [ready, user, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(email.trim(), password);
      toast.success("Berhasil masuk");
      navigate("/admin", { replace: true });
    } catch (err) {
      toast.error("Gagal masuk", { description: formatApiError(err.response?.data?.detail) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-navy px-6 text-sand-50" data-testid="admin-login-page">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-10 h-[26rem] w-[26rem] rounded-full bg-azure/50 blur-3xl" />
        <div className="absolute -right-20 bottom-0 h-[22rem] w-[22rem] rounded-full bg-gold/10 blur-3xl" />
      </div>
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-md rounded-[2rem] border border-white/10 bg-white/5 p-8 backdrop-blur-xl sm:p-10"
      >
        <span className="grid h-12 w-12 place-items-center rounded-full bg-gold text-navy">
          <Lock className="h-5 w-5" />
        </span>
        <p className="eyebrow mt-6 text-gold">Panel Pengurus</p>
        <h1 className="mt-2 font-display text-4xl leading-tight">
          Kelola <em className="text-gold">Pesan</em> & Agenda
        </h1>
        <p className="mt-3 text-sm text-sand-50/60">Masuk untuk membaca pesan jamaah dan mengatur agenda kegiatan masjid.</p>

        <form onSubmit={submit} className="mt-8 space-y-5" data-testid="admin-login-form">
          <label className="block">
            <span className="eyebrow text-sand-50/60">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@masjidpantaibali.id"
              className="mt-2 w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-sm text-sand-50 placeholder:text-sand-50/40 outline-none transition-[border-color,box-shadow] duration-300 focus:border-gold focus:ring-4 focus:ring-gold/10"
              data-testid="admin-email-input"
            />
          </label>
          <label className="block">
            <span className="eyebrow text-sand-50/60">Kata sandi</span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-2 w-full rounded-2xl border border-white/15 bg-white/5 px-5 py-4 text-sm text-sand-50 placeholder:text-sand-50/40 outline-none transition-[border-color,box-shadow] duration-300 focus:border-gold focus:ring-4 focus:ring-gold/10"
              data-testid="admin-password-input"
            />
          </label>
          <button type="submit" disabled={busy} className="btn-accent w-full disabled:cursor-wait disabled:opacity-70" data-testid="admin-login-submit">
            {busy ? "Memproses…" : "Masuk"} <LogIn className="h-4 w-4" />
          </button>
        </form>
        <a href="/" className="mt-6 inline-block text-xs text-sand-50/50 transition-colors hover:text-gold" data-testid="admin-back-home">
          ← Kembali ke beranda
        </a>
      </motion.div>
    </div>
  );
}
