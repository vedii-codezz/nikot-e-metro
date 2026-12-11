import { describe, expect, it } from "vitest";
import { haversineM } from "../routing/haversine";
import { estimatedWalk } from "./estimated";

const a = { lat: 22.5, lon: 88.3 };
const b = { lat: 22.51, lon: 88.31 };

describe("estimatedWalk", () => {
  it("is Haversine × 1.3, at 75 m/min, labelled estimated", () => {
    const w = estimatedWalk(a, b);
    expect(w.mode).toBe("estimated");
    expect(w.distanceM).toBe(Math.round(haversineM(a, b) * 1.3));
    expect(w.durationS).toBe(Math.round((w.distanceM / 75) * 60));
  });

  it("draws a straight GeoJSON line in [lon, lat] order", () => {
    expect(estimatedWalk(a, b).geometry).toEqual({ type: "LineString", coordinates: [[88.3, 22.5], [88.31, 22.51]] });
  });

  it("is zero for the same point", () => {
    expect(estimatedWalk(a, a)).toMatchObject({ distanceM: 0, durationS: 0 });
  });
});
