"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { postJson, errorMessageKey } from "@/lib/api-client";
import { useGeolocation } from "@/lib/geo/use-geolocation";
import { formatCount, formatDistance, formatMinutes } from "@/lib/i18n/format";
import { localizedName } from "@/lib/i18n/names";
import { decodePlace, encodePlace } from "@/lib/places";
import { useApiRequest } from "@/lib/use-api-request";
import { useWalkUpgrades } from "@/lib/use-walk-upgrades";
import { useLanguage } from "./language-provider";
import { GeoProblem } from "./geo-problem";
import { MiniMap } from "./mini-map";
import { LineChip, StateMessage, WalkModeLabel } from "./ui-pieces";

type Line = { id: string; nameEn: string; nameBn: string; colorHex: string };
export type NearestStation = {
  id: string; nameEn: string; nameBn: string; lat: number; lon: number; lines: Line[];
  walk: { mode: "routed" | "estimated"; distanceM: number; durationS: number; geometry: { coordinates: [number, number][] } };
};
type NearestResponse = { origin: { lat: number; lon: number }; walkingFallback: boolean; stations: NearestStation[] };

export function NearestScreen({ from }: { from: string | undefined }) {
  const { lang, t } = useLanguage();
  const place = useMemo(() => (from === undefined ? { kind: "me" as const } : decodePlace(from)), [from]);
  const geo = useGeolocation();
  const { request } = geo;
  const needsGps = place?.kind === "me";
  useEffect(() => {
    if (needsGps) void request();
  }, [needsGps, request]);

  const point = !place ? null : place.kind === "me" ? (geo.state.status === "ready" ? { lat: geo.state.lat, lon: geo.state.lon } : null) : { lat: place.lat, lon: place.lon };
  const api = useApiRequest<NearestResponse>(point && `${point.lat},${point.lon}`, // Estimates first (instant, no router); the routed walks are swapped in below as they arrive.
    () => postJson("/api/stations/nearest", { ...point, walk: "estimated" }),
  );
  const upgrades = useWalkUpgrades(
    api.status === "done" && point ? `${point.lat},${point.lon}` : null,
    (api.data?.stations ?? []).map((s) => ({ key: s.id, from: point!, to: { lat: s.lat, lon: s.lon } })),
  );
  const walkOf = (s: NearestStation) => upgrades.done[s.id] ?? s.walk;
  const nameOf = (id: string) => {
    const s = api.data?.stations.find((x) => x.id === id);
    return s ? localizedName(lang, s).text : "";
  };

  let body;
  if (!place) body = <StateMessage kind="error" text={t.errors.INVALID_INPUT} />;
  else if (needsGps && ["denied", "unavailable", "timeout", "out-of-area"].includes(geo.state.status)) body = <GeoProblem status={geo.state.status} />;
  else if (!point || api.status === "loading") body = <StateMessage kind="loading" text={needsGps && !point ? t.geo.locating : t.states.loading} />;
  else if (api.status === "error") body = <StateMessage kind="error" text={t.errors[errorMessageKey(api.code!)]} action={{ label: t.states.retry, onClick: api.retry }} />;
  else if (api.data && api.data.stations.length === 0) body = <StateMessage kind="empty" text={t.nearest.empty} />;
  else if (api.data)
    body = (
      <>
        <MiniMap
          overlay={{
            lines: api.data.stations.map((s) => ({ coordinates: walkOf(s).geometry.coordinates, dashed: walkOf(s).mode === "estimated" })),
            you: place.kind === "me" ? { ...api.data.origin, accuracyM: geo.state.status === "ready" ? geo.state.accuracyM : undefined } : undefined, // a pin only for the user's own location, never for a chosen place
          }}
        />
        {(api.data.walkingFallback || upgrades.fellBack) && <p className="mb-3 text-warn">{t.nearest.fallback}</p>}
        {/* Announces each routed walk when it replaces its estimate; visually hidden, so nothing moves on screen. */}
        <p aria-live="polite" className="sr-only">{upgrades.last && t.walkUpgrade.updated(nameOf(upgrades.last))}</p>
        <ol className="flex flex-col gap-3">
          {api.data.stations.map((s, i) => {
            const name = localizedName(lang, s);
            const to = encodePlace({ kind: "station", id: s.id, nameEn: s.nameEn, nameBn: s.nameBn, lat: s.lat, lon: s.lon });
            return (
              <li key={s.id} className="rounded-lg bg-surface p-4">
                <h2 lang={name.lang} className="text-lg font-bold">
                  <span className="numeric" aria-hidden="true">{formatCount(lang, i + 1)} </span>
                  {name.text}
                </h2>
                <p className="mt-1 flex flex-wrap gap-1">{s.lines.map((l) => <LineChip key={l.id} line={l} />)}</p>
                <p className="numeric mt-2">{t.nearest.walkMinutes(formatDistance(lang, walkOf(s).distanceM), formatMinutes(lang, walkOf(s).durationS))}</p>
                <WalkModeLabel mode={walkOf(s).mode} />
                <p className="mt-3 flex gap-2">
                  <Link href={`/journey?${new URLSearchParams({ from: place.kind === "me" ? "me" : encodePlace(place), to })}`} className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-on-primary hover:bg-primary-hover">{t.nearest.directions}</Link>
                  <Link href={`/stations/${encodeURIComponent(s.id)}`} className="inline-flex min-h-11 items-center rounded-lg border border-primary px-4 text-primary hover:bg-bg">{t.nearest.details}</Link>
                </p>
              </li>
            );
          })}
        </ol>
      </>
    );

  const origin = place && (place.kind === "me" ? t.nearest.here : t.nearest.from(localizedName(lang, place).text));
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-xl font-bold">{t.nearest.title}</h1>
      {origin && <p className="mb-3 text-muted">{origin}</p>}
      {body}
    </div>
  );
}
