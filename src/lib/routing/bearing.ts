// Position and heading along a polyline, for the Journey Preview (M10) and the Avatar Walker (M11). Coordinates are GeoJSON order.
import { haversineM } from "./haversine";

export type Coord = [lon: number, lat: number];

export const toPoint = ([lon, lat]: Coord) => ({ lat, lon });
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Initial great-circle bearing from `a` to `b`: 0 = north, clockwise, in [0, 360). */
export function bearingDeg([lon1, lat1]: Coord, [lon2, lat2]: Coord): number {
  const dLon = rad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(rad(lat2));
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const lengths = (line: Coord[]) => line.slice(1).map((b, i) => haversineM(toPoint(line[i]), toPoint(b)));

export const lineLengthM = (line: Coord[]) => lengths(line).reduce((sum, m) => sum + m, 0);

/** The point a fraction `t` (clamped to 0..1) of the way along by distance, and the heading there. */
export function pointAlong(line: Coord[], t: number): { position: Coord; bearingDeg: number } {
  if (line.length === 0) throw new RangeError("pointAlong needs at least one coordinate");
  const each = lengths(line);
  let left = Math.min(1, Math.max(0, t)) * each.reduce((sum, m) => sum + m, 0);
  let last = { position: line[0], bearingDeg: 0 };
  for (let i = 0; i < each.length; i++) {
    if (each[i] === 0) continue; // a repeated vertex has no heading
    const [a, b] = [line[i], line[i + 1]];
    const heading = bearingDeg(a, b);
    if (left < each[i]) {
      const u = left / each[i];
      return { position: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], bearingDeg: heading };
    }
    left -= each[i];
    last = { position: b, bearingDeg: heading };
  }
  return last;
}
