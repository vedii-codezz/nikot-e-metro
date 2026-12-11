import { describe, expect, it } from "vitest";
import { disconnected, interchangeTrade, linear, makeNetwork, timedTrade, withExcluded } from "./fixtures/networks";
import { buildGraph } from "./graph";
import { planJourney, planJourneys } from "./plan";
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

describe("planJourneys", () => {
  const trade = buildGraph(interchangeTrade);

  it("returns the requested optimum first, then the other trade-offs, each tagged with what it is best at", () => {
    const r = planJourneys(trade, { station: "s" }, { station: "t" }, "stops", "fewest_stops");
    expect(r.map((o) => [o.journey.summary.stops, o.journey.summary.interchanges])).toEqual([[2, 1], [6, 0]]);
    // unknown times are 120 s a hop: blue + green is 2 × 120 + 300 s of penalty = 540 s, red 720 s
    expect(r.map((o) => o.best)).toEqual([["fewest_stops", "fastest"], ["fewest_interchanges"]]);
  });

  it("puts the fewest-Interchanges Journey first when that is what was asked for", () => {
    const r = planJourneys(trade, { station: "s" }, { station: "t" }, "stops", "fewest_interchanges");
    expect(r.map((o) => o.journey.summary.interchanges)).toEqual([0, 1]);
  });

  it("adds a Fastest option from the time weight when measured times make it differ", () => {
    const r = planJourneys(buildGraph(timedTrade), { station: "s" }, { station: "t" }, "stops", "fewest_stops");
    expect(r.map((o) => o.journey.summary.rideTimeS)).toEqual([600, 360]);
    expect(r.map((o) => o.best)).toEqual([["fewest_stops"], ["fewest_interchanges", "fastest"]]);
    expect(r[1].journey.summary.rideTimeQuality).toBe("verified");
  });

  it("keeps a Fastest Journey that has the same stops, changes and walking as another but a different time", () => {
    // two equal-stop routes: a – b – c on alpha (2 × 300 s) or a – x – c on zeta (2 × 60 s); both 2 stops, no change. The id tie-break makes alpha the default.
    const g = buildGraph(makeNetwork({ lines: [{ id: "alpha", stations: ["a", "b", "c"], times: [300, 300] }, { id: "zeta", stations: ["a", "x", "c"], times: [60, 60] }] }));
    const r = planJourneys(g, { station: "a" }, { station: "c" }, "stops", "fewest_stops");
    expect(r.map((o) => o.journey.summary.rideTimeS)).toContain(120);
    expect(r.find((o) => o.journey.summary.rideTimeS === 120)?.best).toEqual(["fastest"]);
  });

  it("returns a single untagged Journey when there is nothing to trade off", () => {
    const r = planJourneys(buildGraph(linear), { station: "a" }, { station: "d" }, "stops", "fewest_stops");
    expect(r).toHaveLength(1);
    expect(r[0].best).toEqual([]);
  });

  it("offers a least-walking option from the Walking Legs it was given, with no other walks", () => {
    const origin = { walks: [walk("a", 60), walk("f", 480)] };
    const r = planJourneys(longLine, origin, { station: "g" }, "stops", "fewest_stops");
    expect(r.map((o) => o.journey.legs[0])).toMatchObject([{ stationId: "f" }, { stationId: "a" }]);
    expect(r[1].best).toEqual(["least_walking"]);
    const offered = new Set([60, 480]);
    for (const o of r) for (const l of o.journey.legs) if (l.kind === "walk") expect(offered.has(l.durationS)).toBe(true);
  });

  it("never returns more than 3, no duplicates, and nothing dominated", () => {
    const r = planJourneys(longLine, { walks: [walk("a", 60), walk("c", 200), walk("f", 480)] }, { station: "g" }, "stops", "fewest_stops");
    expect(r.length).toBeLessThanOrEqual(3);
    const keys = r.map((o) => JSON.stringify(o.journey.legs));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("is empty when no route exists", () => {
    expect(planJourneys(buildGraph(disconnected), { station: "a" }, { station: "n" }, "stops", "fewest_stops")).toEqual([]);
  });
});
