"use client";

import { callApi } from "@/lib/api-client";
import type { NetworkFC, Overlay } from "@/lib/map/network-data";
import { useApiRequest } from "@/lib/use-api-request";
import { useLanguage } from "./language-provider";
import { NetworkMapLazy } from "./network-map-lazy";

/** Small, non-interactive map under a result list. Decoration only: the list carries the information, so a failure shows nothing. */
export function MiniMap({ overlay, approximatePath = false }: { overlay: Overlay; approximatePath?: boolean }) {
  const { t } = useLanguage();
  const api = useApiRequest<NetworkFC>("network-mini", () => callApi("/api/network"));
  if (api.status !== "done") return null;
  return (
    <div className="mb-3">
      <NetworkMapLazy data={api.data!} showPlanned={false} overlay={overlay} interactive={false} className="h-48" />
      {approximatePath && <p className="mt-1 text-sm text-muted">{t.map.approxPath}</p>}
    </div>
  );
}
