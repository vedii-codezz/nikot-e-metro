// Network data → routing graph + lookups, cached per server instance (DATA_MODEL "Routing graph": read once, invalidated
// on deploy). `buildSnapshot` and `cachedLoader` are pure so tests use fictional rows; only `loadSnapshot` touches the DB.
import { bearingDeg, type Coord } from "../routing/bearing";
import { SLICE_SNAP_M } from "../routing/config";
import { buildGraph } from "../routing/graph";
import { sliceLine, trackBearingAt } from "../routing/slice-line";
import type { ConnectionInput, InterchangeInput, StationInput, StationLineInput } from "../routing/types";
import { fetchNetworkData } from "./network-data";

type Prov = { status: StationInput["status"]; verified: boolean };
export type LineRow = Prov & { id: string; code: string; nameEn: string; nameBn: string; colorHex: string };
export type StationRow = StationInput & { nameEn: string; nameBn: string; aliases: string[]; platformLat?: number | null; platformLon?: number | null };
export type GeometryRow = Prov & { lineId: string; part: number; coordinates: Coord[] };
export type EntranceInput = Prov & { stationId: string; lat: number; lon: number };
export type InterchangeRow = InterchangeInput & { walkDistanceM: number | null; notesEn: string | null; notesBn: string | null };
export type NetworkData = {
  lines: LineRow[];
  stations: StationRow[];
  stationLines: StationLineInput[];
  connections: ConnectionInput[];
  interchanges: InterchangeRow[];
  lineGeometries?: GeometryRow[];
  entrances?: EntranceInput[];
};

export function buildSnapshot(data: NetworkData) {
  const graph = buildGraph(data); // applies the status = operational AND verified rule (AGENTS rule 3)
  const lineIds = new Map<string, string[]>();
  for (const sl of [...data.stationLines].sort((a, b) => a.lineId.localeCompare(b.lineId, "en")))
    lineIds.set(sl.stationId, [...(lineIds.get(sl.stationId) ?? []), sl.lineId]);
  const stations = new Map(data.stations.map((s) => [s.id, s]));
  const parts = new Map<string, Coord[][]>();
  for (const g of [...(data.lineGeometries ?? [])].sort((a, b) => a.part - b.part))
    if (g.status === "operational" && g.verified) parts.set(g.lineId, [...(parts.get(g.lineId) ?? []), g.coordinates]);
  // The track runs past the platforms; lat/lon may be a street entrance.
  const platform = (s: StationRow) => ({ lat: s.platformLat ?? s.lat, lon: s.platformLon ?? s.lon });
  return {
    data,
    graph,
    stations,
    platform,
    /** The way the track runs at a Station: its Line's geometry, else towards a neighbouring Station, else north. */
    bearingAt(stationId: string): number {
      const s = stations.get(stationId);
      if (!s) return 0;
      for (const lineId of lineIds.get(stationId) ?? []) {
        const found = trackBearingAt(parts.get(lineId) ?? [], platform(s), SLICE_SNAP_M);
        if (found !== null) return found;
      }
      const link = data.connections.find((c) => c.fromStationId === stationId || c.toStationId === stationId);
      const next = link && stations.get(link.fromStationId === stationId ? link.toStationId : link.fromStationId);
      if (!next) return 0;
      const [a, b] = [platform(s), platform(next)];
      return bearingDeg([a.lon, a.lat], [b.lon, b.lat]);
    },
    /** The Line's track between two Stations, or null when it must be drawn straight. */
    track(lineId: string, fromStationId: string, toStationId: string): Coord[] | null {
      const [from, to] = [stations.get(fromStationId), stations.get(toStationId)];
      if (!from || !to) return null;
      const slice = sliceLine(parts.get(lineId) ?? [], platform(from), platform(to), SLICE_SNAP_M);
      return slice.source === "line" ? slice.coordinates : null;
    },
    lines: new Map(data.lines.map((l) => [l.id, l])),
    routableStationIds: new Set([...graph.nodes.values()].map((n) => n.stationId)),
    lineIdsOf: (stationId: string) => lineIds.get(stationId) ?? [],
  };
}
export type Snapshot = ReturnType<typeof buildSnapshot>;

export function cachedLoader(fetchData: () => Promise<NetworkData>): () => Promise<Snapshot> {
  let cached: Promise<Snapshot> | null = null;
  return () => {
    cached ??= fetchData().then(buildSnapshot);
    cached.catch(() => (cached = null)); // never keep a failure: the next request retries
    return cached;
  };
}

export const loadGraph = cachedLoader(fetchNetworkData);
