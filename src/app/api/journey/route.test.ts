import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildSnapshot, type NetworkData } from "@/lib/db/snapshot";

const prov = { status: "operational", verified: true } as const;
const st = (id: string, lat: number, extra = {}) => ({ id, nameEn: id.toUpperCase(), nameBn: `${id}-bn`, aliases: [], lat, lon: 88.3, ...prov, ...extra });
// Fictional. x: a-b, y: b-c (Interchange at b, 40 m). u: unverified, on no routable Connection.
const data: NetworkData = {
  lines: [
    { id: "x", code: "X", nameEn: "X Line", nameBn: "এক্স", colorHex: "#111111", ...prov },
    { id: "y", code: "Y", nameEn: "Y Line", nameBn: "ওয়াই", colorHex: "#222222", ...prov },
  ],
  stations: [st("a", 22.5), st("b", 22.52), st("c", 22.54), st("u", 22.6, { verified: false })],
  stationLines: [
    { stationId: "a", lineId: "x", seq: 1 }, { stationId: "b", lineId: "x", seq: 2 },
    { stationId: "b", lineId: "y", seq: 1 }, { stationId: "c", lineId: "y", seq: 2 }, { stationId: "u", lineId: "y", seq: 3 },
  ],
  connections: [
    { lineId: "x", fromStationId: "a", toStationId: "b", bidirectional: true, travelTimeS: null, ...prov },
    { lineId: "y", fromStationId: "b", toStationId: "c", bidirectional: true, travelTimeS: null, ...prov },
  ],
  interchanges: [{ fromStationId: "b", fromLineId: "x", toStationId: "b", toLineId: "y", walkDistanceM: 40, notesEn: null, notesBn: null, ...prov }],
};
const landmark = vi.fn();
vi.mock("@/lib/db/snapshot", async (orig) => ({ ...(await orig<typeof import("@/lib/db/snapshot")>()), loadGraph: async () => buildSnapshot(data) }));
vi.mock("@/lib/db/landmarks", () => ({ getLandmarkPoint: (id: string) => landmark(id) }));

const { POST } = await import("./route");
const post = (body: unknown) => POST(new Request("http://t/api/journey", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
const station = (id: string) => ({ type: "station", id });
const err = async (r: Response) => (await r.json()).error;

beforeEach(() => landmark.mockReset().mockImplementation(async (id: string) => (id === "lmk" ? { lat: 22.5405, lon: 88.3 } : null)));

describe("POST /api/journey", () => {
  it("plans Station to Station with a Metro Leg, Interchange and bilingual direction", async () => {
    const r = await post({ origin: station("a"), destination: station("c") });
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.walkingFallback).toBe(false);
    expect(j.suggestWalkOnly).toBe(false);
    expect(j.journeys).toHaveLength(1);
    const { summary, legs } = j.journeys[0];
    expect(legs.map((l: { kind: string }) => l.kind)).toEqual(["metro", "interchange", "metro"]);
    expect(summary).toMatchObject({ stops: 2, interchanges: 1, walkingM: 0, walkingMode: null, rideTimeS: 240, rideTimeQuality: "approximate" });
    expect(legs[0]).toMatchObject({ lineId: "x", colorHex: "#111111", geometrySource: "straight", directionEn: "towards B", directionBn: "b-bn অভিমুখে" });
    expect(legs[1]).toMatchObject({ atStationId: "b", walkDistanceM: 40 });
  });

  it("adds estimated Walking Legs for points and Landmarks", async () => {
    const r = await post({ origin: { type: "point", lat: 22.4995, lon: 88.3 }, destination: { type: "landmark", id: "lmk" } });
    const { legs, summary } = (await r.json()).journeys[0];
    expect(legs[0]).toMatchObject({ kind: "walk", from: { type: "point", lat: 22.4995, lon: 88.3 }, to: { type: "station", id: "a" }, mode: "estimated" });
    expect(legs.at(-1)).toMatchObject({ kind: "walk", from: { type: "station", id: "c" }, to: { type: "landmark", id: "lmk" }, mode: "estimated" });
    expect(summary.walkingMode).toBe("estimated");
    expect(summary.walkingM).toBeGreaterThan(0);
  });

  it("suggests walking under 1 km straight-line, and still returns the metro Journey", async () => {
    const r = await post({ origin: { type: "point", lat: 22.5005, lon: 88.3 }, destination: { type: "point", lat: 22.5055, lon: 88.3 } });
    const j = await r.json();
    expect(j.suggestWalkOnly).toBe(true);
    expect(j.journeys).toHaveLength(1);
  });

  it("does not suggest walking at 1 km or more", async () => {
    const j = await (await post({ origin: station("a"), destination: station("b") })).json(); // ≈ 2.2 km
    expect(j.suggestWalkOnly).toBe(false);
  });

  it("answers NOT_FOUND for an unknown Station or Landmark", async () => {
    for (const bad of [station("nope"), { type: "landmark", id: "nope" }]) {
      const r = await post({ origin: bad, destination: station("a") });
      expect(r.status).toBe(404);
      expect((await err(r)).code).toBe("NOT_FOUND");
    }
  });

  it("answers NO_ROUTE for a Station that exists but is not routable", async () => {
    const r = await post({ origin: station("u"), destination: station("a") });
    expect(r.status).toBe(404);
    expect((await err(r)).code).toBe("NO_ROUTE");
  });

  it("validates the body: bad JSON, same origin and destination, unsupported optimize, outside the service area", async () => {
    expect((await err(await post("{nope"))).code).toBe("INVALID_INPUT");
    expect((await err(await post({ origin: station("a"), destination: station("a") }))).code).toBe("INVALID_INPUT");
    expect((await err(await post({ origin: station("a"), destination: station("b"), optimize: "least_walking" }))).code).toBe("INVALID_INPUT");
    const out = await post({ origin: { type: "point", lat: 51.5, lon: -0.1 }, destination: station("a") });
    expect(out.status).toBe(422);
    expect((await err(out)).code).toBe("OUT_OF_SERVICE_AREA");
  });
});
