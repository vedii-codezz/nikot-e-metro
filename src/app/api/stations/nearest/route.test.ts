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

const walkLegs = vi.fn();
vi.mock("@/lib/walking/instance", () => ({ walkLegs: (...a: unknown[]) => walkLegs(...a), walkingHeaders: () => ({ "x-walking": "estimated-only" }) }));
const { estimatedWalk } = await import("@/lib/walking/estimated");
type Pair = { from: { lat: number; lon: number }; to: { lat: number; lon: number } };
const estimatedAll = (pairs: Pair[]) => pairs.map((p) => ({ leg: estimatedWalk(p.from, p.to), fellBack: false }));
const routedLeg = (p: Pair) => ({ mode: "routed" as const, distanceM: 77, durationS: 62, geometry: { type: "LineString" as const, coordinates: [[p.from.lon, p.from.lat], [88.2999, 22.5001], [p.to.lon, p.to.lat]] } });

const { POST } = await import("./route");
const post = (body: unknown) => POST(new Request("http://t/api/stations/nearest", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  load.mockReset();
  load.mockResolvedValue(buildSnapshot(data));
  walkLegs.mockReset().mockImplementation(async (pairs: Pair[]) => estimatedAll(pairs));
});

describe("POST /api/stations/nearest", () => {
  it("returns the nearest routable Stations with Lines and an estimated Walking Leg", async () => {
    const r = await post({ lat: 22.5005, lon: 88.3, limit: 2 });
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
    expect(walkLegs).toHaveBeenCalledTimes(1);
    expect(j.stations[1].lines.map((l: { id: string }) => l.id)).toEqual(["x", "y"]);
  });

  it("asks the walking service for one leg per Station, in order, from the origin; routed legs keep their geometry", async () => {
    walkLegs.mockImplementation(async (pairs: Pair[]) => pairs.map((p) => ({ leg: routedLeg(p), fellBack: false })));
    const j = await (await post({ lat: 22.5, lon: 88.3 })).json();
    const [pairs, mode] = walkLegs.mock.calls[0];
    expect(mode).toBe("routed");
    expect(pairs.map((p: Pair) => p.to.lat)).toEqual([22.5, 22.52, 22.54]);
    expect(pairs.every((p: Pair) => p.from.lat === 22.5 && p.from.lon === 88.3)).toBe(true);
    expect(j.walkingFallback).toBe(false);
    expect(j.stations[1].walk).toMatchObject({ mode: "routed", distanceM: 77, durationS: 62 });
    expect(j.stations[1].walk.geometry.coordinates).toHaveLength(3);
  });

  it("walk=estimated is passed through to the service", async () => {
    await post({ lat: 22.5, lon: 88.3, walk: "estimated" });
    expect(walkLegs.mock.calls[0][1]).toBe("estimated");
  });

  it("sets walkingFallback when any returned leg fell back to the estimate", async () => {
    walkLegs.mockImplementation(async (pairs: Pair[]) => pairs.map((p, i) => ({ leg: i === 1 ? estimatedWalk(p.from, p.to) : routedLeg(p), fellBack: i === 1 })));
    const j = await (await post({ lat: 22.5, lon: 88.3 })).json();
    expect(j.walkingFallback).toBe(true);
    expect(j.stations.map((s: { walk: { mode: string } }) => s.walk.mode)).toEqual(["routed", "estimated", "routed"]);
  });

  it("with the provider off (service returns estimates, no fallback) the answer is estimated and walkingFallback false", async () => {
    const j = await (await post({ lat: 22.5, lon: 88.3 })).json();
    expect(j.walkingFallback).toBe(false);
    expect(j.stations.every((s: { walk: { mode: string } }) => s.walk.mode === "estimated")).toBe(true);
  });

  it("rejects bad input with INVALID_INPUT and points outside the service area with 422", async () => {
    const bad = await post({ lat: "abc", lon: 88.3 });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.code).toBe("INVALID_INPUT");
    const out = await post({ lat: 10, lon: 10 });
    expect(out.status).toBe(422);
    expect((await out.json()).error.code).toBe("OUT_OF_SERVICE_AREA");
    expect(load).not.toHaveBeenCalled();
  });

  it("rejects a body that is not JSON, and no longer answers GET (coordinates stay out of URLs)", async () => {
    const r = await post("not json");
    expect(r.status).toBe(400);
    expect((await r.json()).error.code).toBe("INVALID_INPUT");
    expect(((await import("./route")) as Record<string, unknown>).GET).toBeUndefined();
  });

  it("tells from outside whether routed walking is enabled, via x-walking", async () => {
    const r = await post({ lat: 22.5, lon: 88.3 });
    expect(r.headers.get("x-walking")).toBe("estimated-only");
  });

  it("answers INTERNAL when the database is down", async () => {
    load.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await post({ lat: 22.5, lon: 88.3 });
    expect(r.status).toBe(500);
    expect((await r.json()).error.code).toBe("INTERNAL");
  });
});
