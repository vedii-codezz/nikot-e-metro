"use client";

import { useEffect, useState } from "react";
import { callApi } from "@/lib/api-client";
import type { NetworkFC, Overlay } from "@/lib/map/network-data";
import { useApiRequest } from "@/lib/use-api-request";
import { useLanguage } from "./language-provider";
import { NetworkMapLazy } from "./network-map-lazy";

/** Small, non-interactive map under a result list. Decoration only: the list carries the information, so a failure shows nothing. */
export function MiniMap({ overlay, approximatePath = false }: { overlay: Overlay; approximatePath?: boolean }) {
  const { t } = useLanguage();
  // Wait until the browser is idle: the list is what matters, and MapLibre's parse cost must not delay it on a low-end phone.
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setIdle(true), 800);
    return () => window.clearTimeout(id);
  }, []);
  const api = useApiRequest<NetworkFC>(idle ? "network-mini" : null, () => callApi("/api/network"));
  if (api.status === "error") return null;
  return (
    <div className="mb-3">
      {/* fixed height from the start, so the list does not jump when the map arrives (CLS) */}
      <div className="h-48">{api.status === "done" && <NetworkMapLazy data={api.data!} showPlanned={false} overlay={overlay} interactive={false} className="h-full" />}</div>
      {approximatePath && <p className="mt-1 text-sm text-muted">{t.map.approxPath}</p>}
    </div>
  );
}
