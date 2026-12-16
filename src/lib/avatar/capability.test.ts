import { describe, expect, it } from "vitest";
import { markerMode } from "./capability";
import { DEFAULT_CONFIG } from "./config";

const fine = { config: DEFAULT_CONFIG, webgl: true, reducedMotion: false, slow3d: false, slowSprite: false };

describe("markerMode", () => {
  it("draws the avatar in 3D when nothing stands in the way", () => {
    expect(markerMode(fine)).toBe("3d");
  });
  it("uses the sprite once 3D has proved slow", () => {
    expect(markerMode({ ...fine, slow3d: true })).toBe("sprite");
  });
  it.each([
    ["no avatar", { config: null }],
    ["the user chose the simple pin", { config: { ...DEFAULT_CONFIG, marker: "pin" as const } }],
    ["no WebGL", { webgl: false }],
    ["reduced motion", { reducedMotion: true }],
    ["the sprite is slow too", { slow3d: true, slowSprite: true }],
  ])("falls back to the pin: %s", (_, over) => {
    expect(markerMode({ ...fine, ...over })).toBe("pin");
  });
});
