import { describe, expect, it } from "vitest";
import { bearingDeg, lineLengthM, pointAlong, type Coord } from "./bearing";

const o: Coord = [88.3, 22.5];
// Fictional L-shaped line: 0.01° north, then 0.01° east.
const bend: Coord[] = [o, [88.3, 22.51], [88.31, 22.51]];

describe("bearingDeg", () => {
  it.each([["north", [88.3, 22.51], 0], ["east", [88.31, 22.5], 90], ["south", [88.3, 22.49], 180], ["west", [88.29, 22.5], 270]] as const)("points %s", (_n, to, deg) => {
    expect(bearingDeg(o, [...to])).toBeCloseTo(deg, 0);
  });
  it("is 0 for the same point", () => expect(bearingDeg(o, o)).toBe(0));
});

describe("pointAlong", () => {
  it("returns the ends at 0 and 1, clamping anything outside", () => {
    expect(pointAlong(bend, 0).position).toEqual(o);
    expect(pointAlong(bend, -1).position).toEqual(o);
    expect(pointAlong(bend, 1).position).toEqual([88.31, 22.51]);
    expect(pointAlong(bend, 2).position).toEqual([88.31, 22.51]);
  });
  it("measures by distance, not by vertex, and faces the segment it is on", () => {
    const first = pointAlong(bend, 0.25);
    expect(first.position[0]).toBeCloseTo(88.3, 6);
    expect(first.bearingDeg).toBeCloseTo(0, 0);
    const second = pointAlong(bend, 0.75);
    expect(second.position[1]).toBeCloseTo(22.51, 6);
    expect(second.bearingDeg).toBeCloseTo(90, 0);
    expect(lineLengthM([o, pointAlong(bend, 0.25).position])).toBeCloseTo(lineLengthM(bend) * 0.25, 0);
  });
  it("copes with repeated vertices and keeps the last real heading at the end", () => {
    const repeated: Coord[] = [o, o, [88.3, 22.51], [88.3, 22.51]];
    expect(pointAlong(repeated, 0).bearingDeg).toBeCloseTo(0, 0);
    expect(pointAlong(repeated, 1)).toMatchObject({ position: [88.3, 22.51], bearingDeg: expect.closeTo(0, 0) });
  });
  it("handles a single point, and rejects an empty line", () => {
    expect(pointAlong([o], 0.5)).toEqual({ position: o, bearingDeg: 0 });
    expect(() => pointAlong([], 0)).toThrow(RangeError);
  });
});
