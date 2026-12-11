import { describe, expect, it } from "vitest";
import { toCandidates, toLandmarkRows } from "./landmark-candidates.ts";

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

describe("toLandmarkRows", () => {
  const c = (osm_id: string, name_en: string, extra = {}) => ({ osm_id, name_en, name_bn: "", category: "hospital", lat: "22.5", lon: "88.3", ...extra });

  it("builds an id and OSM source_url, and keeps the OSM name as an alias when the display name is fixed", () => {
    expect(toLandmarkRows([c("node/1", "eco park"), c("node/2", "Alpha")], { "node/1": "Eco Park" })).toEqual([
      { id: "eco-park", name_en: "Eco Park", name_bn: "", aliases: "eco park", category: "hospital", lat: "22.5", lon: "88.3", osm_id: "node/1", source_url: "https://www.openstreetmap.org/node/1" },
      { id: "alpha", name_en: "Alpha", name_bn: "", aliases: "", category: "hospital", lat: "22.5", lon: "88.3", osm_id: "node/2", source_url: "https://www.openstreetmap.org/node/2" },
    ]);
  });

  it("refuses two picks with the same id", () => {
    expect(() => toLandmarkRows([c("node/1", "Alpha"), c("node/2", "alpha")], {})).toThrow(/share the id alpha/);
  });
});
