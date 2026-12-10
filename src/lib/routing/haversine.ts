import type { Point } from "./types";

const EARTH_MEAN_RADIUS_M = 6_371_008.8;
const toRad = (deg: number) => (deg * Math.PI) / 180;

export function assertValidPoint({ lat, lon }: Point): void {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    throw new RangeError(`Invalid coordinate: lat ${lat}, lon ${lon}`);
  }
}

/** Great-circle distance in metres on a sphere of mean Earth radius. Throws RangeError on invalid input. */
export function haversineM(a: Point, b: Point): number {
  assertValidPoint(a);
  assertValidPoint(b);
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_MEAN_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h))); // min() guards float overshoot for antipodes
}
