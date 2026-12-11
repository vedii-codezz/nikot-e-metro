import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildSnapshot, type NetworkData } from "@/lib/db/snapshot";

const prov = { status: "operational", verified: true } as const;
const st = (id: string, lat: number, extra = {}) => ({ id, nameEn: id.toUpperCase(), nameBn: `${id}-bn`, aliases: [`${id}-alias`], lat, lon: 88.3, ...prov, ...extra });
const data: NetworkData = {
  lines: [
    { id: "x", code: "X", nameEn: "X Line", nameBn: "এক্স", colorHex: "#111111", ...prov },
    { id: "y", code: "Y", nameEn: "Y Line", nameBn: "ওয়াই", colorHex: "#222222", ...prov },
  ],
  stations: [st("a", 22.5), st("b", 22.52), st("c", 22.54), st("p", 22.56, { verified: false })],
  stationLines: [
    { stationId: "a", lineId: "x", seq: 1 }, { stationId: "b", lineId: "x", seq: 2 },
    { stationId: "b", lineId: "y", seq: 1 }, { stationId: "c", lineId: "y", seq: 2 }, { stationId: "p", lineId: "y", seq: 3 },
  ],
  connections: [
    { lineId: "x", fromStationId: "a", toStationId: "b", bidirectional: true, travelTimeS: null, ...prov },
    { lineId: "y", fromStationId: "b", toStationId: "c", bidirectional: true, travelTimeS: null, ...prov },
  ],
  interchanges: [
    { fromStationId: "b", fromLineId: "x", toStationId: "b", toLineId: "y", walkDistanceM: 40, notesEn: "Follow signs", notesBn: "চিহ্ন", ...prov },
    { fromStationId: "c", fromLineId: "y", toStationId: "c", toLineId: "x", walkDistanceM: null, notesEn: null, notesBn: null, ...prov, verified: false },
  ],
};
const entrances = vi.fn();
const landmarks = vi.fn();
vi.mock("@/lib/db/snapshot", async (orig) => ({ ...(await orig<typeof import("@/lib/db/snapshot")>()), loadGraph: async () => buildSnapshot(data) }));
vi.mock("@/lib/db/station-extras", () => ({ getEntrances: (id: string) => entrances(id), getLandmarks: () => landmarks() }));

const { GET } = await import("./route");
const get = (id: string) => GET(new Request(`http://t/api/stations/${id}`), { params: Promise.resolve({ id }) });
const lm = (id: string, lat: number) => ({ id, nameEn: id, nameBn: `${id}-bn`, category: "hospital", lat, lon: 88.3 });

beforeEach(() => {
  entrances.mockReset().mockResolvedValue([{ id: 7, label: "1", nameEn: "North", nameBn: "উত্তর", lat: 22.5201, lon: 88.3 }]);
  landmarks.mockReset().mockResolvedValue([1, 2, 3, 4, 5, 6].map((n) => lm(`l${n}`, 22.52 + n * 0.001)).reverse());
});

describe("GET /api/stations/[id]", () => {
  it("returns Station fields, Lines, Interchanges, entrances, status and a null structure", async () => {
    const r = await get("b");
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j).toMatchObject({
      id: "b", nameEn: "B", nameBn: "b-bn", aliases: ["b-alias"], lat: 22.52, lon: 88.3, status: "operational", verified: true, structure: null,
      lines: [{ id: "x", nameEn: "X Line", nameBn: "এক্স", colorHex: "#111111" }, { id: "y", nameEn: "Y Line", nameBn: "ওয়াই", colorHex: "#222222" }],
      entrances: [{ id: 7, label: "1", nameEn: "North", nameBn: "উত্তর", lat: 22.5201, lon: 88.3 }],
    });
    // One entry per Line you can change to; unverified Interchange rows are not listed.
    expect(j.interchanges).toEqual([
      { toStationId: "b", toStationNameEn: "B", toStationNameBn: "b-bn", toLineId: "y", walkDistanceM: 40, notesEn: "Follow signs", notesBn: "চিহ্ন" },
      { toStationId: "b", toStationNameEn: "B", toStationNameBn: "b-bn", toLineId: "x", walkDistanceM: 40, notesEn: "Follow signs", notesBn: "চিহ্ন" },
    ]);
  });

  it("lists the 5 nearest Landmarks, closest first, with straight-line metres", async () => {
    const j = await (await get("b")).json();
    expect(j.nearbyLandmarks.map((l: { id: string }) => l.id)).toEqual(["l1", "l2", "l3", "l4", "l5"]);
    expect(j.nearbyLandmarks[0]).toMatchObject({ id: "l1", nameEn: "l1", nameBn: "l1-bn", category: "hospital", lat: 22.521, lon: 88.3 });
    expect(j.nearbyLandmarks[0].straightLineM).toBeGreaterThan(0);
    expect(j.nearbyLandmarks[0].straightLineM).toBeLessThan(j.nearbyLandmarks[4].straightLineM);
  });

  it("still returns a known but unverified Station, flagged as such, with no Interchanges", async () => {
    const j = await (await get("p")).json();
    expect(j).toMatchObject({ id: "p", verified: false, interchanges: [] });
  });

  it("answers NOT_FOUND for an unknown id and INVALID_INPUT for an over-long one", async () => {
    const nf = await get("nope");
    expect(nf.status).toBe(404);
    expect((await nf.json()).error.code).toBe("NOT_FOUND");
    const bad = await get("x".repeat(65));
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.code).toBe("INVALID_INPUT");
    expect(entrances).not.toHaveBeenCalled();
  });
});
