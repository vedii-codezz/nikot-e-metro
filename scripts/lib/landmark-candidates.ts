// Pure: Overpass elements for one Landmark category → candidate rows for the owner's pick. Nothing is invented: every
// field is an OSM tag or derived from one; a missing Bengali name stays empty (TODO).
import type { OsmEl } from "./seed-gen.ts";

export type Candidate = {
  pick: string; // owner writes "x" here
  id: string;
  category: string;
  name_en: string;
  name_bn: string;
  name_bn_source: string; // "osm name:bn", "wikidata Qn", or empty (TODO)
  note: string; // "no wikidata" when the object has no wikidata tag
  lat: number;
  lon: number;
  osm_id: string;
  wikidata: string;
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function toCandidates(category: string, elements: OsmEl[]): Candidate[] {
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const e of elements) {
    const name = e.tags?.["name:en"] ?? e.tags?.name;
    const p = e.lat !== undefined ? { lat: e.lat, lon: e.lon! } : e.center;
    if (!name || !p || !/[A-Za-z]/.test(name)) continue; // the English name must be Latin text, or search cannot use it
    const id = slug(name);
    if (!id || seen.has(id)) continue; // one OSM object per name; a repeated name is usually the same place mapped twice
    seen.add(id);
    out.push({
      pick: "", id, category, name_en: name, name_bn: e.tags?.["name:bn"] ?? "", name_bn_source: e.tags?.["name:bn"] ? "osm name:bn" : "",
      lat: p.lat, lon: p.lon, osm_id: `${e.type}/${e.id}`, wikidata: e.tags?.wikidata ?? "", note: e.tags?.wikidata ? "" : "no wikidata",
    });
  }
  return out.sort((a, b) => a.name_en.localeCompare(b.name_en, "en"));
}
