import { Box3, Color, Vector3, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { previewTrain } from "./preview-train";
import { bandModel, interchangeModel, stationModel } from "./station-models";

const triangles = (g: BufferGeometry) => g.index!.count / 3;
const bounds = (g: BufferGeometry) => new Box3().setFromBufferAttribute(g.getAttribute("position") as never);
const size = (g: BufferGeometry) => bounds(g).getSize(new Vector3());

describe.each([
  ["Station Model", () => stationModel("light")],
  ["Interchange Model", () => interchangeModel("light")],
  ["Preview Train", () => previewTrain("#123456").levels],
] as const)("%s", (_, build) => {
  const levels = build();

  it("has three detail levels, each cheaper than the one before, all low-poly", () => {
    const counts = levels.map(triangles);
    expect(levels).toHaveLength(3);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(new Set(counts).size).toBe(3);
    expect(counts[0]).toBeLessThan(500);
  });
  it("is coloured, stands on the ground and is building-sized in metres", () => {
    for (const g of levels) {
      expect(g.getAttribute("color").count).toBe(g.getAttribute("position").count);
      expect(bounds(g).min.z).toBeCloseTo(0, 5);
      const { x, y, z } = size(g);
      expect(Math.max(x, y)).toBeLessThan(80);
      expect(z).toBeLessThan(25);
    }
  });
});

it("draws an Interchange differently from an ordinary Station", () => {
  expect(size(interchangeModel("light")[0]).x).toBeGreaterThan(size(stationModel("light")[0]).x);
});

it("uses the light or dark Monsoon Green for the Station Models", () => {
  const colours = (s: "light" | "dark") => Array.from(stationModel(s)[0].getAttribute("color").array).join();
  expect(colours("light")).not.toBe(colours("dark"));
});

it("gives the Preview Train the Line colour it is handed, pointing north", () => {
  for (const hex of ["#123456", "#abcdef"]) expect(`#${previewTrain(hex).material.color.getHexString()}`).toBe(hex);
  const train = previewTrain("#123456");
  expect(train.material.vertexColors).toBe(true);
  expect(size(train.levels[0]).y).toBeGreaterThan(size(train.levels[0]).x * 3);
});

it.each([[false, stationModel], [true, interchangeModel]] as const)("has a white band a little wider than the walls at each detail level (interchange: %s)", (interchange, model) => {
  const bands = bandModel(interchange);
  expect(bands).toHaveLength(3);
  for (const [level, band] of bands.entries()) {
    expect(Array.from(band.getAttribute("color").array).every((c) => c === 1)).toBe(true); // takes the Line colour as it is
    expect(bounds(band).min.z).toBeCloseTo(0, 5);
    expect(size(band).z).toBeCloseTo(1, 5);
    const walls = level === 2 ? size(model("light")[2]).x : interchange ? 36 : 16;
    expect(size(band).x).toBeGreaterThan(walls);
    expect(size(band).x).toBeLessThan(walls + 1.5);
  }
});

it.each([["light", "#162019"], ["dark", "#e6ece8"]] as const)("rings the Interchange Model in the text colour (%s)", (scheme, hex) => {
  const want = new Color(hex);
  for (const g of interchangeModel(scheme)) {
    const c = g.getAttribute("color").array;
    const found = Array.from({ length: c.length / 3 }, (_, i) => [c[i * 3], c[i * 3 + 1], c[i * 3 + 2]]).some(([r, gr, b]) => Math.abs(r - want.r) + Math.abs(gr - want.g) + Math.abs(b - want.b) < 1e-4);
    expect(found).toBe(true);
  }
});
