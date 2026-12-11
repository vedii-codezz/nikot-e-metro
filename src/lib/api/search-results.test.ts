import { describe, expect, it } from "vitest";
import { mergeResults, type Hit } from "./search-results";

const s = (id: string, score: number): Hit => ({ type: "station", id, nameEn: id, nameBn: id, lat: 22.5, lon: 88.3, score });
const l = (id: string, score: number): Hit => ({ type: "landmark", id, nameEn: id, nameBn: id, lat: 22.5, lon: 88.3, category: "hospital", score });

describe("mergeResults", () => {
  it("sorts Stations and Landmarks together by score, best first", () => {
    expect(mergeResults([s("a", 0.5), s("b", 0.9)], [l("c", 0.7)], 10).map((h) => h.id)).toEqual(["b", "c", "a"]);
  });

  it("puts Stations before Landmarks on equal score, then orders by id, so results are stable", () => {
    expect(mergeResults([s("z", 0.8), s("a", 0.8)], [l("a", 0.8)], 10).map((h) => `${h.type}:${h.id}`)).toEqual(["station:a", "station:z", "landmark:a"]);
  });

  it("applies the limit after merging, and returns an empty list for no hits", () => {
    expect(mergeResults([s("a", 0.9), s("b", 0.8)], [l("c", 0.85)], 2).map((h) => h.id)).toEqual(["a", "c"]);
    expect(mergeResults([], [], 8)).toEqual([]);
  });

  it("rounds scores to two decimals", () => {
    expect(mergeResults([s("a", 0.923456)], [], 1)[0].score).toBe(0.92);
  });
});
