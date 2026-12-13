import { describe, expect, it } from "vitest";
import type { Coord } from "./bearing";
import { trackBearingAt, sliceLine } from "./slice-line";

// Fictional Line running north, with a branch going east from 22.52.
const trunk: Coord[] = [[88.3, 22.5], [88.3, 22.51], [88.3, 22.52], [88.3, 22.53]];
const branch: Coord[] = [[88.3, 22.52], [88.31, 22.52], [88.32, 22.52]];
const at = (lon: number, lat: number) => ({ lon, lat });
const slice = (parts: Coord[][], from: { lat: number; lon: number }, to: { lat: number; lon: number }) => sliceLine(parts, from, to, 100);

describe("sliceLine", () => {
  it("cuts between the projections onto the segments, keeping the vertices in between", () => {
    const r = slice([trunk], at(88.3005, 22.505), at(88.3, 22.525));
    expect(r.source).toBe("line");
    expect(r.coordinates).toHaveLength(4);
    expect(r.coordinates[0][0]).toBeCloseTo(88.3, 6);
    expect(r.coordinates[0][1]).toBeCloseTo(22.505, 6);
    expect(r.coordinates.slice(1, 3)).toEqual([[88.3, 22.51], [88.3, 22.52]]);
    expect(r.coordinates[3][1]).toBeCloseTo(22.525, 6);
  });
  it("runs backwards when travelling against the drawn direction", () => {
    const forward = slice([trunk], at(88.3, 22.505), at(88.3, 22.525));
    const reverse = slice([trunk], at(88.3, 22.525), at(88.3, 22.505));
    expect(reverse.coordinates).toEqual([...forward.coordinates].reverse());
  });
  it("does not repeat a vertex when an end sits on one", () => {
    expect(slice([trunk], at(88.3, 22.51), at(88.3, 22.52)).coordinates).toEqual([[88.3, 22.51], [88.3, 22.52]]);
  });
  it("picks the branch that holds both ends", () => {
    const r = slice([trunk, branch], at(88.305, 22.52), at(88.32, 22.52));
    expect(r.source).toBe("line");
    expect(r.coordinates.at(-1)).toEqual([88.32, 22.52]);
    expect(r.coordinates.every((c) => c[1] === 22.52)).toBe(true);
  });
  it.each([
    ["there is no geometry", [] as Coord[][], at(88.3, 22.5), at(88.3, 22.53)],
    ["an end is farther from the track than allowed", [trunk], at(88.31, 22.505), at(88.3, 22.525)],
    ["the ends are on different parts", [trunk.slice(0, 2), branch], at(88.3, 22.5), at(88.32, 22.52)],
  ])("falls back to a straight segment when %s", (_why, parts, from, to) => {
    expect(slice(parts, from, to)).toEqual({ source: "straight", coordinates: [[from.lon, from.lat], [to.lon, to.lat]] });
  });
});

describe("trackBearingAt", () => {
  // Fictional track: north up the 88.3 meridian, then due east.
  const bend: [number, number][] = [[88.3, 22.5], [88.3, 22.51], [88.31, 22.51]];

  it("gives the heading of the segment nearest the point, including at both ends", () => {
    expect(trackBearingAt([bend], { lat: 22.505, lon: 88.3001 }, 50)).toBeCloseTo(0, 1);
    expect(trackBearingAt([bend], { lat: 22.5101, lon: 88.305 }, 50)).toBeCloseTo(90, 1);
    expect(trackBearingAt([bend], { lat: 22.51, lon: 88.31 }, 50)).toBeCloseTo(90, 1);
    expect(trackBearingAt([bend], { lat: 22.5, lon: 88.3 }, 50)).toBeCloseTo(0, 1);
  });

  it("takes the nearest part, and is null when no track is close enough", () => {
    const far: [number, number][] = [[88.4, 22.5], [88.41, 22.5]];
    expect(trackBearingAt([far, bend], { lat: 22.505, lon: 88.3 }, 50)).toBeCloseTo(0, 1);
    expect(trackBearingAt([bend], { lat: 22.505, lon: 88.302 }, 50)).toBeNull();
    expect(trackBearingAt([], { lat: 22.5, lon: 88.3 }, 50)).toBeNull();
  });
});
