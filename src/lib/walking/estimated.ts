// Walking Leg estimate: no external router. API.md "Walking fallback" step 3. Routed walking arrives in M5.
import { ESTIMATED_DETOUR_FACTOR, WALK_SPEED_M_PER_MIN } from "../routing/config";
import { haversineM } from "../routing/haversine";
import type { Point } from "../routing/types";

export type LineString = { type: "LineString"; coordinates: [number, number][] };

/** Walking time at 75 m/min; the same formula for `estimated` and `routed` (SPEC §8), so OSRM durations are ignored. */
export const walkDurationS = (distanceM: number) => Math.round((distanceM / WALK_SPEED_M_PER_MIN) * 60);

export function estimatedWalk(from: Point, to: Point) {
  const distanceM = Math.round(haversineM(from, to) * ESTIMATED_DETOUR_FACTOR);
  return {
    mode: "estimated" as const,
    distanceM,
    durationS: walkDurationS(distanceM),
    geometry: { type: "LineString", coordinates: [[from.lon, from.lat], [to.lon, to.lat]] } satisfies LineString,
  };
}
