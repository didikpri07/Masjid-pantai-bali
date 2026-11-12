import "@/App.css";
import { BrowserRouter, MemoryRouter, Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { LenisProvider } from "@/hooks/useLenis";
import { AuthProvider } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { isSandboxedFrame } from "@/lib/api";
import Home from "@/pages/Home";
import AdminLogin from "@/pages/AdminLogin";
import AdminDashboard from "@/pages/AdminDashboard";
import AuthCallback from "@/pages/AuthCallback";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";

const IS_SANDBOX = isSandboxedFrame();
const RouterComponent = IS_SANDBOX ? MemoryRouter : BrowserRouter;

function SandboxSwitcher() {
  const location = useLocation();
  const navigate = useNavigate();
  if (!IS_SANDBOX) return null;
  const p = location.pathname;
  return (
    <div
      className="fixed bottom-5 left-5 z-[90] flex flex-wrap items-center gap-1.5 rounded-full border border-gold/50 bg-navy/95 p-1.5 text-xs text-sand-50 shadow-2xl backdrop-blur-md"
      data-testid="sandbox-view-switcher"
    >
      <span className="hidden pl-2.5 pr-1 font-grotesk text-[10px] font-bold uppercase tracking-wider text-gold sm:inline">
        Mode Preview:
      </span>
      <button
        type="button"
        onClick={() => navigate("/")}
        className={`rounded-full px-3.5 py-1.5 font-semibold transition-all ${
          p === "/" ? "bg-gold text-navy shadow-sm" : "text-sand-50/75 hover:text-sand-50"
        }`}
      >
        Website Publik
      </button>
      <button
        type="button"
        onClick={() => navigate("/admin")}
        className={`rounded-full px-3.5 py-1.5 font-semibold transition-all ${
          p === "/admin" ? "bg-gold text-navy shadow-sm" : "text-sand-50/75 hover:text-sand-50"
        }`}
      >
        Dashboard DKM (/admin)
      </button>
      <button
        type="button"
        onClick={() => navigate("/admin/login")}
        className={`rounded-full px-3.5 py-1.5 font-semibold transition-all ${
          p === "/admin/login" ? "bg-gold text-navy shadow-sm" : "text-sand-50/75 hover:text-sand-50"
        }`}
      >
        Halaman Login
      </button>
    </div>
  );
}

function AppRoutes() {
  const location = useLocation();
  if (location.hash?.includes("session_id=")) return <AuthCallback />;
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Home />} />
      </Routes>
      <SandboxSwitcher />
    </>
  );
}

function App() {
  return (
    <div className="App">
      <RouterComponent>
        <AuthProvider>
          <LenisProvider>
            <ErrorBoundary>
              <AppRoutes />
            </ErrorBoundary>
          </LenisProvider>
        </AuthProvider>
        <Toaster position="bottom-right" richColors closeButton />
      </RouterComponent>
      <Analytics />
      <SpeedInsights />
    </div>
  );
}

export default App;
