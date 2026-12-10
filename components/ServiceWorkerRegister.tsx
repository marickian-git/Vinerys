"use client";
import { useEffect } from "react";
import { useSession } from "@/utils/auth-client";
import { appPath } from "@/utils/appPath";
import { clearOfflineData } from "@/utils/offline";

const USER_KEY = "vinerys-offline-user";

// PWA (6.1, D16): un singur service worker (push + citire offline), doar în producție
export default function ServiceWorkerRegister() {
  const { data, isPending } = useSession();
  const userId = data?.user?.id ?? null;

  // Îndemnul de instalare (Chrome / Edge / Android) vine devreme; îl păstrăm pentru Setări → Aplicația pe telefon
  useEffect(() => {
    const keep = (event: Event) => {
      event.preventDefault();
      window.__vinerysInstall = event as Window['__vinerysInstall'];
      window.dispatchEvent(new Event("vinerys-install-ready"));
    };
    window.addEventListener("beforeinstallprompt", keep);
    return () => window.removeEventListener("beforeinstallprompt", keep);
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register(appPath("/sw.js"), { scope: appPath("/") })
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        // Ce s-a încărcat înainte ca service worker-ul să controleze pagina: asset-urile statice și pagina curentă
        const urls = performance.getEntriesByType("resource").map((entry) => entry.name).filter((name) => name.includes("/_next/static/"));
        registration.active?.postMessage({ type: "cache-static", urls });
        if (userId) registration.active?.postMessage({ type: "cache-page", urls: [window.location.href] });
      })
      .catch((err) => console.error("SW error:", err));
  }, [userId]);

  // Paginile păstrate offline și coada sunt ale contului logat: la alt cont (sau fără cont) se șterg
  useEffect(() => {
    if (isPending) return;
    let previous = null;
    try { previous = localStorage.getItem(USER_KEY); } catch {}
    if (previous && previous !== userId) {
      navigator.serviceWorker?.controller?.postMessage({ type: "clear-private" });
      if ("caches" in window) caches.keys().then((keys) => keys.filter((key) => key.startsWith("vinerys-pages")).forEach((key) => caches.delete(key)));
      clearOfflineData();
    }
    try {
      if (userId) localStorage.setItem(USER_KEY, userId);
      else localStorage.removeItem(USER_KEY);
    } catch {}
  }, [userId, isPending]);

  return null;
}
