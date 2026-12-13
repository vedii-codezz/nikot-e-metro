// Reads every Line/Station/Connection/Interchange row (all statuses: the Network Map can show them; routing filters later).
import { getDb } from "./client";
import { connections, interchanges, lineGeometries, lines, stationEntrances, stationLines, stations } from "./schema";
import type { NetworkData } from "./snapshot";

export async function fetchNetworkData(): Promise<NetworkData> {
  const db = getDb();
  const [l, s, sl, c, x, g, e] = await Promise.all([
    db.select().from(lines),
    db.select().from(stations),
    db.select().from(stationLines),
    db.select().from(connections),
    db.select().from(interchanges),
    db.select().from(lineGeometries),
    db.select().from(stationEntrances).orderBy(stationEntrances.id),
  ]);
  return {
    lines: l.map((r) => ({ id: r.id, code: r.code, nameEn: r.nameEn, nameBn: r.nameBn, colorHex: r.colorHex, status: r.status, verified: r.verified })),
    stations: s.map((r) => ({ id: r.id, nameEn: r.nameEn, nameBn: r.nameBn, aliases: r.aliases, lat: r.lat, lon: r.lon, platformLat: r.platformLat, platformLon: r.platformLon, status: r.status, verified: r.verified })),
    stationLines: sl.map((r) => ({ stationId: r.stationId, lineId: r.lineId, seq: r.seq })),
    connections: c.map((r) => ({
      lineId: r.lineId, fromStationId: r.fromStationId, toStationId: r.toStationId, bidirectional: r.bidirectional,
      travelTimeS: r.travelTimeS, status: r.status, verified: r.verified,
    })),
    lineGeometries: g.map((r) => ({ lineId: r.lineId, part: r.part, coordinates: r.coordinates, status: r.status, verified: r.verified })),
    entrances: e.map((r) => ({ stationId: r.stationId, lat: r.lat, lon: r.lon, status: r.status, verified: r.verified })),
    interchanges: x.map((r) => ({
      fromStationId: r.fromStationId, fromLineId: r.fromLineId, toStationId: r.toStationId, toLineId: r.toLineId,
      walkDistanceM: r.walkDistanceM, notesEn: r.notesEn, notesBn: r.notesBn, status: r.status, verified: r.verified,
    })),
  };
}
