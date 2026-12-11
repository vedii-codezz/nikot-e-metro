import type { z } from "zod";
import { describe, expect, it } from "vitest";
import { journeyBody, nearestQuery, networkQuery, placeSchema, searchQuery, stationParams, OUT_OF_SERVICE_AREA } from "./index";

const ok = { lat: 22.5, lon: 88.3 };
const codes = (r: { error?: z.ZodError }) => r.error?.issues.map((i) => (i as { params?: { code?: string } }).params?.code); // custom issues carry params

describe("service area", () => {
  it("accepts points on the bbox edge and rejects points just outside, with the OUT_OF_SERVICE_AREA marker", () => {
    expect(nearestQuery.safeParse({ lat: "22.4", lon: "88.2" }).success).toBe(true);
    expect(nearestQuery.safeParse({ lat: "22.75", lon: "88.55" }).success).toBe(true);
    for (const bad of [{ lat: "22.39", lon: "88.3" }, { lat: "22.5", lon: "88.56" }, { lat: "51.5", lon: "-0.12" }])
      expect(codes(nearestQuery.safeParse(bad))).toEqual([OUT_OF_SERVICE_AREA]);
  });

  it("reports malformed coordinates as plain invalid input, not out of area", () => {
    for (const bad of [{ lat: "abc", lon: "88.3" }, { lat: "22.5" }, { lat: "91", lon: "88.3" }, { lat: "22.5", lon: "181" }]) {
      const r = nearestQuery.safeParse(bad);
      expect(r.success).toBe(false);
      expect(codes(r)).not.toContain(OUT_OF_SERVICE_AREA);
    }
  });
});

describe("nearestQuery", () => {
  it("coerces strings and applies defaults", () => {
    expect(nearestQuery.parse({ lat: "22.5", lon: "88.3" })).toEqual({ ...ok, limit: 3, walk: "routed" });
  });
  it("limits `limit` to 1..5 integers and `walk` to the two modes", () => {
    for (const limit of ["0", "6", "1.5"]) expect(nearestQuery.safeParse({ ...ok, limit }).success).toBe(false);
    expect(nearestQuery.safeParse({ ...ok, walk: "bike" }).success).toBe(false);
  });
});

describe("searchQuery", () => {
  it("trims, requires 1..80 characters, defaults lang and limit", () => {
    expect(searchQuery.parse({ q: "  howrah " })).toEqual({ q: "howrah", lang: "en", limit: 8 });
    expect(searchQuery.safeParse({ q: "   " }).success).toBe(false);
    expect(searchQuery.safeParse({ q: "x".repeat(81) }).success).toBe(false);
    expect(searchQuery.safeParse({ q: "a", lang: "hi" }).success).toBe(false);
    expect(searchQuery.safeParse({ q: "a", limit: "11" }).success).toBe(false);
  });
});

describe("placeSchema", () => {
  it("accepts point, station and landmark; checks the service area on points only", () => {
    expect(placeSchema.safeParse({ type: "point", ...ok }).success).toBe(true);
    expect(placeSchema.safeParse({ type: "station", id: "stn-a" }).success).toBe(true);
    expect(placeSchema.safeParse({ type: "landmark", id: "lmk-b" }).success).toBe(true);
    expect(codes(placeSchema.safeParse({ type: "point", lat: 10, lon: 10 }))).toEqual([OUT_OF_SERVICE_AREA]);
    expect(placeSchema.safeParse({ type: "station", id: "" }).success).toBe(false);
    expect(placeSchema.safeParse({ type: "station", id: "x".repeat(65) }).success).toBe(false);
    expect(placeSchema.safeParse({ type: "shop", id: "a" }).success).toBe(false);
  });
});

describe("journeyBody", () => {
  const a = { type: "station", id: "stn-a" };
  const b = { type: "station", id: "stn-b" };
  it("applies defaults", () => {
    expect(journeyBody.parse({ origin: a, destination: b })).toEqual({ origin: a, destination: b, optimize: "fewest_stops", alternatives: false, walk: "routed" });
  });
  it("rejects origin equal to destination", () => {
    expect(journeyBody.safeParse({ origin: a, destination: a }).success).toBe(false);
  });
  it("accepts the three optimize values and alternatives, and rejects unknown optimize values", () => {
    for (const optimize of ["fewest_stops", "fewest_interchanges", "least_walking"]) expect(journeyBody.parse({ origin: a, destination: b, optimize, alternatives: true })).toMatchObject({ optimize, alternatives: true });
    for (const optimize of ["fastest", "cheapest", ""]) expect(journeyBody.safeParse({ origin: a, destination: b, optimize }).success).toBe(false);
  });
  it("surfaces an out-of-area point as OUT_OF_SERVICE_AREA", () => {
    expect(codes(journeyBody.safeParse({ origin: { type: "point", lat: 0, lon: 0 }, destination: b }))).toEqual([OUT_OF_SERVICE_AREA]);
  });
});

describe("stationParams and networkQuery", () => {
  it("validates the id and defaults include to operational", () => {
    expect(stationParams.safeParse({ id: "stn-a" }).success).toBe(true);
    expect(stationParams.safeParse({ id: "" }).success).toBe(false);
    expect(networkQuery.parse({})).toEqual({ include: "operational" });
    expect(networkQuery.safeParse({ include: "everything" }).success).toBe(false);
  });
});
