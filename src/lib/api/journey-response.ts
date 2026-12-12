// Routing Journey → docs/API.md Journey. Pure. Metro geometry follows LineGeometry, else straight Station-to-Station.
import type { Journey, Point } from "../routing/types";
import { bn } from "../i18n/bn";
import { en } from "../i18n/en";
import type { LineString } from "../walking/estimated";
import type { Place } from "../validation";

type Located = { id: string; nameEn: string; nameBn: string; lat: number; lon: number };
export type JourneyContext = {
  origin: { place: Place; point: Point };
  destination: { place: Place; point: Point };
  stations: Map<string, Located>;
  lines: Map<string, { colorHex: string }>;
  /** Geometry of the Walking Leg the planner chose, so a routed path is drawn as routed. */
  walkGeometry: (direction: "to_station" | "from_station", stationId: string) => LineString;
  /** LineGeometry between two Stations of a Line; null when there is none to draw. */
  track: (lineId: string, fromStationId: string, toStationId: string) => [number, number][] | null;
  interchangeWalkM: (stationId: string, fromLineId: string, toLineId: string) => number | null;
};

const lonLat = (p: Point): [number, number] => [p.lon, p.lat];
const stationOf = (ctx: JourneyContext, id: string) => {
  const s = ctx.stations.get(id);
  if (!s) throw new Error(`Station ${id} missing from the snapshot`);
  return s;
};

export function toApiJourney(journey: Journey, ctx: JourneyContext) {
  const legs = journey.legs.map((leg) => {
    if (leg.kind === "walk") {
      const station = stationOf(ctx, leg.stationId);
      const toStation = leg.direction === "to_station";
      const end = toStation ? ctx.origin : ctx.destination;
      const geometry = ctx.walkGeometry(leg.direction, leg.stationId);
      const stationPlace = { type: "station" as const, id: station.id };
      return {
        kind: "walk" as const,
        from: toStation ? end.place : stationPlace,
        to: toStation ? stationPlace : end.place,
        mode: leg.mode, distanceM: leg.distanceM, durationS: leg.durationS, geometry,
      };
    }
    if (leg.kind === "metro") {
      const towards = stationOf(ctx, leg.towardsStationId);
      const track = ctx.track(leg.lineId, leg.fromStationId, leg.toStationId);
      return {
        kind: "metro" as const,
        lineId: leg.lineId,
        colorHex: ctx.lines.get(leg.lineId)?.colorHex ?? "",
        fromStationId: leg.fromStationId,
        toStationId: leg.toStationId,
        stops: leg.stops,
        stationIds: leg.stationIds,
        geometry: { type: "LineString" as const, coordinates: track ?? leg.stationIds.map((id) => lonLat(stationOf(ctx, id))) },
        geometrySource: track ? ("line" as const) : ("straight" as const), // the UI labels straight as "approximate path"
        directionEn: en.direction.towards(towards.nameEn),
        directionBn: bn.direction.towards(towards.nameBn),
        rideTimeS: leg.rideTimeS,
        rideTimeQuality: leg.rideTimeQuality,
      };
    }
    const walkDistanceM = ctx.interchangeWalkM(leg.atStationId, leg.fromLineId, leg.toLineId);
    return {
      kind: "interchange" as const,
      atStationId: leg.atStationId,
      fromLineId: leg.fromLineId,
      toLineId: leg.toLineId,
      walkDistanceM,
      walkQuality: walkDistanceM === null ? ("approximate" as const) : ("verified" as const), // no verified distance → the UI labels the walk approximate
    };
  });
  return { summary: journey.summary, legs };
}

type ApiLeg = ReturnType<typeof toApiJourney>["legs"][number];

/** Names of every Station and Line a Journey mentions, so the client never needs a second request to label legs. */
export function namesFor(legs: ApiLeg[], stations: Map<string, Located>, lines: Map<string, { nameEn: string; nameBn: string; colorHex: string }>) {
  const stationIds = new Set<string>();
  const lineIds = new Set<string>();
  for (const l of legs) {
    if (l.kind === "walk") for (const p of [l.from, l.to]) if (p.type === "station") stationIds.add(p.id);
    if (l.kind === "metro") { l.stationIds.forEach((id) => stationIds.add(id)); lineIds.add(l.lineId); }
    if (l.kind === "interchange") { stationIds.add(l.atStationId); lineIds.add(l.fromLineId); lineIds.add(l.toLineId); }
  }
  const pick = <T,>(ids: Set<string>, from: Map<string, T>, f: (v: T) => object) => Object.fromEntries([...ids].filter((id) => from.has(id)).map((id) => [id, f(from.get(id)!)]));
  return {
    stations: pick(stationIds, stations, (s) => ({ nameEn: s.nameEn, nameBn: s.nameBn })),
    lines: pick(lineIds, lines, (l) => ({ nameEn: l.nameEn, nameBn: l.nameBn, colorHex: l.colorHex })),
  };
}
