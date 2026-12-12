import { describe, expect, it } from "vitest";
import type { Journey } from "../routing/types";
import type { LineString } from "../walking/estimated";
import { toApiJourney, type JourneyContext } from "./journey-response";

const station = (id: string, lat: number) => [id, { id, nameEn: id.toUpperCase(), nameBn: `${id}-bn`, lat, lon: 88.3 }] as const;
// The geometry of the Walking Leg actually chosen (routed or estimated); the mapper must pass it through untouched.
const walkLines: Record<string, LineString> = {
  "to_station:a": { type: "LineString", coordinates: [[88.3, 22.495], [88.301, 22.497], [88.3, 22.5]] },
  "from_station:c": { type: "LineString", coordinates: [[88.3, 22.54], [88.299, 22.55], [88.3, 22.56]] },
};
const ctx: JourneyContext = {
  origin: { place: { type: "point", lat: 22.495, lon: 88.3 }, point: { lat: 22.495, lon: 88.3 } },
  destination: { place: { type: "landmark", id: "lmk-1" }, point: { lat: 22.56, lon: 88.3 } },
  stations: new Map([station("a", 22.5), station("b", 22.52), station("c", 22.54)]),
  lines: new Map([["x", { colorHex: "#111111" }], ["y", { colorHex: "#222222" }]]),
  walkGeometry: (direction, stationId) => walkLines[`${direction}:${stationId}`],
  track: () => null,
  interchangeWalkM: (at, from, to) => (at === "b" && from === "x" && to === "y" ? 40 : null),
};
const journey: Journey = {
  summary: { stops: 2, interchanges: 1, walkingM: 150, walkingMode: "estimated", rideTimeS: 240, rideTimeQuality: "approximate" },
  legs: [
    { kind: "walk", direction: "to_station", stationId: "a", mode: "estimated", distanceM: 80, durationS: 64 },
    { kind: "metro", lineId: "x", fromStationId: "a", toStationId: "b", stationIds: ["a", "b"], stops: 1, towardsStationId: "b", rideTimeS: 120, rideTimeQuality: "approximate" },
    { kind: "interchange", atStationId: "b", toStationId: "b", fromLineId: "x", toLineId: "y" },
    { kind: "metro", lineId: "y", fromStationId: "b", toStationId: "c", stationIds: ["b", "c"], stops: 1, towardsStationId: "c", rideTimeS: 120, rideTimeQuality: "approximate" },
    { kind: "walk", direction: "from_station", stationId: "c", mode: "estimated", distanceM: 70, durationS: 56 },
  ],
};

describe("toApiJourney", () => {
  const out = toApiJourney(journey, ctx);

  it("keeps the summary", () => {
    expect(out.summary).toEqual(journey.summary);
  });

  it("maps Walking Legs to API places and keeps the chosen leg's own geometry", () => {
    expect(out.legs[0]).toEqual({
      kind: "walk", from: { type: "point", lat: 22.495, lon: 88.3 }, to: { type: "station", id: "a" },
      mode: "estimated", distanceM: 80, durationS: 64, geometry: walkLines["to_station:a"],
    });
    expect(out.legs[4]).toMatchObject({ kind: "walk", from: { type: "station", id: "c" }, to: { type: "landmark", id: "lmk-1" } });
    expect((out.legs[4] as { geometry: unknown }).geometry).toBe(walkLines["from_station:c"]);
  });

  it("maps Metro Legs with Line colour, straight Station geometry and bilingual direction", () => {
    expect(out.legs[1]).toEqual({
      kind: "metro", lineId: "x", colorHex: "#111111", fromStationId: "a", toStationId: "b", stops: 1, stationIds: ["a", "b"],
      geometry: { type: "LineString", coordinates: [[88.3, 22.5], [88.3, 22.52]] }, geometrySource: "straight",
      directionEn: "towards B", directionBn: "b-bn অভিমুখে", rideTimeS: 120, rideTimeQuality: "approximate",
    });
  });

  it("draws a Metro Leg along the Line's track when there is one", () => {
    const coordinates: [number, number][] = [[88.3, 22.5], [88.301, 22.51], [88.3, 22.52]];
    const tracked = toApiJourney(journey, { ...ctx, track: (lineId, from, to) => (lineId === "x" && from === "a" && to === "b" ? coordinates : null) });
    expect(tracked.legs[1]).toMatchObject({ geometry: { type: "LineString", coordinates }, geometrySource: "line" });
    expect(tracked.legs[3]).toMatchObject({ geometrySource: "straight" });
  });

  it("maps an Interchange with its walk distance, or null when unknown", () => {
    expect(out.legs[2]).toEqual({ kind: "interchange", atStationId: "b", fromLineId: "x", toLineId: "y", walkDistanceM: 40, walkQuality: "verified" });
    const other = toApiJourney({ ...journey, legs: [{ kind: "interchange", atStationId: "c", toStationId: "c", fromLineId: "x", toLineId: "y" }] }, ctx);
    expect(other.legs[0]).toMatchObject({ walkDistanceM: null, walkQuality: "approximate" }); // no verified distance: the default penalty is a weight only
  });
});
