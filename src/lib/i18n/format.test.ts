import { describe, expect, it } from "vitest";
import { formatCount, formatDistance, formatMinutes } from "./format";

describe("formatCount", () => {
  it("uses Western digits in EN and Bengali digits in BN", () => {
    expect(formatCount("en", 1234)).toBe("1,234");
    expect(formatCount("bn", 6)).toBe("৬");
    expect(formatCount("bn", 210)).toBe("২১০");
  });
});

describe("formatDistance", () => {
  it("shows metres under 1 km and kilometres from 1 km, rounded sensibly", () => {
    expect(formatDistance("en", 210)).toBe("210 m");
    expect(formatDistance("en", 999.6)).toBe("1 km"); // never "1000 m"
    expect(formatDistance("en", 1240)).toBe("1.2 km");
    expect(formatDistance("bn", 210)).toBe("২১০ মি");
    expect(formatDistance("bn", 1240)).toBe("১.২ কিমি");
    expect(formatDistance("en", 0)).toBe("0 m");
  });
});

describe("formatMinutes", () => {
  it("rounds up to whole minutes, at least 1 for any walk", () => {
    expect(formatMinutes("en", 61)).toBe("2 min");
    expect(formatMinutes("en", 60)).toBe("1 min");
    expect(formatMinutes("en", 5)).toBe("1 min");
    expect(formatMinutes("bn", 480)).toBe("৮ মিনিট");
  });
  it("is 0 min for zero seconds", () => {
    expect(formatMinutes("en", 0)).toBe("0 min");
  });
});
