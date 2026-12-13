import { describe, expect, it } from "vitest";
import { bn } from "./bn";
import { en } from "./en";
import { dictionaries, languageCookie, LANG_COOKIE, parseLang } from "./index";

const leaves = (o: unknown, path = ""): [string, unknown][] =>
  o !== null && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k)) : [[path, o]];

describe("dictionaries", () => {
  it("have exactly the same keys, with the same kind of value, in EN and BN", () => {
    const [e, b] = [leaves(en), leaves(bn)];
    expect(b.map(([k]) => k)).toEqual(e.map(([k]) => k));
    expect(b.map(([, v]) => typeof v)).toEqual(e.map(([, v]) => typeof v));
  });

  it("have no empty strings, and every BN string is Bengali text (no English left in as a placeholder)", () => {
    for (const [key, v] of leaves(bn)) if (typeof v === "string") {
      expect(v.trim(), key).not.toBe("");
      // "2D" / "3D" are written the same way in Bengali (owner, 2026-12-13, Q41).
      if (key !== "map.view2d" && key !== "map.view3d") expect(v, key).toMatch(/[ঀ-৿]/);
      else expect(v, key).toMatch(/^[23]D$/);
    }
    for (const [key, v] of leaves(en)) if (typeof v === "string") expect(v.trim(), key).not.toBe("");
  });

  it("render template strings in both languages", () => {
    expect(en.direction.towards("Howrah")).toBe("towards Howrah");
    expect(bn.direction.towards("হাওড়া")).toBe("হাওড়া অভিমুখে");
    expect(dictionaries.en).toBe(en);
    expect(dictionaries.bn).toBe(bn);
  });
});

describe("parseLang", () => {
  it("accepts only en and bn and defaults to en", () => {
    expect([parseLang("bn"), parseLang("en"), parseLang("hi"), parseLang(undefined), parseLang("")]).toEqual(["bn", "en", "en", "en", "en"]);
  });
});

describe("languageCookie", () => {
  it("is first-party, lasts one year, SameSite=Lax, and is Secure only over https", () => {
    expect(LANG_COOKIE).toBe("lang");
    expect(languageCookie("bn", true)).toBe("lang=bn; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
    expect(languageCookie("en", false)).toBe("lang=en; Path=/; Max-Age=31536000; SameSite=Lax");
  });
});
