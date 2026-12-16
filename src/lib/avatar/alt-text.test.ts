import { describe, expect, it } from "vitest";
import { avatarAltText } from "./alt-text";
import { DEFAULT_CONFIG, HAIR_COLOUR_IDS, HAIR_STYLE_IDS, type AvatarConfig } from "./config";

const config: AvatarConfig = { ...DEFAULT_CONFIG, bodyShape: "narrow", accessory: "umbrella" };

describe("avatarAltText", () => {
  it("describes the avatar in English", () => {
    expect(avatarAltText(config, "en")).toBe("Avatar: narrow build, tone 3, short black hair, teal outfit, umbrella");
  });

  it("describes the avatar in Bengali", () => {
    expect(avatarAltText(config, "bn")).toBe("অবতার: সরু গড়ন, ত্বকের রং ৩, ছোট কালো চুল, সবুজ-নীল পোশাক, ছাতা");
  });

  it("leaves out the accessory when there is none", () => {
    expect([avatarAltText(DEFAULT_CONFIG, "en"), avatarAltText({ ...DEFAULT_CONFIG, bodyShape: "tall" }, "bn")]).toEqual([
      "Avatar: medium build, tone 3, short black hair, teal outfit",
      "অবতার: উঁচু গড়ন, ত্বকের রং ৩, ছোট কালো চুল, সবুজ-নীল পোশাক",
    ]);
  });

  it("words every hair style and colour naturally", () => {
    const hair = (lang: "en" | "bn") => HAIR_STYLE_IDS.flatMap((style) => HAIR_COLOUR_IDS.map((colour) => avatarAltText({ ...DEFAULT_CONFIG, hair: { style, colour } }, lang).split(", ")[2]));
    expect(hair("en")).toEqual(["short", "shoulder-length", "long"].flatMap((s) => ["black", "dark brown", "brown", "grey"].map((c) => `${s} ${c} hair`)).concat(["black", "dark brown", "brown", "grey"].map((c) => `${c} hair in a bun`)));
    expect(hair("bn")).toEqual(["ছোট", "কাঁধ পর্যন্ত", "লম্বা", "খোঁপা বাঁধা"].flatMap((s) => ["কালো", "গাঢ় বাদামি", "বাদামি", "ধূসর"].map((c) => `${s} ${c} চুল`)));
  });
});
