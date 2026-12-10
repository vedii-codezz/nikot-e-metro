import { describe, expect, it } from "vitest";
import { makeNetwork } from "./fixtures/networks";
import { buildGraph } from "./graph";
import { rideTime } from "./ride-time";

const path = ["a@red", "b@red", "c@red"];
const graphWith = (times: (number | null)[]) => buildGraph(makeNetwork({ lines: [{ id: "red", stations: ["a", "b", "c"], times }] }));

describe("rideTime", () => {
  it("all Connections verified → verified sum", () => {
    expect(rideTime(graphWith([90, 100]), path)).toEqual({ rideTimeS: 190, rideTimeQuality: "verified" });
  });

  it("any Connection without a time → 120 s default and approximate", () => {
    expect(rideTime(graphWith([90, null]), path)).toEqual({ rideTimeS: 210, rideTimeQuality: "approximate" });
    expect(rideTime(graphWith([null, null]), path)).toEqual({ rideTimeS: 240, rideTimeQuality: "approximate" });
  });

  it("does not add the Interchange penalty to ride time", () => {
    const g = buildGraph(
      makeNetwork({
        lines: [
          { id: "red", stations: ["a", "c"], times: [100] },
          { id: "blue", stations: ["c", "q"], times: [80] },
        ],
        interchanges: [{ from: ["c", "red"], to: ["c", "blue"] }],
      }),
    );
    expect(rideTime(g, ["a@red", "c@red", "c@blue", "q@blue"])).toEqual({ rideTimeS: 180, rideTimeQuality: "verified" });
  });

  it("a path with no rides is 0 s and verified (no default used)", () => {
    expect(rideTime(graphWith([90, 100]), ["b@red"])).toEqual({ rideTimeS: 0, rideTimeQuality: "verified" });
  });

  it("throws for a path that is not in the graph", () => {
    expect(() => rideTime(graphWith([90, 100]), ["a@red", "c@red"])).toThrow(/a@red.*c@red/);
  });
});
