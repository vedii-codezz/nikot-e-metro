import { describe, expect, it } from "vitest";
import { shortestPath } from "./dijkstra";
import { linear, makeNetwork, twoLines } from "./fixtures/networks";
import { buildGraph, stationNodes } from "./graph";
import { assembleJourney } from "./journey";
import type { NetworkInput, Walk } from "./types";

function plan(network: NetworkInput, from: string, to: string, walks?: { origin?: Walk; destination?: Walk }) {
  const g = buildGraph(network);
  const ends = (s: string) => stationNodes(g, s).map((node) => ({ node, walkS: 0 }));
  const path = shortestPath(g, ends(from), ends(to), "stops");
  if (!path) throw new Error("fixture has no route");
  return assembleJourney(g, path, walks);
}

describe("assembleJourney", () => {
  it("merges consecutive rides into one Metro Leg with direction and ride time", () => {
    const j = plan(linear, "a", "d");
    expect(j.legs).toEqual([
      {
        kind: "metro",
        lineId: "red",
        fromStationId: "a",
        toStationId: "d",
        stationIds: ["a", "b", "c", "d"],
        stops: 3,
        towardsStationId: "d",
        rideTimeS: 360,
        rideTimeQuality: "approximate",
      },
    ]);
    expect(j.summary).toEqual({
      stops: 3,
      interchanges: 0,
      walkingM: 0,
      walkingMode: null,
      rideTimeS: 360,
      rideTimeQuality: "approximate",
    });
  });

  it("points travel direction at the line end in the direction of travel", () => {
    expect(plan(linear, "c", "a").legs[0]).toMatchObject({ towardsStationId: "a", stationIds: ["c", "b", "a"] });
  });

  it("splits at an Interchange into Metro, Interchange, Metro legs", () => {
    const j = plan(twoLines, "a", "q");
    expect(j.legs.map((l) => l.kind)).toEqual(["metro", "interchange", "metro"]);
    expect(j.legs[0]).toMatchObject({ lineId: "red", fromStationId: "a", toStationId: "c", stops: 2, towardsStationId: "d" });
    expect(j.legs[1]).toEqual({ kind: "interchange", atStationId: "c", toStationId: "c", fromLineId: "red", toLineId: "blue" });
    expect(j.legs[2]).toMatchObject({ lineId: "blue", fromStationId: "c", toStationId: "q", stops: 1, towardsStationId: "q" });
    expect(j.summary).toMatchObject({ stops: 3, interchanges: 1, rideTimeS: 360 });
  });

  it("marks verified ride time when every Connection has a time", () => {
    const n = makeNetwork({ lines: [{ id: "red", stations: ["a", "b"], times: [95] }] });
    expect(plan(n, "a", "b").summary).toMatchObject({ rideTimeS: 95, rideTimeQuality: "verified" });
  });

  it("same origin and destination gives no Metro Legs", () => {
    const j = plan(linear, "b", "b");
    expect(j.legs).toEqual([]);
    expect(j.summary).toMatchObject({ stops: 0, interchanges: 0, rideTimeS: 0 });
  });

  describe("Walking Legs", () => {
    const toA: Walk = { stationId: "a", mode: "routed", distanceM: 300, durationS: 240 };
    const fromD: Walk = { stationId: "d", mode: "estimated", distanceM: 520, durationS: 416 };

    it("adds walks at both ends and totals them", () => {
      const j = plan(linear, "a", "d", { origin: toA, destination: fromD });
      expect(j.legs[0]).toEqual({ kind: "walk", direction: "to_station", ...toA });
      expect(j.legs.at(-1)).toEqual({ kind: "walk", direction: "from_station", ...fromD });
      expect(j.summary).toMatchObject({ walkingM: 820, walkingMode: "estimated" });
    });

    it("walkingMode is routed only when every walk is routed", () => {
      const j = plan(linear, "a", "d", { origin: toA, destination: { ...fromD, mode: "routed" } });
      expect(j.summary.walkingMode).toBe("routed");
    });

    it("throws when a walk does not match the path's end station", () => {
      expect(() => plan(linear, "a", "d", { origin: { ...toA, stationId: "b" } })).toThrow(/b/);
    });
  });
});
