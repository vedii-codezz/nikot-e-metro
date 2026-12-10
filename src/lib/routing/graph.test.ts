import { describe, expect, it } from "vitest";
import { linear, makeNetwork, twoLines, withExcluded } from "./fixtures/networks";
import { buildGraph, nodeId } from "./graph";
import type { Graph } from "./types";

const targets = (g: Graph, from: string) => (g.edges.get(from) ?? []).map((e) => `${e.kind}:${e.to}`).sort();

describe("buildGraph", () => {
  it("creates one node per Station on each Line, with ride edges both ways", () => {
    const g = buildGraph(linear);
    expect([...g.nodes.keys()].sort()).toEqual(["a@red", "b@red", "c@red", "d@red"]);
    expect(g.nodes.get("b@red")).toEqual({ id: "b@red", stationId: "b", lineId: "red", seq: 2 });
    expect(targets(g, "b@red")).toEqual(["ride:a@red", "ride:c@red"]);
    expect(targets(g, "a@red")).toEqual(["ride:b@red"]);
  });

  it("records each Line's first and last station by seq", () => {
    expect(buildGraph(linear).lineEnds.get("red")).toEqual({ firstStationId: "a", lastStationId: "d" });
  });

  it("adds Interchange edges in both directions", () => {
    const g = buildGraph(twoLines);
    expect(targets(g, "c@red")).toContain("interchange:c@blue");
    expect(targets(g, "c@blue")).toContain("interchange:c@red");
  });

  it("keeps the Connection's travel time on ride edges", () => {
    const g = buildGraph(makeNetwork({ lines: [{ id: "red", stations: ["a", "b"], times: [95] }] }));
    expect(g.edges.get("a@red")).toEqual([{ kind: "ride", to: "b@red", travelTimeS: 95 }]);
  });

  it("respects one-way Connections", () => {
    const n = makeNetwork({ lines: [{ id: "red", stations: ["a", "b"] }] });
    n.connections[0].bidirectional = false;
    const g = buildGraph(n);
    expect(targets(g, "a@red")).toEqual(["ride:b@red"]);
    expect(targets(g, "b@red")).toEqual([]);
  });

  describe("uses only verified operational data", () => {
    const g = buildGraph(withExcluded);

    it("ignores an unverified Connection", () => {
      expect(targets(g, "a@red")).toEqual(["ride:b@red"]);
    });

    it("ignores a planned Station and its Connections", () => {
      expect(g.nodes.has("e@red")).toBe(false);
      expect(targets(g, "d@red")).toEqual(["ride:c@red"]);
    });

    it("ignores a Line under construction entirely", () => {
      expect(g.nodes.has("c@pink")).toBe(false);
      expect(g.nodes.has("z@pink")).toBe(false);
    });

    it("ignores an unverified Interchange", () => {
      expect(targets(g, "b@red")).not.toContain("interchange:b@blue");
      expect(targets(g, "b@blue")).toEqual(["ride:y@blue"]);
    });

    it("computes line ends from routable stations only", () => {
      expect(g.lineEnds.get("red")).toEqual({ firstStationId: "a", lastStationId: "d" });
      expect(g.lineEnds.has("pink")).toBe(false);
    });
  });

  it("throws when a Connection references a Station not on its Line", () => {
    const n = makeNetwork({ lines: [{ id: "red", stations: ["a", "b"] }] });
    n.stationLines = n.stationLines.filter((sl) => sl.stationId !== "b");
    expect(() => buildGraph(n)).toThrow(/b.*red/);
  });

  it("builds node ids as station@line", () => {
    expect(nodeId("a", "red")).toBe("a@red");
  });
});
