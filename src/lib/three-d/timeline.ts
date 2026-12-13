// Journey Preview (M10): a Journey as segments on a 0..1 timeline. Illustrative only (SPEC TD9): durations come from drawn
// length alone, never from ride or walking times, and nothing here knows a clock or a train.
import { lineLengthM, pointAlong, type Coord } from "../routing/bearing";
import { PREVIEW_MAX_S, PREVIEW_MIN_S, PREVIEW_S_PER_KM } from "../routing/config";
import type { WalkMode } from "../routing/types";

export type PreviewLeg = { kind: "walk"; mode: WalkMode; coordinates: Coord[] } | { kind: "metro"; lineId: string; coordinates: Coord[] } | { kind: "interchange" };
/** What the preview shows at one moment: where, which way, and in which Line's colour. */
export type PreviewPoint = { kind: "walk" | "metro"; position: Coord; bearingDeg: number; colorHex?: string };
export type Segment = { legIndex: number; kind: "walk" | "metro"; lineId?: string; coordinates: Coord[]; startT: number; endT: number };
export type Timeline = { durationS: number; segments: Segment[]; interchanges: { legIndex: number; t: number; position: Coord }[] };

/** One playback rate for walking and train. `estimated` walks never move (TD7); an Interchange is a marker, not a pause. */
export function buildTimeline(legs: PreviewLeg[]): Timeline {
  const moving = legs.flatMap((leg, legIndex) => {
    if (leg.kind === "interchange" || (leg.kind === "walk" && leg.mode === "estimated")) return [];
    const lengthM = lineLengthM(leg.coordinates);
    return lengthM > 0 ? [{ legIndex, lengthM, kind: leg.kind, coordinates: leg.coordinates, ...(leg.kind === "metro" && { lineId: leg.lineId }) }] : [];
  });
  const totalM = moving.reduce((sum, s) => sum + s.lengthM, 0);
  let doneM = 0;
  const segments = moving.map(({ lengthM, ...s }) => ({ ...s, startT: doneM / totalM, endT: (doneM += lengthM) / totalM }));
  const interchanges = legs.flatMap((leg, legIndex) => {
    const before = leg.kind === "interchange" ? segments.findLast((s) => s.legIndex < legIndex) : undefined;
    return before ? [{ legIndex, t: before.endT, position: before.coordinates[before.coordinates.length - 1] }] : [];
  });
  const durationS = totalM && Math.min(PREVIEW_MAX_S, Math.max(PREVIEW_MIN_S, (totalM / 1000) * PREVIEW_S_PER_KM));
  return { durationS, segments, interchanges };
}

/** Where the preview is at `t` (clamped to 0..1); null when the Journey has nothing to animate. */
export function sampleTimeline({ segments }: Timeline, t: number) {
  const clamped = Math.min(1, Math.max(0, t));
  const segment = segments.find((s) => clamped < s.endT) ?? segments.at(-1);
  if (!segment) return null;
  const { legIndex, kind, lineId, coordinates, startT, endT } = segment;
  return { legIndex, kind, lineId, ...pointAlong(coordinates, (clamped - startT) / (endT - startT)) };
}
