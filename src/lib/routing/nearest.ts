import { assertValidPoint, haversineM } from "./haversine";
import type { Point } from "./types";

type Located = { id: string; lat: number; lon: number };

/** Locale-independent string order, so tie-breaks are identical on every machine. */
export const byCodePoint = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The `n` closest stations by straight-line distance; ties broken by id so results are stable. */
export function nearestStations<T extends Located>(p: Point, stations: readonly T[], n: number) {
  assertValidPoint(p);
  if (!Number.isInteger(n) || n < 0) throw new RangeError(`Invalid limit: ${n}`);
  return stations
    .map((station) => ({ station, distanceM: haversineM(p, station) }))
    .sort((a, b) => a.distanceM - b.distanceM || byCodePoint(a.station.id, b.station.id))
    .slice(0, n);
}
