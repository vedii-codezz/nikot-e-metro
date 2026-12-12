"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLanguage } from "./language-provider";

const subscribe = (changed: () => void) => {
  window.addEventListener("online", changed);
  window.addEventListener("offline", changed);
  return () => {
    window.removeEventListener("online", changed);
    window.removeEventListener("offline", changed);
  };
};

/** Says when the device is offline, and installs the service worker (public/sw.js) that keeps the app usable then. */
export function OfflineStatus() {
  const { t } = useLanguage();
  const offline = useSyncExternalStore(subscribe, () => !navigator.onLine, () => false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then(async () => {
      const { active } = await navigator.serviceWorker.ready;
      // Files loaded before the worker took control, the lazy map chunk among them.
      active?.postMessage({ type: "cache-assets", urls: performance.getEntriesByType("resource").map((e) => e.name) });
    });
  }, []);

  return (
    <div role="status">
      {offline && <p className="border-y border-border bg-surface px-4 py-2 text-warn">{t.offline.banner}</p>}
    </div>
  );
}
