import React from "react";

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="flex min-h-[50vh] flex-col items-center justify-center p-8 text-center bg-sand-50">
            <h2 className="font-display text-2xl font-bold text-navy mb-2">Terjadi kendala sementara</h2>
            <p className="text-sm text-navy/70 mb-4 max-w-md">
              Halaman ini sedang memuat pembaruan. Silakan muat ulang peramban Anda.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="rounded-full bg-navy px-6 py-2.5 text-xs font-semibold text-sand-50 hover:bg-gold hover:text-navy transition-all"
            >
              Muat Ulang Halaman
            </button>
          </div>
        )
      );
    }

    return this.props.children;
  }
}
