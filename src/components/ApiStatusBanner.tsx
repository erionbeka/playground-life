import { useEffect, useState } from "react";
import { AlertTriangle, WifiOff, X } from "lucide-react";
import { apiBaseUrl } from "@/lib/productionApi";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { useLanguage } from "@/context/LanguageContext";

type ApiState = "unknown" | "ok" | "down";

const POLL_INTERVAL_MS = 30_000;

/**
 * Warns the user when the clinic API (or its database) is unreachable. Without
 * this, a write that never reached the server looks exactly like a write that
 * succeeded.
 */
export default function ApiStatusBanner() {
  const { lang } = useLanguage();
  const [state, setState] = useState<ApiState>("unknown");
  const [dismissed, setDismissed] = useState(false);
  const online = useNetworkStatus();

  useEffect(() => {
    let cancelled = false;

    const probe = async () => {
      try {
        const response = await fetch(`${apiBaseUrl}/api/health`, { credentials: "include" });
        if (cancelled) return;
        setState(response.ok ? "ok" : "down");
      } catch {
        if (!cancelled) setState("down");
      }
    };

    void probe();
    const timer = window.setInterval(probe, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  if (dismissed) return null;
  if (!online) {
    return (
      <div
        data-testid="api-status-banner"
        role="status"
        className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 bg-amber-500 px-4 py-2 text-sm font-semibold text-white shadow-lg"
      >
        <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{lang === "sq" ? "Nuk je i/e lidhur me internetin. Ndryshimet nuk do të ruhen derisa të rilidhesh." : "You are offline. Changes will not be saved until you reconnect."}</span>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={lang === "sq" ? "Mbylle njoftimin" : "Dismiss warning"}
          className="rounded-full p-1 hover:bg-white/20"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }
  if (state !== "down") return null;

  return (
    <div
      data-testid="api-status-banner"
      role="status"
      className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 bg-amber-500 px-4 py-2 text-sm font-semibold text-white shadow-lg"
    >
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{lang === "sq" ? "Nuk mund të lidhemi me serverin e klinikës. Ndryshimet nuk do të ruhen derisa lidhja të rikthehet." : "Cannot reach the clinic server. Changes will not be saved until it is back."}</span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss warning"
        className="rounded-full p-1 hover:bg-white/20"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
