import { describe, expect, it } from "vitest";
import { decodePlace, encodePlace, toApiPlace, type PlaceRef } from "./places";

const stn: PlaceRef = { kind: "station", id: "stn-a", nameEn: "Station A", nameBn: "স্টেশন এ", lat: 22.5, lon: 88.3 };
const lmk: PlaceRef = { kind: "landmark", id: "lmk-b", nameEn: "Landmark | B", nameBn: "", lat: 22.51, lon: 88.32 };

describe("encodePlace / decodePlace", () => {
  it("round-trips stations and landmarks", () => {
    expect(decodePlace(encodePlace(stn))).toEqual(stn);
    expect(decodePlace(encodePlace(lmk))).toEqual({ ...lmk, nameEn: "Landmark  B" }); // the separator is stripped from names
  });
  it("round-trips 'me', which carries no coordinates", () => {
    expect(encodePlace({ kind: "me" })).toBe("me");
    expect(decodePlace("me")).toEqual({ kind: "me" });
  });
  it("rejects anything malformed: wrong kind, missing parts, bad numbers, over-long ids", () => {
    for (const bad of [null, "", "x", "bus:1|a|b|1|2", "station:|a|b|1|2", "station:a|a|b|x|2", "station:a|a|b|1", `station:${"a".repeat(65)}|a|b|1|2`])
      expect(decodePlace(bad), String(bad)).toBeNull();
  });
});

describe("toApiPlace", () => {
  it("maps to the Journey API Place; 'me' needs a located point", () => {
    expect(toApiPlace(stn)).toEqual({ type: "station", id: "stn-a" });
    expect(toApiPlace(lmk)).toEqual({ type: "landmark", id: "lmk-b" });
    expect(toApiPlace({ kind: "me" }, { lat: 22.5, lon: 88.3 })).toEqual({ type: "point", lat: 22.5, lon: 88.3 });
    expect(() => toApiPlace({ kind: "me" })).toThrow();
  });
});
