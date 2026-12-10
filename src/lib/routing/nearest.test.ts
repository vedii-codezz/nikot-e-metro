import { describe, expect, it } from "vitest";
import { nearestStations } from "./nearest";

// Fictional stations on a north–south line through lon 88.3 (0.01° lat ≈ 1.1 km).
const origin = { lat: 22.5, lon: 88.3 };
const stations = [
  { id: "stn-c", lat: 22.53, lon: 88.3 },
  { id: "stn-a", lat: 22.51, lon: 88.3 },
  { id: "stn-d", lat: 22.54, lon: 88.3 },
  { id: "stn-b", lat: 22.52, lon: 88.3 },
];

describe("nearestStations", () => {
  it("returns the closest stations first, limited to n", () => {
    const result = nearestStations(origin, stations, 3);
    expect(result.map((r) => r.station.id)).toEqual(["stn-a", "stn-b", "stn-c"]);
    expect(result[0].distanceM).toBeCloseTo(1112, 0);
  });

  it("returns all stations when n exceeds the list", () => {
    expect(nearestStations(origin, stations, 10)).toHaveLength(4);
  });

  it("returns an empty list for no stations or n = 0", () => {
    expect(nearestStations(origin, [], 3)).toEqual([]);
    expect(nearestStations(origin, stations, 0)).toEqual([]);
  });

  it("breaks distance ties by station id, independent of input order", () => {
    // Same distance east and west of the origin.
    const east = { id: "stn-y", lat: 22.5, lon: 88.31 };
    const west = { id: "stn-x", lat: 22.5, lon: 88.29 };
    expect(nearestStations(origin, [east, west], 2).map((r) => r.station.id)).toEqual(["stn-x", "stn-y"]);
    expect(nearestStations(origin, [west, east], 2).map((r) => r.station.id)).toEqual(["stn-x", "stn-y"]);
  });

  it("does not reorder the input array", () => {
    const input = [...stations];
    nearestStations(origin, input, 2);
    expect(input).toEqual(stations);
  });

  it("throws RangeError for an invalid point, even with no stations", () => {
    expect(() => nearestStations({ lat: 95, lon: 88.3 }, [], 3)).toThrow(RangeError);
    expect(() => nearestStations({ lat: Number.NaN, lon: 88.3 }, stations, 3)).toThrow(RangeError);
  });

  it("throws RangeError for a negative or fractional limit", () => {
    expect(() => nearestStations(origin, stations, -1)).toThrow(RangeError);
    expect(() => nearestStations(origin, stations, 1.5)).toThrow(RangeError);
  });
});
