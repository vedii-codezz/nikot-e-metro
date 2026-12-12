import { describe, expect, it } from "vitest";
import type { Coord } from "../routing/bearing";
import { buildTimeline, sampleTimeline, type PreviewLeg } from "./timeline";

// Fictional Journey running north: routed walk, ride, Interchange, a ride twice as long, estimated walk.
const line = (from: number, to: number): Coord[] => [[88.3, from], [88.3, to]];
const legs: PreviewLeg[] = [
  { kind: "walk", mode: "routed", coordinates: line(22.5, 22.51) },
  { kind: "metro", lineId: "x", coordinates: line(22.51, 22.52) },
  { kind: "interchange" },
  { kind: "metro", lineId: "y", coordinates: line(22.52, 22.54) },
  { kind: "walk", mode: "estimated", coordinates: line(22.54, 22.55) },
];

describe("buildTimeline", () => {
  const t = buildTimeline(legs); // 0.04° of latitude is about 4.45 km

  it("lasts in proportion to the route length, on one scale for walking and train", () => {
    expect(t.durationS).toBeCloseTo(4.45 * 1.5, 1);
    expect(t.segments.map((s) => [s.legIndex, s.kind, +(s.endT - s.startT).toFixed(3)])).toEqual([[0, "walk", 0.25], [1, "metro", 0.25], [3, "metro", 0.5]]);
    expect(t.segments.at(-1)!.endT).toBe(1);
  });
  it("lasts at least 6 s and at most 20 s", () => {
    const ride = (degrees: number) => buildTimeline([{ kind: "metro", lineId: "x", coordinates: line(22.5, 22.5 + degrees) }]).durationS;
    expect(ride(0.009)).toBe(6); // about 1 km
    expect(ride(0.13)).toBe(20); // about 14.5 km
  });
  it("never animates an estimated walk", () => expect(t.segments.some((s) => s.legIndex === 4)).toBe(false));
  it("marks each Interchange where one ride ends, taking no time", () => {
    expect(t.interchanges).toEqual([{ legIndex: 2, t: 0.5, position: [88.3, 22.52] }]);
  });
  it("is empty when nothing can move", () => {
    const none = buildTimeline([legs[4], { kind: "metro", lineId: "x", coordinates: line(22.5, 22.5) }]);
    expect(none).toEqual({ durationS: 0, segments: [], interchanges: [] });
    expect(sampleTimeline(none, 0.5)).toBeNull();
  });
});

describe("sampleTimeline", () => {
  const t = buildTimeline(legs);

  it("scrubs to any t with the position, heading and Line there", () => {
    expect(sampleTimeline(t, 0)).toMatchObject({ kind: "walk", position: [88.3, 22.5] });
    const ride = sampleTimeline(t, 0.375)!;
    expect(ride).toMatchObject({ kind: "metro", lineId: "x", legIndex: 1 });
    expect(ride.position[1]).toBeCloseTo(22.515, 4);
    expect(ride.bearingDeg).toBeCloseTo(0, 0);
    expect(sampleTimeline(t, 0.75)).toMatchObject({ lineId: "y" });
    expect(sampleTimeline(t, 1)).toMatchObject({ position: [88.3, 22.54] });
    expect(sampleTimeline(t, -3)).toEqual(sampleTimeline(t, 0));
    expect(sampleTimeline(t, 3)).toEqual(sampleTimeline(t, 1));
  });
  it("never goes backwards", () => {
    const lats = Array.from({ length: 101 }, (_, i) => sampleTimeline(t, i / 100)!.position[1]);
    expect(lats).toEqual([...lats].sort((a, b) => a - b));
  });
});
