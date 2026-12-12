import { describe, expect, it, vi } from "vitest";
import { cachedLoader, buildSnapshot, type NetworkData } from "./snapshot";

// Fictional network: X line A-B-C; Y line C-D with an unverified station E and a closed link D-F.
const prov = { status: "operational", verified: true } as const;
const st = (id: string, lat: number, extra = {}) => ({ id, nameEn: id.toUpperCase(), nameBn: `${id}-bn`, aliases: [], lat, lon: 88.3, ...prov, ...extra });
const data: NetworkData = {
  lines: [
    { id: "x", code: "X", nameEn: "X Line", nameBn: "এক্স", colorHex: "#111111", ...prov },
    { id: "y", code: "Y", nameEn: "Y Line", nameBn: "ওয়াই", colorHex: "#222222", ...prov },
  ],
  stations: [st("a", 22.5), st("b", 22.51), st("c", 22.52), st("d", 22.53), st("e", 22.54, { verified: false }), st("f", 22.55)],
  stationLines: [
    { stationId: "a", lineId: "x", seq: 1 }, { stationId: "b", lineId: "x", seq: 2 }, { stationId: "c", lineId: "x", seq: 3 },
    { stationId: "c", lineId: "y", seq: 1 }, { stationId: "d", lineId: "y", seq: 2 }, { stationId: "e", lineId: "y", seq: 3 }, { stationId: "f", lineId: "y", seq: 4 },
  ],
  connections: [
    { lineId: "x", fromStationId: "a", toStationId: "b", bidirectional: true, travelTimeS: null, ...prov },
    { lineId: "x", fromStationId: "b", toStationId: "c", bidirectional: true, travelTimeS: null, ...prov },
    { lineId: "y", fromStationId: "c", toStationId: "d", bidirectional: true, travelTimeS: null, ...prov },
    { lineId: "y", fromStationId: "d", toStationId: "e", bidirectional: true, travelTimeS: null, ...prov, verified: false },
    { lineId: "y", fromStationId: "e", toStationId: "f", bidirectional: true, travelTimeS: null, ...prov, status: "closed" },
  ],
  interchanges: [{ fromStationId: "c", fromLineId: "x", toStationId: "c", toLineId: "y", walkDistanceM: null, notesEn: null, notesBn: null, ...prov }],
};

describe("buildSnapshot", () => {
  const s = buildSnapshot(data);

  it("builds the routing graph from verified operational rows only", () => {
    expect([...s.graph.nodes.keys()].sort()).toEqual(["a@x", "b@x", "c@x", "c@y", "d@y"]);
  });

  it("lists routable stations (those with a graph node), not merely verified ones", () => {
    expect([...s.routableStationIds].sort()).toEqual(["a", "b", "c", "d"]);
  });

  it("looks up stations, lines and the Lines serving a station in seq order of Line id", () => {
    expect(s.stations.get("c")?.nameEn).toBe("C");
    expect(s.lines.get("x")?.colorHex).toBe("#111111");
    expect(s.lineIdsOf("c")).toEqual(["x", "y"]);
    expect(s.lineIdsOf("zzz")).toEqual([]);
  });
});

describe("cachedLoader", () => {
  it("fetches once and shares the snapshot", async () => {
    const fetchData = vi.fn(async () => data);
    const load = cachedLoader(fetchData);
    const [a, b] = await Promise.all([load(), load()]);
    expect(a).toBe(b);
    await load();
    expect(fetchData).toHaveBeenCalledTimes(1);
  });

  it("does not cache a failure: the next call retries", async () => {
    const fetchData = vi.fn().mockRejectedValueOnce(new Error("db down")).mockResolvedValue(data);
    const load = cachedLoader(fetchData);
    await expect(load()).rejects.toThrow("db down");
    expect((await load()).routableStationIds.size).toBe(4);
    expect(fetchData).toHaveBeenCalledTimes(2);
  });
});

describe("track", () => {
  // Y line's track bends east between c and d (both at lon 88.3).
  const bend: [number, number][] = [[88.3, 22.52], [88.3001, 22.525], [88.3, 22.53]];
  const row = (over = {}) => ({ lineId: "y", part: 0, coordinates: bend, ...prov, ...over });
  const track = (rows: ReturnType<typeof row>[], stations = data.stations) => buildSnapshot({ ...data, stations, lineGeometries: rows }).track("y", "c", "d");

  it("returns the verified geometry between two Stations, in the direction asked", () => {
    expect(track([row()])).toEqual(bend);
    expect(buildSnapshot({ ...data, lineGeometries: [row()] }).track("y", "d", "c")).toEqual([...bend].reverse());
  });
  it("is null without verified operational geometry for that Line", () => {
    expect(track([])).toBeNull();
    expect(track([row({ verified: false })])).toBeNull();
    expect(track([row({ status: "planned" })])).toBeNull();
    expect(track([row({ lineId: "x" })])).toBeNull();
  });
  it("measures from the platform, not the entrance used as the Station's lat/lon", () => {
    const moved = (extra: object) => data.stations.map((s) => (s.id === "c" ? { ...s, lon: 88.301, ...extra } : s)); // entrance about 100 m off the track
    expect(track([row()], moved({}))).toBeNull();
    expect(track([row()], moved({ platformLat: 22.52, platformLon: 88.3 }))).toEqual(bend);
  });
});
