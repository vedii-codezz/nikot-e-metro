import { describe, expect, it } from "vitest";
import { decodeAvatarCode, encodeAvatarCode, MAX_CODE_LENGTH } from "./code";
import { ACCESSORY_IDS, BODY_SHAPE_IDS, DEFAULT_CONFIG, HAIR_COLOUR_IDS, HAIR_STYLE_IDS, OUTFIT_COLOUR_IDS, SKIN_TONE_IDS, type AvatarConfig } from "./config";
import { bn } from "../i18n/bn";
import { en } from "../i18n/en";
import type { CodeError } from "./code";

const b64 = (s: string) => btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const code = (value: unknown) => `NEM1.${b64(JSON.stringify(value))}`;

const every = (): AvatarConfig[] =>
  BODY_SHAPE_IDS.flatMap((bodyShape) => SKIN_TONE_IDS.flatMap((skinTone) => HAIR_STYLE_IDS.flatMap((style) => HAIR_COLOUR_IDS.flatMap((colour) =>
    OUTFIT_COLOUR_IDS.flatMap((outfitColour) => ACCESSORY_IDS.flatMap((accessory) => (["avatar", "pin"] as const).map((marker) => ({ v: 1 as const, bodyShape, skinTone, hair: { style, colour }, outfitColour, accessory, marker }))))))));

describe("Avatar Code", () => {
  it("round-trips every possible avatar within the length limit", () => {
    const all = every();
    let longest = 0;
    for (const config of all) {
      const text = encodeAvatarCode(config);
      longest = Math.max(longest, text.length);
      const back = decodeAvatarCode(text);
      if (!back.ok || JSON.stringify(back.config) !== JSON.stringify(config)) expect.fail(text);
    }
    expect([all.length, longest, MAX_CODE_LENGTH]).toEqual([18432, 224, 300]); // recorded in DATA_MODEL §6
  });

  it("is NEM1. plus URL-safe base64, and forgives spaces and line breaks around it", () => {
    const text = encodeAvatarCode(DEFAULT_CONFIG);
    expect(text).toMatch(/^NEM1\.[A-Za-z0-9_-]+$/);
    expect(decodeAvatarCode(`  ${text}\n`)).toEqual({ ok: true, config: DEFAULT_CONFIG });
  });

  it.each([
    ["format", "nothing", ""],
    ["format", "another kind of text", "hello"],
    ["format", "characters outside base64url", "NEM1.a+b/"],
    ["format", "an empty body", "NEM1."],
    ["too-long", "an oversize paste", `NEM1.${"A".repeat(400)}`],
    ["version", "a newer prefix", `NEM2.${b64("{}")}`],
    ["version", "a newer version inside", code({ ...DEFAULT_CONFIG, v: 2 })],
    ["invalid", "a tampered body", `${encodeAvatarCode(DEFAULT_CONFIG).slice(0, -6)}`],
    ["invalid", "not JSON", `NEM1.${b64("abc")}`],
    ["invalid", "JSON that is not an object", code(null)],
    ["invalid", "an unknown preset", code({ ...DEFAULT_CONFIG, outfitColour: "gold" })],
    ["invalid", "an extra field", code({ ...DEFAULT_CONFIG, name: "<script>" })],
  ])("rejects with '%s': %s", (error, _, text) => {
    expect(decodeAvatarCode(text)).toEqual({ ok: false, error });
  });
});

it("has a message for every way a code can be rejected, in EN and BN", () => {
  const errors = ["format", "too-long", "version", "invalid"] satisfies CodeError[];
  for (const t of [en, bn]) expect(Object.keys(t.avatar.codeErrors)).toEqual(errors);
});
