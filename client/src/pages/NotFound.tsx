import { PageShell } from "@/components/shop/PageShell";
import { useEffect } from "react";
import { useLocation } from "wouter";

// Hosting answers this path with HTTP 404 while still serving the app.
const NOT_FOUND_PATH = "/404";

// Render for unknown routes and for items the server confirmed missing (e.g. `/page/:id`).
// The redirect is irreversible: never render while loading, on other errors, or before auth resolves.
export default function NotFound() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);

    // Full-page navigation: a client-side route change sends no request, so no 404 status.
    if (window.location.pathname.replace(/\/$/, "") !== NOT_FOUND_PATH) {
      window.location.replace(NOT_FOUND_PATH);
    }

    return () => robots.remove();
  }, []);

  const handleGoHome = () => {
    setLocation("/");
  };

  return (
    <PageShell>
      <section className="flex min-h-[72dvh] flex-col items-start justify-center gap-6">
        <div className="relative mb-2 h-[120px] w-[220px]" aria-hidden>
          <div className="rail-line absolute top-3 right-0 left-0" />
          <svg viewBox="0 0 220 120" className="absolute inset-0 h-full w-full text-ink/40">
            <path d="M110 6 q0 -6 6 -6 q6 0 6 6 q0 6 -12 12 L58 54 h104 L110 18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h1 className="font-display text-[48px] leading-[1.04] md:text-[76px]">Empty hanger.</h1>
        <p className="max-w-[38ch] text-[18px] text-ink-soft">Nothing hangs at this address.</p>
        <button type="button" onClick={handleGoHome} className="btn btn-ink">
          Back to the showroom
        </button>
      </section>
    </PageShell>
  );
}
