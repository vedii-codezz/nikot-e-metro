// Integrity of the generated data/seed (DATA_MODEL §4). Runs on the real seed, not on fixtures.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SERVICE_AREA_BBOX as B } from "../src/lib/routing/config";
import { buildGraph } from "../src/lib/routing/graph";
import type { NetworkInput } from "../src/lib/routing/types";
import { parseCsv } from "./lib/csv";

const read = (t: string) => parseCsv(readFileSync(`data/seed/${t}.csv`, "utf8"));
const [lines, stations, stationLines, connections, interchanges, entrances] = [
  "lines", "stations", "station_lines", "connections", "interchanges", "station_entrances",
].map(read);
const onLine = new Set(stationLines.map((r) => `${r.station_id}@${r.line_id}`));
const stationIds = new Set(stations.map((s) => s.id));
const lineIds = new Set(lines.map((l) => l.id));
const provenanced = { lines, stations, connections, interchanges, entrances };

describe("LineGeometry", () => {
  const geometry = read("line_geometries");

  it("has numbered parts of known Lines, each at least two points inside the service area, with its OSM ids", () => {
    expect(new Set(geometry.map((g) => `${g.line_id}#${g.part}`)).size).toBe(geometry.length);
    for (const g of geometry) {
      expect(lineIds.has(g.line_id), g.line_id).toBe(true);
      expect(g.osm_ref, g.line_id).toMatch(/^relation\/\d+: way\/\d+/);
      expect([g.verified, g.source_url.startsWith("https://www.openstreetmap.org/relation/")]).toEqual(["true", true]);
      const coordinates = JSON.parse(g.coordinates) as [number, number][];
      expect(coordinates.length, g.line_id).toBeGreaterThanOrEqual(2);
      for (const [lon, lat] of coordinates) expect(lat >= B.minLat && lat <= B.maxLat && lon >= B.minLon && lon <= B.maxLon, `${g.line_id} ${lat},${lon}`).toBe(true);
    }
  });
});

describe("data/seed integrity", () => {
  it("has unique keys and valid references", () => {
    expect(stationIds.size).toBe(stations.length);
    expect(lineIds.size).toBe(lines.length);
    expect(new Set(lines.map((l) => l.code)).size).toBe(lines.length);
    expect(onLine.size).toBe(stationLines.length);
    expect(new Set(stationLines.map((r) => `${r.line_id}#${r.seq}`)).size).toBe(stationLines.length);
    for (const r of stationLines) expect(stationIds.has(r.station_id) && lineIds.has(r.line_id), JSON.stringify(r)).toBe(true);
    for (const e of entrances) expect(stationIds.has(e.station_id), e.osm_id).toBe(true);
  });

  it("puts every Connection's stations on that Line, and never connects a station to itself", () => {
    for (const c of connections) {
      expect(onLine.has(`${c.from_station_id}@${c.line_id}`) && onLine.has(`${c.to_station_id}@${c.line_id}`), JSON.stringify(c)).toBe(true);
      expect(c.from_station_id).not.toBe(c.to_station_id);
    }
  });

  it("has a Connection between every pair of consecutive seq values on a Line", () => {
    const linked = new Set(connections.flatMap((c) => [`${c.line_id}:${c.from_station_id}>${c.to_station_id}`, `${c.line_id}:${c.to_station_id}>${c.from_station_id}`]));
    for (const [line, rows] of Map.groupBy(stationLines, (r) => r.line_id)) {
      const sorted = rows.sort((a, b) => Number(a.seq) - Number(b.seq));
      for (let i = 1; i < sorted.length; i++)
        if (Number(sorted[i].seq) === Number(sorted[i - 1].seq) + 1)
          expect(linked.has(`${line}:${sorted[i - 1].station_id}>${sorted[i].station_id}`), `${line} seq ${sorted[i].seq}`).toBe(true);
    }
  });

  it("keeps each Line's operational stations connected", () => {
    for (const [line, rows] of Map.groupBy(stationLines, (r) => r.line_id)) {
      const adj = new Map<string, string[]>();
      for (const c of connections.filter((c) => c.line_id === line && c.status === "operational"))
        for (const [a, b] of [[c.from_station_id, c.to_station_id], [c.to_station_id, c.from_station_id]]) adj.set(a, [...(adj.get(a) ?? []), b]);
      const seen = new Set([rows[0].station_id]);
      const queue = [rows[0].station_id];
      while (queue.length) for (const n of adj.get(queue.pop()!) ?? []) if (!seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
      // A station whose Connections are all non-operational (closed platforms) is out of the graph by decision.
      const closed = new Set(connections.filter((c) => c.line_id === line).flatMap((c) => [c.from_station_id, c.to_station_id]).filter((id) => !adj.has(id)));
      expect([...seen].sort(), line).toEqual(rows.map((r) => r.station_id).filter((id) => !closed.has(id)).sort());
    }
  });

  it("references only existing StationLines from Interchanges", () => {
    for (const x of interchanges) {
      expect(onLine.has(`${x.from_station_id}@${x.from_line_id}`) && onLine.has(`${x.to_station_id}@${x.to_line_id}`), JSON.stringify(x)).toBe(true);
      expect(x.from_line_id).not.toBe(x.to_line_id);
    }
  });

  it("places stations and entrances inside the service area", () => {
    const inside = (lat: string, lon: string) => +lat >= B.minLat && +lat <= B.maxLat && +lon >= B.minLon && +lon <= B.maxLon;
    for (const s of stations) expect(inside(s.lat, s.lon) && inside(s.platform_lat, s.platform_lon), s.id).toBe(true);
    for (const e of entrances) expect(inside(e.lat, e.lon), e.osm_id).toBe(true);
  });

  it("gives every row a source, and verified rows a verified_at", () => {
    for (const [table, rows] of Object.entries(provenanced))
      for (const r of rows) {
        expect(r.source_url, `${table} ${JSON.stringify(r)}`).toMatch(/^(https:\/\/|owner-confirmed \d{4}-\d{2}-\d{2}$)/);
        if (r.verified === "true") expect(r.verified_at, `${table} ${JSON.stringify(r)}`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
  });
});

describe("data/seed landmarks", () => {
  const landmarks = read("landmarks");
  it("has unique ids, an OSM source, and sits inside the service area", () => {
    expect(new Set(landmarks.map((l) => l.id)).size).toBe(landmarks.length);
    for (const l of landmarks) {
      expect(l.source_url, l.id).toBe(`https://www.openstreetmap.org/${l.osm_id}`);
      expect(+l.lat >= B.minLat && +l.lat <= B.maxLat && +l.lon >= B.minLon && +l.lon <= B.maxLon, l.id).toBe(true);
    }
  });
});

describe("buildGraph on the real seed", () => {
  const network = (allVerified: boolean): NetworkInput => {
    const prov = (r: Record<string, string>) => ({ status: r.status as "operational", verified: allVerified || r.verified === "true" });
    return {
      stations: stations.map((s) => ({ ...prov(s), id: s.id, lat: +s.lat, lon: +s.lon })),
      stationLines: stationLines.map((r) => ({ stationId: r.station_id, lineId: r.line_id, seq: +r.seq })),
      connections: connections.map((c) => ({
        ...prov(c), lineId: c.line_id, fromStationId: c.from_station_id, toStationId: c.to_station_id,
        bidirectional: c.bidirectional === "true", travelTimeS: c.travel_time_s ? +c.travel_time_s : null,
      })),
      interchanges: interchanges.map((x) => ({ ...prov(x), fromStationId: x.from_station_id, fromLineId: x.from_line_id, toStationId: x.to_station_id, toLineId: x.to_line_id })),
    };
  };

  it("builds from the seed as generated; unverified rows never become routable", () => {
    const g = buildGraph(network(false));
    const verifiedIds = new Set(stations.filter((s) => s.verified === "true").map((s) => s.id));
    for (const n of g.nodes.values()) expect(verifiedIds.has(n.stationId), n.id).toBe(true);
  });

  it("would give every StationLine a node, and every Line two ends, once rows are verified", () => {
    const g = buildGraph(network(true));
    // A StationLine whose Connections are all non-operational (closed platforms, owner decision) gets no node.
    const live = new Set(connections.filter((c) => c.status === "operational").flatMap((c) => [`${c.from_station_id}@${c.line_id}`, `${c.to_station_id}@${c.line_id}`]));
    expect(g.nodes.size).toBe(stationLines.filter((r) => live.has(`${r.station_id}@${r.line_id}`)).length);
    expect([...g.lineEnds.keys()].sort()).toEqual([...lineIds].sort());
  });
});
