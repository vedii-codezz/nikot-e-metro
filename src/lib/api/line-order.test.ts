import { describe, expect, it } from "vitest";
import { orderAlongLine } from "./line-order";

// Fictional ids. Links are undirected Connections of one Line.
const chain = [["c", "d"], ["a", "b"], ["b", "c"]] as [string, string][];

describe("orderAlongLine", () => {
  it("walks the Connections from a terminus, whatever order the Stations and links come in", () => {
    expect(orderAlongLine(["d", "b", "a", "c"], chain)).toEqual(["a", "b", "c", "d"]);
  });

  it("starts at the terminus with the lowest rank, so the direction follows the source order", () => {
    const rank = new Map([["d", 1], ["c", 2], ["b", 3], ["a", 4]]);
    expect(orderAlongLine(["a", "b", "c", "d"], chain, rank)).toEqual(["d", "c", "b", "a"]);
  });

  it("falls back to id order when there is no rank", () => {
    expect(orderAlongLine(["a", "b", "c", "d"], chain)[0]).toBe("a");
  });

  it("keeps a gap (closed or unverified Connection) as separate runs, each from its own terminus, in rank order", () => {
    // a-b   c-d   (b-c missing)
    expect(orderAlongLine(["d", "c", "b", "a"], [["a", "b"], ["c", "d"]])).toEqual(["a", "b", "c", "d"]);
  });

  it("appends Stations with no Connection at all, in rank then id order", () => {
    expect(orderAlongLine(["z", "a", "b", "y"], [["a", "b"]], new Map([["y", 9], ["z", 8]]))).toEqual(["a", "b", "z", "y"]);
  });

  it("ignores links that touch Stations outside the list, and never repeats a Station", () => {
    expect(orderAlongLine(["a", "b"], [["a", "b"], ["b", "x"], ["a", "b"]])).toEqual(["a", "b"]);
  });

  it("handles a loop (no terminus) and a branch without losing or repeating Stations", () => {
    const loop = orderAlongLine(["a", "b", "c"], [["a", "b"], ["b", "c"], ["c", "a"]]);
    expect([...loop].sort()).toEqual(["a", "b", "c"]);
    const branch = orderAlongLine(["a", "b", "c", "d"], [["a", "b"], ["b", "c"], ["b", "d"]]);
    expect(branch).toHaveLength(4);
    expect(new Set(branch).size).toBe(4);
    expect(branch[0]).toBe("a");
  });

  it("returns an empty list for no Stations", () => {
    expect(orderAlongLine([], [])).toEqual([]);
  });
});
