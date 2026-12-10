import { describe, expect, it } from "vitest";
import { shortestPath } from "./dijkstra";
import {
  branch,
  disconnected,
  linear,
  makeNetwork,
  penaltyFlip,
  tieInterchanges,
  tieSameCost,
  tieStops,
  twoLines,
  withExcluded,
} from "./fixtures/networks";
import { buildGraph, stationNodes } from "./graph";
import type { NetworkInput, WeightMode } from "./types";

/** Station-to-station query: every node of a station is a source/target with no walking. */
function route(network: NetworkInput, from: string, to: string, weight: WeightMode = "stops") {
  const g = buildGraph(network);
  const ends = (stationId: string) => stationNodes(g, stationId).map((node) => ({ node, walkS: 0 }));
  return shortestPath(g, ends(from), ends(to), weight);
}

describe("shortestPath", () => {
  it("rides a single line in stops mode", () => {
    expect(route(linear, "a", "d")).toEqual({
      nodes: ["a@red", "b@red", "c@red", "d@red"],
      cost: 3,
      interchanges: 0,
      walkS: 0,
      stops: 3,
    });
  });

  it("uses verified times in time mode and 120 s where unknown", () => {
    const n = makeNetwork({ lines: [{ id: "red", stations: ["a", "b", "c"], times: [90, null] }] });
    expect(route(n, "a", "c", "time")?.cost).toBe(90 + 120);
  });

  it("changes lines through an Interchange and counts the penalty", () => {
    const stops = route(twoLines, "a", "q");
    expect(stops?.nodes).toEqual(["a@red", "b@red", "c@red", "c@blue", "q@blue"]);
    expect(stops).toMatchObject({ stops: 3, interchanges: 1, cost: 3 + 3 });
    expect(route(twoLines, "a", "q", "time")?.cost).toBe(3 * 120 + 300);
  });

  it.each<WeightMode>(["stops", "time"])("the Interchange penalty changes the chosen route (%s)", (weight) => {
    // blue+green has fewer stops (2) but pays the penalty; red (4 stops, no change) must win.
    const result = route(penaltyFlip, "s", "t", weight);
    expect(result?.nodes).toEqual(["s@red", "r1@red", "r2@red", "r3@red", "t@red"]);
    expect(result).toMatchObject({ stops: 4, interchanges: 0 });
  });

  describe("tie-breaks", () => {
    it("equal cost: fewer Interchanges wins", () => {
      const result = route(tieInterchanges, "s", "t");
      expect(result).toMatchObject({ cost: 5, interchanges: 0, stops: 5 });
    });

    it("equal cost, Interchanges and walking: fewer stops wins", () => {
      const result = route(tieStops, "s", "t", "time");
      expect(result).toMatchObject({ cost: 300, stops: 2 });
      expect(result?.nodes[0]).toBe("s@red");
    });

    it("equal cost, walking ties: less walking wins", () => {
      // From a: 3 stops (cost 3, no walk). From c: walk 240 s = 2 stop-equivalents + 1 stop (cost 3).
      const g = buildGraph(linear);
      const result = shortestPath(g, [{ node: "c@red", walkS: 240 }, { node: "a@red", walkS: 0 }], [{ node: "d@red", walkS: 0 }], "stops");
      expect(result).toMatchObject({ cost: 3, walkS: 0 });
      expect(result?.nodes[0]).toBe("a@red");
    });

    it("everything equal: station ids decide, regardless of input order", () => {
      const reversed = { ...tieSameCost, connections: [...tieSameCost.connections].reverse() };
      const expected = ["s@blue", "b1@blue", "t@blue"]; // "blue" < "red"
      expect(route(tieSameCost, "s", "t")?.nodes).toEqual(expected);
      expect(route(reversed, "s", "t")?.nodes).toEqual(expected);
    });
  });

  it("routes from one branch to the other through the junction", () => {
    // red: a – b – c, then c – d and c – e.
    expect(route(branch, "d", "e")?.nodes).toEqual(["d@red", "c@red", "e@red"]);
    expect(route(branch, "a", "e")).toMatchObject({ stops: 3 });
  });

  it("same origin and destination costs nothing", () => {
    expect(route(linear, "b", "b")).toEqual({ nodes: ["b@red"], cost: 0, interchanges: 0, walkS: 0, stops: 0 });
    expect(route(twoLines, "c", "c")).toMatchObject({ cost: 0, stops: 0, interchanges: 0 });
  });

  it("returns null when the destination is on a disconnected line", () => {
    expect(route(disconnected, "a", "n")).toBeNull();
    expect(route(disconnected, "m", "o")).toMatchObject({ stops: 2 });
  });

  it("returns null for unknown stations or empty endpoints", () => {
    expect(route(linear, "a", "nowhere")).toBeNull();
    const g = buildGraph(linear);
    expect(shortestPath(g, [], [{ node: "a@red", walkS: 0 }], "stops")).toBeNull();
    expect(shortestPath(g, [{ node: "ghost@red", walkS: 0 }], [{ node: "a@red", walkS: 0 }], "stops")).toBeNull();
  });

  it("never uses unverified or non-operational rows", () => {
    expect(route(withExcluded, "a", "d")?.nodes).toEqual(["a@red", "b@red", "c@red", "d@red"]);
    expect(route(withExcluded, "a", "e")).toBeNull();
    expect(route(withExcluded, "a", "y")).toBeNull();
  });

  it("converts walking to fractional stop-equivalents in stops mode, seconds in time mode", () => {
    const g = buildGraph(linear);
    const from = [{ node: "a@red", walkS: 60 }];
    const to = [{ node: "b@red", walkS: 30 }];
    expect(shortestPath(g, from, to, "stops")).toMatchObject({ cost: 1 + 90 / 120, walkS: 90 });
    expect(shortestPath(g, from, to, "time")).toMatchObject({ cost: 120 + 90, walkS: 90 });
  });
});
