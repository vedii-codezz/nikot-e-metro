import { describe, expect, it, vi } from "vitest";
import { buildSnapshot } from "@/lib/db/snapshot";

const prov = { status: "operational", verified: true } as const;
const net = buildSnapshot({
  lines: [{ id: "x", code: "X", nameEn: "X", nameBn: "x", colorHex: "#111111", ...prov }],
  stations: [{ id: "a", nameEn: "A", nameBn: "a", aliases: [], lat: 22.5, lon: 88.3, ...prov }, { id: "b", nameEn: "B", nameBn: "b", aliases: [], lat: 22.51, lon: 88.3, ...prov }],
  stationLines: [{ stationId: "a", lineId: "x", seq: 1 }, { stationId: "b", lineId: "x", seq: 2 }],
  connections: [{ lineId: "x", fromStationId: "a", toStationId: "b", bidirectional: true, travelTimeS: null, ...prov }],
  interchanges: [],
});
const load = vi.fn(async () => net);
vi.mock("@/lib/db/snapshot", async (orig) => ({ ...(await orig<typeof import("@/lib/db/snapshot")>()), loadGraph: () => load() }));

const { GET } = await import("./route");
const get = (qs = "") => GET(new Request(`http://t/api/network${qs}`));

describe("GET /api/network", () => {
  it("returns GeoJSON with the long-lived cache header", async () => {
    const r = await get();
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toBe("public, s-maxage=86400, stale-while-revalidate=604800");
    const j = await r.json();
    expect(j.type).toBe("FeatureCollection");
    expect(j.features).toHaveLength(3); // 2 Stations + 1 Connection
  });

  it("accepts include=all and rejects unknown values without caching the error", async () => {
    expect((await get("?include=all")).status).toBe(200);
    const bad = await get("?include=everything");
    expect(bad.status).toBe(400);
    expect(bad.headers.get("Cache-Control")).toBeNull();
    expect((await bad.json()).error.code).toBe("INVALID_INPUT");
  });

  it("answers INTERNAL, uncached, when the database is down", async () => {
    load.mockRejectedValueOnce(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await get();
    expect(r.status).toBe(500);
    expect(r.headers.get("Cache-Control")).toBeNull();
  });
});
