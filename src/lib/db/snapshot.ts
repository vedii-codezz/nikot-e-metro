// Network data → routing graph + lookups, cached per server instance (DATA_MODEL "Routing graph": read once, invalidated
// on deploy). `buildSnapshot` and `cachedLoader` are pure so tests use fictional rows; only `loadSnapshot` touches the DB.
import { buildGraph } from "../routing/graph";
import type { ConnectionInput, InterchangeInput, StationInput, StationLineInput } from "../routing/types";
import { fetchNetworkData } from "./network-data";

type Prov = { status: StationInput["status"]; verified: boolean };
export type LineRow = Prov & { id: string; code: string; nameEn: string; nameBn: string; colorHex: string };
export type StationRow = StationInput & { nameEn: string; nameBn: string; aliases: string[] };
export type InterchangeRow = InterchangeInput & { walkDistanceM: number | null; notesEn: string | null; notesBn: string | null };
export type NetworkData = {
  lines: LineRow[];
  stations: StationRow[];
  stationLines: StationLineInput[];
  connections: ConnectionInput[];
  interchanges: InterchangeRow[];
};

export function buildSnapshot(data: NetworkData) {
  const graph = buildGraph(data); // applies the status = operational AND verified rule (AGENTS rule 3)
  const lineIds = new Map<string, string[]>();
  for (const sl of [...data.stationLines].sort((a, b) => a.lineId.localeCompare(b.lineId, "en")))
    lineIds.set(sl.stationId, [...(lineIds.get(sl.stationId) ?? []), sl.lineId]);
  return {
    data,
    graph,
    stations: new Map(data.stations.map((s) => [s.id, s])),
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
