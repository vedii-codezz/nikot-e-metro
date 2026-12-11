import { describe, expect, it } from "vitest";
import { chipTextColor, contrast, needsLightCasing } from "./line-color";

// Hex values are the ones DESIGN §2 lists (our own, chosen for contrast), with the contrast it documents.
describe("contrast", () => {
  it("matches the WCAG formula on known pairs", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrast("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
});

describe("chipTextColor", () => {
  it("is white on dark Line colours and dark text on the Yellow Line (DESIGN §2 table)", () => {
    for (const hex of ["#1D4ED8", "#15803D", "#7E22CE", "#BE185D", "#C2410C"]) expect(chipTextColor(hex)).toBe("#ffffff");
    expect(chipTextColor("#FACC15")).toBe("#162019");
  });
  it("always gives at least 4.5:1", () => {
    for (const hex of ["#1D4ED8", "#15803D", "#7E22CE", "#BE185D", "#C2410C", "#FACC15"]) expect(contrast(chipTextColor(hex), hex)).toBeGreaterThanOrEqual(4.5);
  });
  it("tolerates lower-case and missing #", () => {
    expect(chipTextColor("facc15")).toBe("#162019");
  });
});

describe("needsLightCasing", () => {
  it("is true only for colours that fail 3:1 on the light page (Yellow)", () => {
    expect(needsLightCasing("#FACC15")).toBe(true);
    for (const hex of ["#1D4ED8", "#15803D", "#7E22CE", "#BE185D", "#C2410C"]) expect(needsLightCasing(hex)).toBe(false);
  });
});
