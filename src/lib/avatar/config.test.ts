import { describe, expect, it } from "vitest";
import { ACCESSORY_IDS, AvatarConfig, BODY_SHAPE_IDS, DEFAULT_CONFIG, HAIR_COLOUR_IDS, HAIR_STYLE_IDS, OUTFIT_COLOUR_IDS, SKIN_TONE_IDS } from "./config";

describe("AvatarConfig", () => {
  it("offers the approved presets (DESIGN §5)", () => {
    expect([BODY_SHAPE_IDS, SKIN_TONE_IDS.length, HAIR_STYLE_IDS, HAIR_COLOUR_IDS, OUTFIT_COLOUR_IDS, ACCESSORY_IDS]).toEqual([
      ["narrow", "medium", "broad", "tall"],
      6,
      ["short", "shoulder", "long", "bun"],
      ["black", "dark-brown", "brown", "grey"],
      ["teal", "blue", "red", "orange", "mustard", "violet", "pink", "grey"],
      ["none", "bag", "umbrella"],
    ]);
  });

  it("has a valid default", () => {
    expect(DEFAULT_CONFIG).toEqual({ v: 1, bodyShape: "medium", skinTone: "tone-3", hair: { style: "short", colour: "black" }, outfitColour: "teal", accessory: "none", marker: "avatar" });
    expect(AvatarConfig.parse(DEFAULT_CONFIG)).toEqual(DEFAULT_CONFIG);
  });

  it("fills in the marker choice when it is missing", () => {
    expect(AvatarConfig.parse({ ...DEFAULT_CONFIG, marker: undefined }).marker).toBe("avatar");
  });

  it.each([
    ["a free colour", { outfitColour: "#ff0000" }],
    ["an unknown preset", { skinTone: "tone-7" }],
    ["another version", { v: 2 }],
    ["an extra field", { name: "x" }],
    ["an extra hair field", { hair: { style: "short", colour: "black", length: 3 } }],
    ["a missing field", { accessory: undefined }],
  ])("rejects %s", (_, change) => {
    expect(AvatarConfig.safeParse({ ...DEFAULT_CONFIG, ...change }).success).toBe(false);
  });
});
