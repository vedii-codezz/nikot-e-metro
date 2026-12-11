import { describe, expect, it } from "vitest";
import { toCandidates } from "./landmark-candidates.ts";

const el = (id: number, tags: Record<string, string>, extra = {}) => ({ type: "node" as const, id, lat: 22.5, lon: 88.3, tags, ...extra });

describe("toCandidates", () => {
  it("uses OSM tags only, leaves a missing Bengali name empty, and takes the centre of ways", () => {
    const way = { type: "way" as const, id: 9, center: { lat: 22.6, lon: 88.4 }, tags: { name: "Beta Hall", wikidata: "Q1" } };
    expect(toCandidates("hospital", [el(1, { name: "Alpha Hospital", "name:bn": "আলফা" }), way])).toEqual([
      { pick: "", id: "alpha-hospital", category: "hospital", name_en: "Alpha Hospital", name_bn: "আলফা", name_bn_source: "osm name:bn", lat: 22.5, lon: 88.3, osm_id: "node/1", wikidata: "", note: "no wikidata" },
      { pick: "", id: "beta-hall", category: "hospital", name_en: "Beta Hall", name_bn: "", name_bn_source: "", lat: 22.6, lon: 88.4, osm_id: "way/9", wikidata: "Q1", note: "" },
    ]);
  });

  it("skips nameless, non-Latin-named and repeated-name objects", () => {
    expect(toCandidates("x", [el(1, {}), el(2, { name: "আলফা" }), el(3, { name: "Gamma" }), el(4, { name: "Gamma" })]).map((c) => c.osm_id)).toEqual(["node/3"]);
  });
});
