import { describe, expect, it } from "vitest";
import { applyJourneyUpgrades, walkTargets, type Upgrade } from "./walk-upgrade";

const geo = (...c: [number, number][]) => ({ coordinates: c });
const walk = (mode: "estimated" | "routed", distanceM: number, c: [number, number][]) => ({ kind: "walk" as const, mode, distanceM, durationS: Math.round(distanceM / 1.25), geometry: geo(...c) });
const metro = { kind: "metro" as const, geometry: geo([88.31, 22.51], [88.32, 22.52]) };
const legs = [walk("estimated", 300, [[88.3, 22.5], [88.31, 22.51]]), metro, walk("estimated", 200, [[88.32, 22.52], [88.33, 22.53]])];

describe("walkTargets", () => {
  it("lists each Walking Leg of a Journey with its end points as lat/lon, keyed by position", () => {
    expect(walkTargets(legs)).toEqual([
      { key: "0", from: { lat: 22.5, lon: 88.3 }, to: { lat: 22.51, lon: 88.31 } },
      { key: "2", from: { lat: 22.52, lon: 88.32 }, to: { lat: 22.53, lon: 88.33 } },
    ]);
  });
  it("skips legs that already are routed or have no real path", () => {
    expect(walkTargets([walk("routed", 100, [[88.3, 22.5], [88.31, 22.51]]), walk("estimated", 0, [[88.3, 22.5]])])).toEqual([]);
  });
});

describe("applyJourneyUpgrades", () => {
  const up = (distanceM: number): Upgrade => ({ mode: "routed", distanceM, durationS: 90, geometry: { coordinates: [[88.3, 22.5], [88.305, 22.505], [88.31, 22.51]] } });

  it("replaces only the upgraded leg and recomputes the walking total and mode", () => {
    const r = applyJourneyUpgrades(legs, { "0": up(410) });
    expect(r.legs[0]).toMatchObject({ mode: "routed", distanceM: 410, durationS: 90 });
    expect(r.legs[2]).toBe(legs[2]);
    expect(r.walkingM).toBe(610);
    expect(r.walkingMode).toBe("estimated"); // one leg is still an estimate
  });

  it("is routed only when every Walking Leg is routed", () => {
    expect(applyJourneyUpgrades(legs, { "0": up(410), "2": up(250) }).walkingMode).toBe("routed");
  });

  it("with no upgrades returns the original legs and totals; no walking legs gives null mode", () => {
    const r = applyJourneyUpgrades(legs, {});
    expect(r.legs).toEqual(legs);
    expect(r.walkingM).toBe(500);
    expect(applyJourneyUpgrades([metro], {})).toMatchObject({ walkingM: 0, walkingMode: null });
  });
});
