import { describe, expect, it } from "vitest";
import { disconnected, linear, makeNetwork, withExcluded } from "./fixtures/networks";
import { buildGraph } from "./graph";
import { planJourney } from "./plan";
import type { Walk } from "./types";

const walk = (stationId: string, durationS: number, mode: Walk["mode"] = "estimated"): Walk => ({
  stationId,
  mode,
  distanceM: (durationS / 60) * 75,
  durationS,
});

// red: a – b – c – d – e – f – g
const longLine = buildGraph(makeNetwork({ lines: [{ id: "red", stations: ["a", "b", "c", "d", "e", "f", "g"] }] }));

describe("planJourney with walking at both ends", () => {
  it("a farther station with a shorter ride wins when the total is lower", () => {
    // Near a: 1 stop-equivalent walk + 6 stops = 7. Far f: 4 stop-equivalents + 1 stop = 5.
    const j = planJourney(longLine, { walks: [walk("a", 120), walk("f", 480)] }, { station: "g" }, "stops");
    expect(j?.legs[0]).toMatchObject({ kind: "walk", stationId: "f", durationS: 480 });
    expect(j?.legs[1]).toMatchObject({ kind: "metro", fromStationId: "f", toStationId: "g", stops: 1 });
  });

  it("the nearer station wins when the ride saving is smaller than the extra walk", () => {
    // Near a: 1 + 6 = 7. Far f: 900 s = 7.5 stop-equivalents + 1 = 8.5.
    const j = planJourney(longLine, { walks: [walk("a", 120), walk("f", 900)] }, { station: "g" }, "stops");
    expect(j?.legs[0]).toMatchObject({ kind: "walk", stationId: "a" });
  });

  it("chooses among destination stations the same way, in time mode", () => {
    // To e then walk 600 s: 4×120 + 600 = 1080 s. To g then walk 60 s: 6×120 + 60 = 780 s.
    const j = planJourney(longLine, { station: "a" }, { walks: [walk("e", 600), walk("g", 60)] }, "time");
    expect(j?.legs.at(-1)).toMatchObject({ kind: "walk", direction: "from_station", stationId: "g" });
    expect(j?.legs[0]).toMatchObject({ kind: "metro", fromStationId: "a" });
  });

  it("uses the shortest walk when one station is offered twice", () => {
    const j = planJourney(longLine, { walks: [walk("a", 600), walk("a", 120)] }, { station: "b" }, "stops");
    expect(j?.legs[0]).toMatchObject({ kind: "walk", stationId: "a", durationS: 120 });
  });

  it("station to station has no Walking Legs", () => {
    const j = planJourney(buildGraph(linear), { station: "a" }, { station: "d" }, "stops");
    expect(j?.legs.map((l) => l.kind)).toEqual(["metro"]);
    expect(j?.summary.walkingMode).toBeNull();
  });

  it("both ends walking to the same station gives two walks and no ride", () => {
    const j = planJourney(longLine, { walks: [walk("c", 120)] }, { walks: [walk("c", 60)] }, "stops");
    expect(j?.legs.map((l) => l.kind)).toEqual(["walk", "walk"]);
    expect(j?.summary).toMatchObject({ stops: 0, walkingM: 225 });
  });

  it("ignores walks to stations outside the routing graph", () => {
    const g = buildGraph(withExcluded);
    const j = planJourney(g, { walks: [walk("e", 60), walk("d", 300)] }, { station: "a" }, "stops");
    expect(j?.legs[0]).toMatchObject({ kind: "walk", stationId: "d" }); // e is a planned station
  });

  it("returns null when unreachable or when no walk candidates are given", () => {
    const g = buildGraph(disconnected);
    expect(planJourney(g, { walks: [walk("a", 60)] }, { walks: [walk("n", 60)] }, "stops")).toBeNull();
    expect(planJourney(g, { walks: [] }, { station: "b" }, "stops")).toBeNull();
  });
});
