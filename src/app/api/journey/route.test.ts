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
// Fictional. red: s – m1 – m2 – m3 – t (4 stops, no Interchange). blue s – x, green x – t, Interchange at x (2 stops + 1 Interchange).
const tradeSt = (id: string, lat: number) => st(id, lat);
const tradeData: NetworkData = {
  lines: [
    { id: "red", code: "R", nameEn: "Red", nameBn: "লাল", colorHex: "#aa0000", ...prov },
    { id: "blue", code: "B", nameEn: "Blue", nameBn: "নীল", colorHex: "#0000aa", ...prov },
    { id: "green", code: "G", nameEn: "Green", nameBn: "সবুজ", colorHex: "#00aa00", ...prov },
  ],
  stations: [tradeSt("s", 22.5), tradeSt("m1", 22.51), tradeSt("m2", 22.52), tradeSt("m3", 22.53), tradeSt("t", 22.56), tradeSt("x", 22.53)],
  stationLines: [
    ...["s", "m1", "m2", "m3", "t"].map((id, i) => ({ stationId: id, lineId: "red", seq: i + 1 })),
    { stationId: "s", lineId: "blue", seq: 1 }, { stationId: "x", lineId: "blue", seq: 2 },
    { stationId: "x", lineId: "green", seq: 1 }, { stationId: "t", lineId: "green", seq: 2 },
  ],
  connections: [
    ...[["s", "m1"], ["m1", "m2"], ["m2", "m3"], ["m3", "t"]].map(([f, t]) => ({ lineId: "red", fromStationId: f, toStationId: t, bidirectional: true, travelTimeS: null, ...prov })),
    { lineId: "blue", fromStationId: "s", toStationId: "x", bidirectional: true, travelTimeS: null, ...prov },
    { lineId: "green", fromStationId: "x", toStationId: "t", bidirectional: true, travelTimeS: null, ...prov },
  ],
  interchanges: [{ fromStationId: "x", fromLineId: "blue", toStationId: "x", toLineId: "green", walkDistanceM: null, notesEn: null, notesBn: null, ...prov }],
};
let current = data;
const landmark = vi.fn();
vi.mock("@/lib/db/snapshot", async (orig) => ({ ...(await orig<typeof import("@/lib/db/snapshot")>()), loadGraph: async () => buildSnapshot(current) }));
vi.mock("@/lib/db/landmarks", () => ({ getLandmarkPoint: (id: string) => landmark(id) }));

const walkLegs = vi.fn();
vi.mock("@/lib/walking/instance", () => ({ walkLegs: (...a: unknown[]) => walkLegs(...a), walkingHeaders: () => ({ "x-walking": "estimated-only" }) }));
const { estimatedWalk } = await import("@/lib/walking/estimated");
type Pair = { from: { lat: number; lon: number }; to: { lat: number; lon: number } };
const estimatedAll = (pairs: Pair[]) => pairs.map((p) => ({ leg: estimatedWalk(p.from, p.to), fellBack: false }));
const routedLeg = (p: Pair) => ({ mode: "routed" as const, distanceM: 90, durationS: 72, geometry: { type: "LineString" as const, coordinates: [[p.from.lon, p.from.lat], [88.2999, 22.5001], [p.to.lon, p.to.lat]] } });

const { POST } = await import("./route");
const post = (body: unknown) => POST(new Request("http://t/api/journey", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
const station = (id: string) => ({ type: "station", id });
const err = async (r: Response) => (await r.json()).error;

beforeEach(() => {
  current = data;
  walkLegs.mockReset().mockImplementation(async (pairs: Pair[]) => estimatedAll(pairs));
  landmark.mockReset().mockImplementation(async (id: string) => (id === "lmk" ? { lat: 22.5405, lon: 88.3 } : null));
});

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
    expect(legs[1]).toMatchObject({ atStationId: "b", walkDistanceM: 40, walkQuality: "verified" });
  });

  it("names every Station and Line the Journey mentions, so the UI needs no second request", async () => {
    const j = await (await post({ origin: station("a"), destination: station("c") })).json();
    expect(j.names.stations).toEqual({ a: { nameEn: "A", nameBn: "a-bn" }, b: { nameEn: "B", nameBn: "b-bn" }, c: { nameEn: "C", nameBn: "c-bn" } });
    expect(j.names.lines).toEqual({ x: { nameEn: "X Line", nameBn: "এক্স", colorHex: "#111111" }, y: { nameEn: "Y Line", nameBn: "ওয়াই", colorHex: "#222222" } });
  });

  it("tells from outside whether routed walking is enabled, via x-walking", async () => {
    expect((await post({ origin: station("a"), destination: station("c") })).headers.get("x-walking")).toBe("estimated-only");
  });

  it("adds estimated Walking Legs for points and Landmarks", async () => {
    const r = await post({ origin: { type: "point", lat: 22.4995, lon: 88.3 }, destination: { type: "landmark", id: "lmk" } });
    const { legs, summary } = (await r.json()).journeys[0];
    expect(legs[0]).toMatchObject({ kind: "walk", from: { type: "point", lat: 22.4995, lon: 88.3 }, to: { type: "station", id: "a" }, mode: "estimated" });
    expect(legs.at(-1)).toMatchObject({ kind: "walk", from: { type: "station", id: "c" }, to: { type: "landmark", id: "lmk" }, mode: "estimated" });
    expect(summary.walkingMode).toBe("estimated");
    expect(summary.walkingM).toBeGreaterThan(0);
  });

  it("asks for walks only at free ends, interleaving origin and destination candidates so a tight budget keeps the best of each", async () => {
    await post({ origin: { type: "point", lat: 22.4995, lon: 88.3 }, destination: { type: "landmark", id: "lmk" } });
    const [pairs, mode] = walkLegs.mock.calls[0];
    expect(mode).toBe("routed");
    expect(pairs).toHaveLength(6);
    // origin → station (nearest first), station → destination (nearest first), alternating
    expect(pairs.map((p: Pair) => (p.to.lat === 22.4995 || p.to.lat === 22.5405 ? `d:${p.from.lat}` : `o:${p.to.lat}`))).toEqual(["o:22.5", "d:22.54", "o:22.52", "d:22.52", "o:22.54", "d:22.5"]);
  });

  it("does not call the walking service for Station to Station", async () => {
    await post({ origin: station("a"), destination: station("c") });
    expect(walkLegs).not.toHaveBeenCalled();
  });

  it("passes walk=estimated through", async () => {
    await post({ origin: { type: "point", lat: 22.4995, lon: 88.3 }, destination: station("c"), walk: "estimated" });
    expect(walkLegs.mock.calls[0][1]).toBe("estimated");
  });

  it("draws the chosen routed walk with its routed geometry and labels the Journey routed", async () => {
    walkLegs.mockImplementation(async (pairs: Pair[]) => pairs.map((p) => ({ leg: routedLeg(p), fellBack: false })));
    const j = await (await post({ origin: { type: "point", lat: 22.4995, lon: 88.3 }, destination: station("c") })).json();
    expect(j.walkingFallback).toBe(false);
    const { legs, summary } = j.journeys[0];
    expect(legs[0]).toMatchObject({ kind: "walk", mode: "routed", distanceM: 90 });
    expect(legs[0].geometry.coordinates).toHaveLength(3);
    expect(summary).toMatchObject({ walkingMode: "routed", walkingM: 90 });
  });

  it("sets walkingFallback only when a walk that is actually in the Journey fell back", async () => {
    const origin = { type: "point", lat: 22.4995, lon: 88.3 };
    // Candidate b (not chosen) fell back; the chosen walk to a is routed → no fallback flag.
    walkLegs.mockImplementation(async (pairs: Pair[]) => pairs.map((p) => (p.to.lat === 22.52 ? { leg: estimatedWalk(p.from, p.to), fellBack: true } : { leg: routedLeg(p), fellBack: false })));
    expect((await (await post({ origin, destination: station("c") })).json()).walkingFallback).toBe(false);
    // Now the chosen walk to a fell back.
    walkLegs.mockImplementation(async (pairs: Pair[]) => pairs.map((p) => ({ leg: estimatedWalk(p.from, p.to), fellBack: true })));
    const j = await (await post({ origin, destination: station("c") })).json();
    expect(j.walkingFallback).toBe(true);
    expect(j.journeys[0].legs[0]).toMatchObject({ mode: "estimated" });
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
    expect((await err(await post({ origin: station("a"), destination: station("b"), optimize: "cheapest" }))).code).toBe("INVALID_INPUT");
    const out = await post({ origin: { type: "point", lat: 51.5, lon: -0.1 }, destination: station("a") });
    expect(out.status).toBe(422);
    expect((await err(out)).code).toBe("OUT_OF_SERVICE_AREA");
  });

  describe("optimize and alternatives", () => {
    const trade = (extra: object) => post({ origin: station("s"), destination: station("t"), ...extra });
    const shape = (j: { journeys: { summary: { stops: number; interchanges: number } }[] }) => j.journeys.map((x) => [x.summary.stops, x.summary.interchanges]);
    beforeEach(() => void (current = tradeData));

    it("plans the default optimum: one Journey, even if alternatives exist", async () => {
      const j = await (await trade({})).json();
      expect(shape(j)).toEqual([[4, 0]]);
      expect(j.journeys[0].best).toEqual([]);
    });

    it("optimize fewest_interchanges and least_walking are accepted and change the plan", async () => {
      expect(shape(await (await trade({ optimize: "fewest_interchanges" })).json())).toEqual([[4, 0]]);
      const walking = await (await post({ origin: { type: "point", lat: 22.5, lon: 88.3 }, destination: station("t"), optimize: "least_walking" })).json();
      expect(walking.journeys).toHaveLength(1);
    });

    it("alternatives: true returns up to 3 Journeys, the requested optimum first, each tagged", async () => {
      const j = await (await trade({ alternatives: true })).json();
      expect(shape(j)).toEqual([[4, 0], [2, 1]]);
      expect(j.journeys.map((x: { best: string[] }) => x.best)).toEqual([["fewest_interchanges"], ["fewest_stops", "fastest"]]); // unknown times are 120 s a hop: red shows 480 s, blue + green 240 s (the Interchange penalty is not shown time)
      const named = Object.keys(j.names.stations).sort();
      expect(named).toEqual(["m1", "m2", "m3", "s", "t", "x"]); // names cover every option, not only the first
      const first = await (await trade({ alternatives: true, optimize: "fewest_interchanges" })).json();
      expect(shape(first)[0]).toEqual([4, 0]);
    });

    it("alternatives reuse the same walking requests: no extra walking calls", async () => {
      const body = { origin: { type: "point", lat: 22.5, lon: 88.3 }, destination: station("t") };
      await post(body);
      const plain = walkLegs.mock.calls.length;
      await post({ ...body, alternatives: true });
      expect(walkLegs.mock.calls.length).toBe(plain * 2);
      expect(walkLegs.mock.calls[1][0]).toEqual(walkLegs.mock.calls[0][0]);
    });

    it("reports walkingFallback when any offered walk fell back", async () => {
      walkLegs.mockImplementation(async (pairs: Pair[]) => pairs.map((p) => ({ leg: estimatedWalk(p.from, p.to), fellBack: true })));
      const j = await (await post({ origin: { type: "point", lat: 22.5, lon: 88.3 }, destination: station("t"), alternatives: true })).json();
      expect(j.walkingFallback).toBe(true);
    });
  });
});
