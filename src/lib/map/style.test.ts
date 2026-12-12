import { describe, expect, it } from "vitest";
import { blankStyle, DEFAULT_STYLES, mapStyleUrl } from "./style";

describe("mapStyleUrl", () => {
  it("defaults to OpenFreeMap liberty (light) and dark", () => {
    expect(mapStyleUrl("light", {})).toBe("https://tiles.openfreemap.org/styles/liberty");
    expect(mapStyleUrl("dark", {})).toBe("https://tiles.openfreemap.org/styles/dark");
    expect(DEFAULT_STYLES.light).toContain("liberty");
  });
  it("uses the env URLs when they are http(s), so a MapTiler style can be swapped in", () => {
    const env = { NEXT_PUBLIC_MAP_STYLE_LIGHT_URL: "https://example.test/l.json", NEXT_PUBLIC_MAP_STYLE_DARK_URL: "https://example.test/d.json" };
    expect(mapStyleUrl("light", env)).toBe("https://example.test/l.json");
    expect(mapStyleUrl("dark", env)).toBe("https://example.test/d.json");
  });
  it("ignores empty or non-http values", () => {
    expect(mapStyleUrl("light", { NEXT_PUBLIC_MAP_STYLE_LIGHT_URL: "" })).toBe(DEFAULT_STYLES.light);
    expect(mapStyleUrl("dark", { NEXT_PUBLIC_MAP_STYLE_DARK_URL: "javascript:alert(1)" })).toBe(DEFAULT_STYLES.dark);
  });
});

describe("blankStyle", () => {
  it("is a self-contained background, so the saved network can be drawn with no connection", () => {
    for (const scheme of ["light", "dark"] as const) {
      const style = blankStyle(scheme);
      expect(style.sources).toEqual({});
      expect(style.layers.map((l) => l.type)).toEqual(["background"]);
      expect(JSON.stringify(style)).not.toContain("http");
    }
  });
});
