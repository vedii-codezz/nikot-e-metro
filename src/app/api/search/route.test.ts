import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildSnapshot } from "@/lib/db/snapshot";

const prov = { status: "operational", verified: true } as const;
const net = buildSnapshot({
  lines: [{ id: "x", code: "X", nameEn: "X", nameBn: "x", colorHex: "#111111", ...prov }],
  stations: [{ id: "a", nameEn: "A", nameBn: "a", aliases: [], lat: 22.5, lon: 88.3, ...prov }, { id: "b", nameEn: "B", nameBn: "b", aliases: [], lat: 22.51, lon: 88.3, ...prov }],
  stationLines: [{ stationId: "a", lineId: "x", seq: 1 }, { stationId: "b", lineId: "x", seq: 2 }],
  connections: [{ lineId: "x", fromStationId: "a", toStationId: "b", bidirectional: true, travelTimeS: null, ...prov }],
  interchanges: [],
});
const stations = vi.fn();
const landmarks = vi.fn();
vi.mock("@/lib/db/snapshot", async (orig) => ({ ...(await orig<typeof import("@/lib/db/snapshot")>()), loadGraph: async () => net }));
vi.mock("@/lib/db/search", () => ({ searchStations: (...a: unknown[]) => stations(...a), searchLandmarks: (...a: unknown[]) => landmarks(...a) }));

const { GET } = await import("./route");
const get = (qs: string) => GET(new Request(`http://t/api/search?${qs}`));

beforeEach(() => {
  stations.mockReset().mockResolvedValue([{ id: "a", name_en: "A", name_bn: "a", lat: 22.5, lon: 88.3, score: 0.9 }]);
  landmarks.mockReset().mockResolvedValue([{ id: "h", name_en: "H", name_bn: "h", lat: 22.51, lon: 88.31, category: "hospital", score: 0.95 }]);
});

describe("GET /api/search", () => {
  it("merges Station and Landmark hits in API.md shape, best score first", async () => {
    const r = await get("q=hos&lang=bn&limit=5");
    expect(r.status).toBe(200);
    expect((await r.json()).results).toEqual([
      { type: "landmark", id: "h", nameEn: "H", nameBn: "h", lat: 22.51, lon: 88.31, category: "hospital", score: 0.95 },
      { type: "station", id: "a", nameEn: "A", nameBn: "a", lat: 22.5, lon: 88.3, score: 0.9 },
    ]);
    expect(stations).toHaveBeenCalledWith("hos", "bn", 5, ["a", "b"]); // only routable Stations are searchable
    expect(landmarks).toHaveBeenCalledWith("hos", "bn", 5);
  });

  it("returns 200 with an empty list when nothing matches", async () => {
    stations.mockResolvedValue([]);
    landmarks.mockResolvedValue([]);
    const r = await get("q=zzz");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ results: [] });
  });

  it("applies the limit across both lists and defaults lang to en", async () => {
    const j = await (await get("q=x&limit=1")).json();
    expect(j.results).toHaveLength(1);
    expect(stations).toHaveBeenCalledWith("x", "en", 1, ["a", "b"]);
  });

  it("rejects an empty or missing query with INVALID_INPUT", async () => {
    for (const qs of ["q=%20%20", ""]) {
      const r = await get(qs);
      expect(r.status).toBe(400);
      expect((await r.json()).error.code).toBe("INVALID_INPUT");
    }
    expect(stations).not.toHaveBeenCalled();
  });

  it("answers INTERNAL when a query fails", async () => {
    landmarks.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await get("q=x")).status).toBe(500);
  });
});
