"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { errorMessageKey, postJson } from "@/lib/api-client";
import { useGeolocation } from "@/lib/geo/use-geolocation";
import { formatCount, formatDistance, formatMinutes } from "@/lib/i18n/format";
import { localizedName } from "@/lib/i18n/names";
import { webglAvailable } from "@/lib/map/webgl";
import { decodePlace, toApiPlace, type PlaceRef } from "@/lib/places";
import { useApiRequest } from "@/lib/use-api-request";
import { useWalkUpgrades } from "@/lib/use-walk-upgrades";
import { applyJourneyUpgrades, walkTargets } from "@/lib/walk-upgrade";
import { GeoProblem } from "./geo-problem";
import { MiniMap } from "./mini-map";
import { useLanguage } from "./language-provider";
import { ApproximateLabel, LineChip, StateMessage, WalkModeLabel } from "./ui-pieces";

// Loaded only when asked for.
const JourneyPreview = dynamic(() => import("./three-d/journey-preview").then((m) => m.JourneyPreview), { ssr: false });

type Named = { nameEn: string; nameBn: string };
type LineInfo = Named & { colorHex: string };
type Geo = { coordinates: [number, number][] };
type Leg =
  | { kind: "walk"; from: { type: string; id?: string }; to: { type: string; id?: string }; mode: "routed" | "estimated"; distanceM: number; durationS: number; geometry: Geo }
  | { kind: "metro"; lineId: string; fromStationId: string; toStationId: string; stops: number; stationIds: string[]; directionEn: string; directionBn: string; rideTimeS: number; rideTimeQuality: "verified" | "approximate"; geometry: Geo; geometrySource: "line" | "straight" }
  | { kind: "interchange"; atStationId: string; fromLineId: string; toLineId: string; walkDistanceM: number | null; walkQuality: "verified" | "approximate" };
type JourneyResponse = {
  walkingFallback: boolean;
  suggestWalkOnly: boolean;
  names: { stations: Record<string, Named>; lines: Record<string, LineInfo> };
  journeys: { summary: { stops: number; interchanges: number; walkingM: number; walkingMode: "routed" | "estimated" | null; rideTimeS: number; rideTimeQuality: "verified" | "approximate" }; legs: Leg[]; best: ("fewest_stops" | "fewest_interchanges" | "least_walking" | "fastest")[] }[];
};

export function JourneyScreen({ from, to }: { from: string | undefined; to: string | undefined }) {
  const { lang, t } = useLanguage();
  const origin = useMemo(() => decodePlace(from), [from]);
  const destination = useMemo(() => decodePlace(to), [to]);
  const valid = origin !== null && destination !== null && destination.kind !== "me";
  const geo = useGeolocation();
  const { request } = geo;
  const needsGps = origin?.kind === "me";
  useEffect(() => {
    if (needsGps) void request();
  }, [needsGps, request]);

  const here = geo.state.status === "ready" ? { lat: geo.state.lat, lon: geo.state.lon } : undefined;
  const ready = valid && (!needsGps || here !== undefined);
  const reqKey = `${from}>${to}>${here?.lat},${here?.lon}`;
  const api = useApiRequest<JourneyResponse>(ready ? reqKey : null, () =>
    // Estimates first (instant, no router); the routed walks are swapped in below as they arrive. Options come from the same walks, so they cost no extra routing.
    postJson("/api/journey", { origin: toApiPlace(origin!, here), destination: toApiPlace(destination!), alternatives: true, walk: "estimated" }),
  );
  const [pick, setPick] = useState({ key: "", index: 0 });
  const [previewing, setPreviewing] = useState(false);
  const [webgl] = useState(() => typeof document !== "undefined" && webglAvailable()); // the preview needs a map
  const index = pick.key === reqKey ? pick.index : 0; // a new search starts on the first option
  // shortcut: the Station pair was chosen on estimated walking distances, so a routed walk can make another pair slightly better; upgrade to re-planning if that shows up in practice.
  // Only the shown option's walks are routed (one at a time); switching options starts that option's walks, which the server may have cached.
  const upgrades = useWalkUpgrades(api.status === "done" ? `${reqKey}#${index}` : null, walkTargets(api.data?.journeys[index]?.legs ?? []));

  if (!valid) return <Wrap><StateMessage kind="error" text={t.journey.noPlace} /></Wrap>;
  if (needsGps && ["denied", "unavailable", "timeout", "out-of-area"].includes(geo.state.status)) return <Wrap><GeoProblem status={geo.state.status} /></Wrap>;
  if (!ready || api.status === "loading") return <Wrap><StateMessage kind="loading" text={needsGps && !here ? t.geo.locating : t.states.loading} /></Wrap>;
  if (api.status === "error") return <Wrap><StateMessage kind="error" text={t.errors[errorMessageKey(api.code!)]} action={{ label: t.states.retry, onClick: api.retry }} /></Wrap>;

  const { names, journeys } = api.data!;
  const base = journeys[index] ?? journeys[0];
  const upgraded = applyJourneyUpgrades(base.legs, upgrades.done);
  const journey = { ...base, legs: upgraded.legs, summary: { ...base.summary, walkingM: upgraded.walkingM, walkingMode: upgraded.walkingMode } };
  const label = (p: PlaceRef) => (p.kind === "me" ? t.home.myLocation : localizedName(lang, p).text);
  const station = (id: string) => (names.stations[id] ? localizedName(lang, names.stations[id]).text : id);
  const placeName = (end: { type: string; id?: string }) => (end.type === "station" ? station(end.id!) : label(destination));
  const { summary } = journey;
  const overlay = {
    lines: journey.legs.flatMap((l) => (l.kind === "interchange" ? [] : [{ coordinates: l.geometry.coordinates, dashed: l.kind === "walk" ? l.mode === "estimated" : l.geometrySource === "straight" }])),
    you: origin.kind === "me" && geo.state.status === "ready" ? { ...here!, accuracyM: geo.state.accuracyM } : undefined,
  };
  // The shown option uses the upgraded totals so its card and the summary agree.
  const optionSummary = (i: number) => (i === index ? summary : journeys[i].summary);
  // An option that wins nothing is named by what it improves on the first one, else "Balanced". A second "Balanced" would be ambiguous,
  // so it is named by how it differs from the first one so called. Server numbers, so a routed upgrade never renames an option.
  const compare = (i: number, ref: number) => {
    const [a, b] = [journeys[i].summary, journeys[ref].summary];
    return ([["fewest_stops", a.stops - b.stops], ["fewest_interchanges", a.interchanges - b.interchanges], ["least_walking", a.walkingM - b.walkingM], ["fastest", a.rideTimeS - b.rideTimeS]] as const).filter(([, d]) => d !== 0);
  };
  const improves = (i: number) => compare(i, 0).filter(([, d]) => d < 0).map(([k]) => k);
  const balancedAt = journeys.findIndex((j, i) => j.best.length === 0 && improves(i).length === 0);
  // `timed`: the name makes a ride-time claim, so the card must say when that time is approximate.
  const optionName = (i: number): { text: string; timed: boolean } => {
    const { best } = journeys[i];
    if (best.length > 0) return { text: best.map((k) => t.journey.options.best[k]).join(" · "), timed: best.includes("fastest") };
    const better = improves(i);
    if (better.length > 0) return { text: better.map((k) => t.journey.options.better[k]).join(" · "), timed: better.includes("fastest") };
    if (i === balancedAt) return { text: t.journey.options.balanced, timed: false };
    const all = compare(i, balancedAt);
    const counts = all.filter(([k]) => k !== "fastest"); // ride time names it only when nothing else differs
    const main = counts.length > 0 ? counts : all;
    return { text: main.map(([k, d]) => t.journey.options[d < 0 ? "better" : "worse"][k]).join(" · "), timed: main.some(([k]) => k === "fastest") };
  };

  return (
    <Wrap title={t.journey.fromTo(label(origin), label(destination))}>
      <div data-testid="summary" className="rounded-lg bg-surface p-4">
        <p className="numeric font-medium">
          {t.journey.summary(formatMinutes(lang, summary.rideTimeS), t.journey.stops(summary.stops, formatCount(lang, summary.stops)), t.journey.changes(summary.interchanges, formatCount(lang, summary.interchanges)))}
        </p>
        {summary.rideTimeQuality === "approximate" && (
          <p className="mt-1">
            <ApproximateLabel />
            <span className="block text-sm text-muted">{t.journey.rideTimeNote}</span>
          </p>
        )}
        {summary.walkingM > 0 && summary.walkingMode && (
          <p className="numeric mt-2">
            {t.journey.walkingTotal(formatDistance(lang, summary.walkingM))} <WalkModeLabel mode={summary.walkingMode} />
          </p>
        )}
      </div>
      <Share from={from!} to={to!} mine={origin.kind === "me"} />
      {journeys.length > 1 && (
        <fieldset className="mt-3">
          <legend className="mb-1 font-medium">{t.journey.options.heading}</legend>
          <div className="grid gap-2">
            {journeys.map((_, i) => {
              const o = optionSummary(i);
              const name = optionName(i);
              return (
                <label key={i} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 motion-safe:transition-colors ${i === index ? "border-primary bg-surface" : "border-border"}`}>
                  <input type="radio" name="journey-option" className="mt-1" checked={i === index} onChange={() => setPick({ key: reqKey, index: i })} />
                  <span>
                    <span className="block font-medium">{name.text}</span>
                    {name.timed && o.rideTimeQuality === "approximate" && <span className="block"><ApproximateLabel /></span>}
                    <span className="numeric block text-sm text-muted">
                      {t.journey.summary(formatMinutes(lang, o.rideTimeS), t.journey.stops(o.stops, formatCount(lang, o.stops)), t.journey.changes(o.interchanges, formatCount(lang, o.interchanges)))}
                      {o.walkingM > 0 && ` · ${t.journey.walkingTotal(formatDistance(lang, o.walkingM))}`}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      {webgl && (
        <button type="button" onClick={() => setPreviewing(!previewing)} className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-primary px-4 text-primary hover:bg-bg">
          {previewing ? t.preview.close : t.preview.open}
        </button>
      )}
      <div className="mt-3">
        {previewing ? (
          <JourneyPreview
            legs={journey.legs.map((leg) =>
              leg.kind === "walk"
                ? { kind: "walk", mode: leg.mode, coordinates: leg.geometry.coordinates, step: t.preview.walkTo(placeName(leg.to)) }
                : leg.kind === "metro"
                  ? { kind: "metro", lineId: leg.lineId, colorHex: names.lines[leg.lineId]?.colorHex, coordinates: leg.geometry.coordinates, step: t.preview.ride(names.lines[leg.lineId] ? localizedName(lang, names.lines[leg.lineId]).text : leg.lineId, station(leg.fromStationId), station(leg.toStationId)) }
                  : { kind: "interchange" },
            )}
            overlay={overlay}
          />
        ) : (
          <MiniMap approximatePath={journey.legs.some((l) => l.kind === "metro" && l.geometrySource === "straight")} overlay={overlay} />
        )}
      </div>
      {(api.data!.walkingFallback || upgrades.fellBack) && <p className="mt-3 text-warn">{t.journey.fallback}</p>}
      {/* Announces a routed walk when it replaces its estimate; visually hidden, so nothing moves on screen. */}
      <p aria-live="polite" className="sr-only">{upgrades.last !== null && t.walkUpgrade.updated(placeName((journey.legs[Number(upgrades.last)] as Extract<Leg, { kind: "walk" }>).to))}</p>
      {api.data!.suggestWalkOnly && <p className="mt-3 rounded-lg border border-primary p-3">{t.journey.walkOnly}</p>}
      {/* re-keyed per option so @starting-style fades the new legs in; not on first show */}
      <ol key={index} className={`mt-4 flex flex-col gap-3 ${pick.key === reqKey ? "motion-safe:transition-opacity motion-safe:duration-200 starting:opacity-0" : ""}`}>
        {journey.legs.map((leg, i) => (
          <li key={i} data-leg={leg.kind} className="rounded-lg bg-surface p-4">
            {leg.kind === "walk" && (
              <>
                <p className="numeric">{t.journey.walkTo(formatDistance(lang, leg.distanceM), placeName(leg.to))}</p>
                <WalkModeLabel mode={leg.mode} />
              </>
            )}
            {leg.kind === "metro" && (
              <>
                <p className="flex flex-wrap items-center gap-2">
                  {names.lines[leg.lineId] && <LineChip line={names.lines[leg.lineId]} />}
                  <span>{lang === "bn" ? leg.directionBn : leg.directionEn}</span>
                </p>
                <p className="mt-1 font-medium">{station(leg.fromStationId)} → {station(leg.toStationId)}</p>
                <p className="numeric">{t.journey.ride(t.journey.stops(leg.stops, formatCount(lang, leg.stops)), formatMinutes(lang, leg.rideTimeS))}</p>
                {leg.rideTimeQuality === "approximate" && <ApproximateLabel />}
                <details className="mt-2">
                  <summary className="inline-flex min-h-11 cursor-pointer items-center text-primary underline">{t.journey.showStops}</summary>
                  <ol className="ml-4 list-disc">{leg.stationIds.map((id) => <li key={id}>{station(id)}</li>)}</ol>
                </details>
              </>
            )}
            {leg.kind === "interchange" && (
              <>
                <p className="flex flex-wrap items-center gap-2">
                  <span>{t.journey.changeAt(station(leg.atStationId))}</span>
                  {names.lines[leg.toLineId] && <LineChip line={names.lines[leg.toLineId]} />}
                </p>
                {leg.walkQuality === "verified" && leg.walkDistanceM !== null ? <p className="numeric">{t.journey.interchangeWalk(formatDistance(lang, leg.walkDistanceM))}</p> : <ApproximateLabel />}
              </>
            )}
          </li>
        ))}
      </ol>
    </Wrap>
  );
}

/** The link is this screen's own query params, nothing stored; "me" stays "me", so no location travels with it. */
function Share({ from, to, mine }: { from: string; to: string; mine: boolean }) {
  const { t } = useLanguage();
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  async function share() {
    const url = `${location.origin}/journey?${new URLSearchParams({ from, to })}`;
    try {
      if (navigator.share) return await navigator.share({ url });
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // the user closed the share sheet
    }
    try {
      await navigator.clipboard.writeText(url);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  }
  return (
    <div className="mt-3">
      <button type="button" onClick={share} className="inline-flex min-h-11 items-center rounded-lg border border-primary px-4 text-primary hover:bg-bg">
        {t.journey.share.button}
      </button>
      <p role="status" className="text-sm">{result && t.journey.share[result]}</p>
      {mine && <p className="text-sm text-muted">{t.journey.share.noLocation}</p>}
    </div>
  );
}

function Wrap({ title, children }: { title?: string; children: React.ReactNode }) {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-3 text-xl font-bold">{title ?? t.journey.title}</h1>
      {children}
    </div>
  );
}
