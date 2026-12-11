import { describe, expect, it } from "vitest";
import { localizedName } from "./names";

describe("localizedName", () => {
  const named = { nameEn: "Howrah", nameBn: "হাওড়া" };
  it("picks the name in the chosen language", () => {
    expect(localizedName("en", named)).toEqual({ text: "Howrah", lang: "en" });
    expect(localizedName("bn", named)).toEqual({ text: "হাওড়া", lang: "bn" });
  });
  it("falls back to English when the Bengali name is empty, and says so with lang so it is read correctly", () => {
    expect(localizedName("bn", { nameEn: "Mani Square Mall", nameBn: "" })).toEqual({ text: "Mani Square Mall", lang: "en" });
    expect(localizedName("bn", { nameEn: "X", nameBn: "   " }).lang).toBe("en");
  });
});
