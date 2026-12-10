import { describe, expect, it } from "vitest";
import { haversineM } from "./haversine";

// References: WGS84 ellipsoid distances from a Vincenty inverse implementation, itself checked
// against the published Flinders Peak → Buninyong example (54 972.271 m). Coordinates are
// round fictional points, not station data. Haversine (sphere) must be within 0.5%.
const withinHalfPercent = (actual: number, reference: number) =>
  expect(Math.abs(actual - reference) / reference).toBeLessThan(0.005);

describe("haversineM", () => {
  it("1° of latitude equals π·R/180 on the mean-radius sphere", () => {
    expect(haversineM({ lat: 22, lon: 88.3 }, { lat: 23, lon: 88.3 })).toBeCloseTo(111_195.08, 1);
  });

  it.each([
    ["city scale, ~6 km", { lat: 22.5, lon: 88.3 }, { lat: 22.55, lon: 88.33 }, 6_339.0],
    ["1° of latitude near Kolkata", { lat: 22, lon: 88.3 }, { lat: 23, lon: 88.3 }, 110_737.1],
    ["long distance, ~1 300 km", { lat: 22.5, lon: 88.3 }, { lat: 28.6, lon: 77.2 }, 1_303_192.4],
  ])("%s is within 0.5% of the WGS84 reference", (_label, a, b, referenceM) => {
    withinHalfPercent(haversineM(a, b), referenceM);
  });

  it("is symmetric and zero for the same point", () => {
    const a = { lat: 22.5, lon: 88.3 };
    const b = { lat: 22.55, lon: 88.33 };
    expect(haversineM(a, b)).toBe(haversineM(b, a));
    expect(haversineM(a, a)).toBe(0);
  });

  it.each([
    ["NaN latitude", { lat: Number.NaN, lon: 88.3 }],
    ["infinite longitude", { lat: 22.5, lon: Number.POSITIVE_INFINITY }],
    ["latitude above 90", { lat: 90.0001, lon: 88.3 }],
    ["latitude below -90", { lat: -91, lon: 88.3 }],
    ["longitude above 180", { lat: 22.5, lon: 180.5 }],
    ["longitude below -180", { lat: 22.5, lon: -181 }],
  ])("throws RangeError for %s", (_label, bad) => {
    const ok = { lat: 22.5, lon: 88.3 };
    expect(() => haversineM(bad, ok)).toThrow(RangeError);
    expect(() => haversineM(ok, bad)).toThrow(RangeError);
  });

  it("accepts the coordinate limits", () => {
    expect(() => haversineM({ lat: 90, lon: 180 }, { lat: -90, lon: -180 })).not.toThrow();
  });
});
