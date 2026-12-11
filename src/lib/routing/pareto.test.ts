import { describe, expect, it } from "vitest";
import { compareResults, shortestPath, type Endpoint, type PathResult } from "./dijkstra";
import { interchangeTrade, makeNetwork, penaltyFlip, twoLines } from "./fixtures/networks";
import { buildGraph, stationNodes } from "./graph";
import { paretoPaths } from "./pareto";

const vec = (p: PathResult) => [p.stops, p.interchanges, p.walkS];
const dominates = (a: PathResult, b: PathResult) => vec(a).every((x, i) => x <= vec(b)[i]) && vec(a).some((x, i) => x < vec(b)[i]);
const at = (g: ReturnType<typeof buildGraph>, id: string, walkS = 0): Endpoint[] => stationNodes(g, id).map((node) => ({ node, walkS }));

const line = buildGraph(makeNetwork({ lines: [{ id: "red", stations: ["a", "b", "c", "d", "e", "f", "g"] }] }));
const parallel = buildGraph(
  makeNetwork({ lines: [{ id: "red", stations: ["s", "m", "t"] }, { id: "blue", stations: ["s", "p", "q", "t"] }] }),
);

describe("paretoPaths", () => {
  it("returns both sides of a stops / Interchanges trade-off, best by the default weights first", () => {
    const g = buildGraph(interchangeTrade);
    const r = paretoPaths(g, at(g, "s"), at(g, "t"), "stops");
    expect(r.map((p) => [p.stops, p.interchanges])).toEqual([[2, 1], [6, 0]]);
  });

  it("returns both sides of a walking / stops trade-off", () => {
    const sources = [{ node: "a@red", walkS: 60 }, { node: "f@red", walkS: 480 }];
    const r = paretoPaths(line, sources, [{ node: "g@red", walkS: 0 }], "stops");
    expect(r.map(vec)).toEqual([[1, 0, 480], [6, 0, 60]]);
  });

  it("drops a path that is no better on anything (parallel Line with an extra stop)", () => {
    const r = paretoPaths(parallel, at(parallel, "s"), at(parallel, "t"), "stops");
    expect(r.map((p) => p.stops)).toEqual([2]);
  });

  it("never returns a dominated or duplicate result, on any fixture", () => {
    for (const net of [interchangeTrade, penaltyFlip, twoLines]) {
      const g = buildGraph(net);
      const ids = [...new Set([...g.nodes.values()].map((n) => n.stationId))];
      for (const from of ids) for (const to of ids) {
        if (from === to) continue;
        const r = paretoPaths(g, at(g, from), at(g, to), "stops");
        for (const a of r) for (const b of r) {
          if (a === b) continue;
          expect(dominates(a, b)).toBe(false);
          expect(vec(a)).not.toEqual(vec(b));
        }
      }
    }
  });

  it("always contains the default optimum (the same path shortestPath finds)", () => {
    for (const net of [interchangeTrade, penaltyFlip]) {
      const g = buildGraph(net);
      const best = shortestPath(g, at(g, "s"), at(g, "t"), "stops")!;
      expect(paretoPaths(g, at(g, "s"), at(g, "t"), "stops")[0].nodes).toEqual(best.nodes);
      expect([...paretoPaths(g, at(g, "s"), at(g, "t"), "stops")].sort(compareResults)[0].nodes).toEqual(best.nodes);
    }
  });

  it("caps the labels kept per node and still keeps the best one", () => {
    const sources = [{ node: "a@red", walkS: 60 }, { node: "f@red", walkS: 480 }];
    const r = paretoPaths(line, sources, [{ node: "g@red", walkS: 0 }], "stops", 1);
    expect(r.map(vec)).toEqual([[1, 0, 480]]);
  });

  it("is empty when nothing is reachable or there are no ends", () => {
    expect(paretoPaths(line, [], [{ node: "g@red", walkS: 0 }], "stops")).toEqual([]);
    expect(paretoPaths(line, [{ node: "a@red", walkS: 0 }], [], "stops")).toEqual([]);
  });
});
