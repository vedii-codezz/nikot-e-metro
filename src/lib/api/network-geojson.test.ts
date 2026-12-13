import { describe, expect, it } from "vitest";
import { buildSnapshot, type NetworkData } from "../db/snapshot";
import { networkGeoJson } from "./network-geojson";

const prov = { status: "operational", verified: true } as const;
const st = (id: string, lat: number, extra = {}) => ({ id, nameEn: id.toUpperCase(), nameBn: `${id}-bn`, aliases: [], lat, lon: 88.3, ...prov, ...extra });
// x: a-b-c-d. b-c is closed, c is unverified (display-only).
const snap = buildSnapshot({
  lines: [{ id: "x", code: "X", nameEn: "X", nameBn: "x", colorHex: "#111111", ...prov }],
  stations: [st("a", 22.5), st("b", 22.51), st("c", 22.52, { verified: false }), st("d", 22.53, { status: "planned" })],
  stationLines: ["a", "b", "c", "d"].map((stationId, i) => ({ stationId, lineId: "x", seq: i + 1 })),
  connections: [
    { lineId: "x", fromStationId: "a", toStationId: "b", bidirectional: true, travelTimeS: null, ...prov },
    { lineId: "x", fromStationId: "b", toStationId: "c", bidirectional: true, travelTimeS: null, ...prov, status: "closed" },
    { lineId: "x", fromStationId: "c", toStationId: "d", bidirectional: true, travelTimeS: null, ...prov, verified: false },
  ],
  interchanges: [],
} satisfies NetworkData);

const kinds = (fc: ReturnType<typeof networkGeoJson>, kind: string) => fc.features.filter((f) => f.properties.kind === kind);

describe("networkGeoJson", () => {
  it("'operational' keeps only verified operational Stations and Connections between them", () => {
    const fc = networkGeoJson(snap, "operational");
    expect(fc.type).toBe("FeatureCollection");
    expect(kinds(fc, "station").map((f) => f.properties.id)).toEqual(["a", "b"]);
    expect(kinds(fc, "connection")).toHaveLength(1);
  });

  it("'all' adds the display-only rows with their status and verified flags", () => {
    const fc = networkGeoJson(snap, "all");
    expect(kinds(fc, "station").map((f) => [f.properties.id, f.properties.status, f.properties.verified])).toEqual([
      ["a", "operational", true], ["b", "operational", true], ["c", "operational", false], ["d", "planned", true],
    ]);
    expect(kinds(fc, "connection").map((f) => [f.properties.status, f.properties.verified])).toEqual([["operational", true], ["closed", true], ["operational", false]]);
  });

  it("writes Station Points as [lon, lat] with names and Line ids", () => {
    const a = kinds(networkGeoJson(snap, "all"), "station")[0];
    expect(a.geometry).toEqual({ type: "Point", coordinates: [88.3, 22.5] });
    expect(a.properties).toEqual({ kind: "station", id: "a", nameEn: "A", nameBn: "a-bn", lineIds: ["x"], platform: [88.3, 22.5], bearingDeg: 0, status: "operational", verified: true });
  });

  it("draws Connections straight between their Stations, in the Line colour, labelled straight", () => {
    const c = kinds(networkGeoJson(snap, "operational"), "connection")[0];
    expect(c.geometry).toEqual({ type: "LineString", coordinates: [[88.3, 22.5], [88.3, 22.51]] });
    expect(c.properties).toEqual({ kind: "connection", lineId: "x", colorHex: "#111111", status: "operational", verified: true, geometrySource: "straight" });
  });

  it("follows the Line's verified geometry where it has one, labelled line", () => {
    const coordinates: [number, number][] = [[88.3, 22.5], [88.3002, 22.505], [88.3, 22.51]];
    const tracked = buildSnapshot({ ...snap.data, lineGeometries: [{ lineId: "x", part: 0, coordinates, ...prov }] });
    const c = kinds(networkGeoJson(tracked, "operational"), "connection")[0];
    expect(c.geometry).toEqual({ type: "LineString", coordinates });
    expect(c.properties.geometrySource).toBe("line");
  });

  it("lists the Lines with names and status for the legend", () => {
    expect(networkGeoJson(snap, "operational").lines).toEqual([{ id: "x", nameEn: "X", nameBn: "x", colorHex: "#111111", status: "operational", verified: true, stationIds: ["a", "b"] }]);
  });

  it("orders each Line's Stations along its Connections, and with 'all' keeps runs split by a closed Connection", () => {
    const all = networkGeoJson(snap, "all").lines[0].stationIds;
    expect(all).toEqual(["a", "b", "c", "d"]); // a-b open, b-c closed, c-d unverified: separate runs, still in source order
  });

  it("gives each Station its platform point and the track bearing there", () => {
    const eastWest: [number, number][] = [[88.29, 22.5002], [88.31, 22.5002]];
    const tracked = buildSnapshot({
      ...snap.data,
      stations: snap.data.stations.map((s) => (s.id === "a" ? { ...s, platformLat: 22.5002, platformLon: 88.3002 } : s)),
      lineGeometries: [{ lineId: "x", part: 0, coordinates: eastWest, ...prov }],
    });
    const [a, b] = kinds(networkGeoJson(tracked, "operational"), "station");
    expect(a.properties.platform).toEqual([88.3002, 22.5002]);
    expect(a.properties.bearingDeg).toBe(90);
    expect(a.geometry).toEqual({ type: "Point", coordinates: [88.3, 22.5] }); // the 2D circle does not move
    expect(b.properties.bearingDeg).toBeCloseTo(178.9, 1); // about 1 km off that track: straight towards its neighbour, A, to the south
  });

  it("links each verified entrance of a shown Station to its platform point", () => {
    const at = (stationId: string, extra = {}) => ({ stationId, lat: 22.501, lon: 88.301, ...prov, ...extra });
    const withEntrances = buildSnapshot({
      ...snap.data,
      stations: snap.data.stations.map((s) => (s.id === "a" ? { ...s, platformLat: 22.5002, platformLon: 88.3002 } : s)),
      entrances: [at("a"), at("b"), at("b", { verified: false }), at("d")],
    });
    expect(networkGeoJson(withEntrances, "operational").entranceLinks).toEqual([
      { stationId: "a", coordinates: [[88.301, 22.501], [88.3002, 22.5002]] },
      { stationId: "b", coordinates: [[88.301, 22.501], [88.3, 22.51]] },
    ]);
  });
});
