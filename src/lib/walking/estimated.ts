// Walking Leg estimate: no external router. API.md "Walking fallback" step 3. Routed walking arrives in M5.
import { ESTIMATED_DETOUR_FACTOR, WALK_SPEED_M_PER_MIN } from "../routing/config";
import { haversineM } from "../routing/haversine";
import type { Point } from "../routing/types";

export type LineString = { type: "LineString"; coordinates: [number, number][] };

export function estimatedWalk(from: Point, to: Point) {
  const distanceM = Math.round(haversineM(from, to) * ESTIMATED_DETOUR_FACTOR);
  return {
    mode: "estimated" as const,
    distanceM,
    durationS: Math.round((distanceM / WALK_SPEED_M_PER_MIN) * 60),
    geometry: { type: "LineString", coordinates: [[from.lon, from.lat], [to.lon, to.lat]] } satisfies LineString,
  };
}
