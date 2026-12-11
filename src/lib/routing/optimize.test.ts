import { describe, expect, it } from "vitest";
import { shortestPath } from "./dijkstra";
import { interchangeTrade, makeNetwork, penaltyFlip } from "./fixtures/networks";
import { buildGraph } from "./graph";
import { planJourney } from "./plan";
import type { Walk } from "./types";

const walk = (stationId: string, durationS: number): Walk => ({ stationId, mode: "estimated", distanceM: (durationS / 60) * 75, durationS });
const line = buildGraph(makeNetwork({ lines: [{ id: "red", stations: ["a", "b", "c", "d", "e", "f", "g"] }] }));

describe("optimize: fewest_interchanges", () => {
  const g = buildGraph(interchangeTrade);

  it("fewest_stops accepts one Interchange to save stops", () => {
    expect(planJourney(g, { station: "s" }, { station: "t" }, "stops")?.summary).toMatchObject({ stops: 2, interchanges: 1 });
  });

  it("fewest_interchanges stays on one Line even when it is longer", () => {
    const j = planJourney(g, { station: "s" }, { station: "t" }, "stops", "fewest_interchanges");
    expect(j?.summary).toMatchObject({ stops: 6, interchanges: 0 });
  });

  it("among equal Interchanges it takes the fewest stops", () => {
    const j = planJourney(buildGraph(penaltyFlip), { station: "s" }, { station: "t" }, "stops", "fewest_interchanges");
    expect(j?.summary).toMatchObject({ stops: 4, interchanges: 0 });
  });
});

describe("optimize: least_walking", () => {
  it("takes the nearer Station even though the farther one saves most of the ride", () => {
    const origin = { walks: [walk("a", 60), walk("f", 480)] };
    expect(planJourney(line, origin, { station: "g" }, "stops")?.legs[0]).toMatchObject({ stationId: "f" }); // default trades walk for ride
    expect(planJourney(line, origin, { station: "g" }, "stops", "least_walking")?.legs[0]).toMatchObject({ kind: "walk", stationId: "a", durationS: 60 });
  });

  it("counts walking at both ends, then breaks ties on Interchanges and stops", () => {
    const j = planJourney(line, { walks: [walk("a", 100)] }, { walks: [walk("g", 50), walk("e", 50)] }, "stops", "least_walking");
    expect(j?.legs.at(-1)).toMatchObject({ kind: "walk", stationId: "e" }); // same walk, fewer stops
  });

  it("is deterministic and finds nothing when no target is reachable", () => {
    expect(shortestPath(line, [], [], "stops", "least_walking")).toBeNull();
  });
});

describe("optimize: default is unchanged", () => {
  it("omitting it equals fewest_stops", () => {
    const g = buildGraph(interchangeTrade);
    const src = [{ node: "s@red", walkS: 0 }];
    const dst = [{ node: "t@red", walkS: 0 }];
    expect(shortestPath(g, src, dst, "stops")).toEqual(shortestPath(g, src, dst, "stops", "fewest_stops"));
  });
});
