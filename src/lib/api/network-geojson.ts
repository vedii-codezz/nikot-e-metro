// Network Map data as one GeoJSON FeatureCollection (docs/API.md). Pure. Connections follow LineGeometry, else straight lines.
import type { Snapshot } from "../db/snapshot";
import { orderAlongLine } from "./line-order";

type Point = { type: "Point"; coordinates: [number, number] };
type Line = { type: "LineString"; coordinates: [number, number][] };
type Feature = { type: "Feature"; geometry: Point | Line; properties: Record<string, string | boolean | number | string[] | number[]> & { kind: "station" | "connection" } };

const shown = (include: "operational" | "all", row: { status: string; verified: boolean }) => include === "all" || (row.status === "operational" && row.verified);

export function networkGeoJson(net: Snapshot, include: "operational" | "all") {
  const stations = net.data.stations.filter((s) => shown(include, s));
  const visible = new Set(stations.map((s) => s.id));
  const features: Feature[] = stations.map((s) => {
    const p = net.platform(s); // where the 3D Station Model stands; the 2D circle stays at lat/lon
    return {
      type: "Feature",
      geometry: { type: "Point", coordinates: [s.lon, s.lat] },
      properties: { kind: "station", id: s.id, nameEn: s.nameEn, nameBn: s.nameBn, lineIds: net.lineIdsOf(s.id), platform: [p.lon, p.lat], bearingDeg: Math.round(net.bearingAt(s.id) * 10) / 10, status: s.status, verified: s.verified },
    };
  });
  for (const c of net.data.connections) {
    const [a, b] = [net.stations.get(c.fromStationId), net.stations.get(c.toStationId)];
    if (!a || !b || !shown(include, c) || !visible.has(a.id) || !visible.has(b.id)) continue;
    const track = net.track(c.lineId, a.id, b.id);
    features.push({
      type: "Feature",
      geometry: { type: "LineString", coordinates: track ?? [[a.lon, a.lat], [b.lon, b.lat]] },
      properties: { kind: "connection", lineId: c.lineId, colorHex: net.lines.get(c.lineId)?.colorHex ?? "", status: c.status, verified: c.verified, geometrySource: track ? "line" : "straight" },
    });
  }
  // Foreign member (allowed by GeoJSON): Line names for the legend, since Connection features only carry the Line id.
  // stationIds: the Line's visible Stations in running order, found by walking its visible Connections from a terminus (stationLines.seq only picks the start).
  const lines = net.data.lines.filter((l) => shown(include, l)).map((l) => {
    const rank = new Map(net.data.stationLines.filter((x) => x.lineId === l.id).map((x) => [x.stationId, x.seq]));
    const ids = stations.filter((s) => net.lineIdsOf(s.id).includes(l.id)).map((s) => s.id);
    const links = net.data.connections.filter((c) => c.lineId === l.id && shown(include, c)).map((c): [string, string] => [c.fromStationId, c.toStationId]);
    return { id: l.id, nameEn: l.nameEn, nameBn: l.nameBn, colorHex: l.colorHex, status: l.status, verified: l.verified, stationIds: orderAlongLine(ids, links, rank) };
  });
  // Another foreign member: one schematic segment from each verified StationEntrance to its Station's platform point. Display only.
  const entranceLinks = (net.data.entrances ?? []).flatMap((e) => {
    const s = net.stations.get(e.stationId);
    if (!s || !visible.has(s.id) || e.status !== "operational" || !e.verified) return [];
    const p = net.platform(s);
    return [{ stationId: s.id, coordinates: [[e.lon, e.lat], [p.lon, p.lat]] as [number, number][] }];
  });
  return { type: "FeatureCollection" as const, features, lines, entranceLinks };
}
