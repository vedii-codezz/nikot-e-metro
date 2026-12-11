import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildSnapshot, type NetworkData } from "@/lib/db/snapshot";

const prov = { status: "operational", verified: true } as const;
const st = (id: string, lat: number, extra = {}) => ({ id, nameEn: id.toUpperCase(), nameBn: `${id}-bn`, aliases: [], lat, lon: 88.3, ...prov, ...extra });
// Fictional: A-B on line x, B-C on y (interchange at B). U is unverified, so never a candidate.
const data: NetworkData = {
  lines: [
    { id: "x", code: "X", nameEn: "X Line", nameBn: "এক্স", colorHex: "#111111", ...prov },
    { id: "y", code: "Y", nameEn: "Y Line", nameBn: "ওয়াই", colorHex: "#222222", ...prov },
  ],
  stations: [st("a", 22.5), st("b", 22.52), st("c", 22.54), st("u", 22.5001, { verified: false })],
  stationLines: [
    { stationId: "a", lineId: "x", seq: 1 }, { stationId: "b", lineId: "x", seq: 2 },
    { stationId: "b", lineId: "y", seq: 1 }, { stationId: "c", lineId: "y", seq: 2 },
    { stationId: "u", lineId: "y", seq: 3 },
  ],
  connections: [
    { lineId: "x", fromStationId: "a", toStationId: "b", bidirectional: true, travelTimeS: null, ...prov },
    { lineId: "y", fromStationId: "b", toStationId: "c", bidirectional: true, travelTimeS: null, ...prov },
  ],
  interchanges: [],
};
const load = vi.fn();
vi.mock("@/lib/db/snapshot", async (orig) => ({ ...(await orig<typeof import("@/lib/db/snapshot")>()), loadGraph: () => load() }));

const { GET } = await import("./route");
const get = (qs: string) => GET(new Request(`http://t/api/stations/nearest?${qs}`));

beforeEach(() => {
  load.mockReset();
  load.mockResolvedValue(buildSnapshot(data));
});

describe("GET /api/stations/nearest", () => {
  it("returns the nearest routable Stations with Lines and an estimated Walking Leg", async () => {
    const r = await get("lat=22.5005&lon=88.3&limit=2");
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.origin).toEqual({ lat: 22.5005, lon: 88.3 });
    expect(j.walkingFallback).toBe(false);
    expect(j.stations.map((s: { id: string }) => s.id)).toEqual(["a", "b"]); // unverified "u" (closer than b) is skipped
    expect(j.stations[0]).toMatchObject({
      id: "a", nameEn: "A", nameBn: "a-bn", lat: 22.5, lon: 88.3,
      lines: [{ id: "x", nameEn: "X Line", nameBn: "এক্স", colorHex: "#111111" }],
    });
    expect(j.stations[0].straightLineM).toBeGreaterThan(40);
    expect(j.stations[0].walk).toMatchObject({ mode: "estimated", geometry: { type: "LineString" } });
    expect(j.stations[1].lines.map((l: { id: string }) => l.id)).toEqual(["x", "y"]);
  });

  it("treats walk=routed (the default) as estimated until M5, without flagging a fallback", async () => {
    const j = await (await get("lat=22.5&lon=88.3")).json();
    expect(j.stations.every((s: { walk: { mode: string } }) => s.walk.mode === "estimated")).toBe(true);
    expect(j.walkingFallback).toBe(false);
    expect(j.stations).toHaveLength(3);
  });

  it("rejects bad input with INVALID_INPUT and points outside the service area with 422", async () => {
    const bad = await get("lat=abc&lon=88.3");
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.code).toBe("INVALID_INPUT");
    const out = await get("lat=10&lon=10");
    expect(out.status).toBe(422);
    expect((await out.json()).error.code).toBe("OUT_OF_SERVICE_AREA");
    expect(load).not.toHaveBeenCalled();
  });

  it("answers INTERNAL when the database is down", async () => {
    load.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await get("lat=22.5&lon=88.3");
    expect(r.status).toBe(500);
    expect((await r.json()).error.code).toBe("INTERNAL");
  });
});
