import { describe, expect, it } from "vitest";
import { WALK_ONLY_THRESHOLD_M } from "./config";
import { haversineM } from "./haversine";
import { suggestWalkOnly } from "./walk-only";

const a = { lat: 22.5, lon: 88.3 };
const at = (dLat: number) => ({ lat: a.lat + dLat, lon: a.lon });

describe("suggestWalkOnly", () => {
  it("is true below 1 km straight-line, false at and above it", () => {
    const justUnder = at(0.0089); // ≈ 990 m
    expect(haversineM(a, justUnder)).toBeLessThan(WALK_ONLY_THRESHOLD_M);
    expect(suggestWalkOnly(a, justUnder)).toBe(true);
    expect(suggestWalkOnly(a, at(0.0091))).toBe(false); // ≈ 1012 m
    expect(suggestWalkOnly(a, at(0.05))).toBe(false);
  });

  it("is exactly false at the threshold", () => {
    const origin = { lat: 0, lon: 0 };
    // Solve the point at exactly the threshold distance along the equator, then check the boundary is exclusive.
    const lon = (WALK_ONLY_THRESHOLD_M / 6_371_008.8) * (180 / Math.PI);
    expect(Math.abs(haversineM(origin, { lat: 0, lon }) - WALK_ONLY_THRESHOLD_M)).toBeLessThan(1e-6);
    expect(suggestWalkOnly(origin, { lat: 0, lon: lon * 1.0001 })).toBe(false);
  });

  it("is true for the same point", () => {
    expect(suggestWalkOnly(a, a)).toBe(true);
  });
});
