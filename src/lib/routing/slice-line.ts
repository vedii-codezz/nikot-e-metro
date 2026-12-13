// The piece of a Line's geometry between two Stations (DATA_MODEL "LineGeometry slicing"). Display only: routing uses Connections.
import { bearingDeg, toPoint, type Coord } from "./bearing";
import { haversineM } from "./haversine";
import type { Point } from "./types";

export type Slice = { coordinates: Coord[]; source: "line" | "straight" };

type Projection = { coordinate: Coord; at: number; offsetM: number }; // `at` = segment index + fraction along it

/** Closest place on the polyline to `p`, on a flat approximation that is exact enough over one city segment. */
function project(line: Coord[], p: Point): Projection | null {
  const k = Math.cos((p.lat * Math.PI) / 180);
  let best: Projection | null = null;
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const [dx, dy] = [(b[0] - a[0]) * k, b[1] - a[1]];
    const u = dx === 0 && dy === 0 ? 0 : Math.min(1, Math.max(0, ((p.lon - a[0]) * k * dx + (p.lat - a[1]) * dy) / (dx * dx + dy * dy)));
    const coordinate: Coord = u === 1 ? b : [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    const offsetM = haversineM(p, toPoint(coordinate));
    if (!best || offsetM < best.offsetM) best = { coordinate, at: i + u, offsetM };
  }
  return best;
}

/** Heading of the track segment nearest `p`, over every part; null when none passes within `maxOffsetM`. */
export function trackBearingAt(parts: Coord[][], p: Point, maxOffsetM: number): number | null {
  const [best] = parts
    .flatMap((line) => {
      const near = project(line, p);
      return near && near.offsetM <= maxOffsetM ? [{ line, near }] : [];
    })
    .sort((x, y) => x.near.offsetM - y.near.offsetM);
  if (!best) return null;
  const i = Math.min(Math.floor(best.near.at), best.line.length - 2); // the last vertex belongs to the last segment
  return bearingDeg(best.line[i], best.line[i + 1]);
}

/**
 * The slice of whichever part (branch) passes within `maxOffsetM` of both ends, running from `from` to `to`.
 * Without such a part: a straight segment, which the UI labels "approximate path" (SPEC TD14).
 */
export function sliceLine(parts: Coord[][], from: Point, to: Point, maxOffsetM: number): Slice {
  const [best] = parts
    .flatMap((line) => {
      const [a, b] = [project(line, from), project(line, to)];
      return a && b && a.offsetM <= maxOffsetM && b.offsetM <= maxOffsetM ? [{ line, a, b }] : [];
    })
    .sort((x, y) => x.a.offsetM + x.b.offsetM - (y.a.offsetM + y.b.offsetM));
  if (!best) return { source: "straight", coordinates: [[from.lon, from.lat], [to.lon, to.lat]] };

  const { line, a, b } = best;
  const [start, end] = a.at <= b.at ? [a, b] : [b, a];
  const between = line.filter((_, i) => i > start.at && i < end.at);
  const coordinates = [start.coordinate, ...between, end.coordinate];
  return { source: "line", coordinates: a === start ? coordinates : coordinates.reverse() };
}
