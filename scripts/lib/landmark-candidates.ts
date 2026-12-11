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

/** Owner-approved display names where OSM's own name would be ambiguous or oddly cased; the OSM name becomes an alias. */
export const NAME_FIX: Record<string, string> = {
  "node/7630434398": "Kolkata Railway Station (Chitpur)", // OSM "Kolkata": too easily confused with the city
  "node/4178800814": "Esplanade Bus Terminus", // OSM "Esplanade": same name as the metro Station
  "way/1180089670": "Eco Park", // OSM "eco park"
};

/** Picked candidates → landmarks.csv rows (data/seed). source_url = the OSM object; empty name_bn stays empty (TODO). */
export function toLandmarkRows(picked: Record<string, string>[], fix: Record<string, string> = NAME_FIX) {
  const rows = picked.map((c) => {
    const name = fix[c.osm_id] ?? c.name_en;
    return {
      id: slug(name), name_en: name, name_bn: c.name_bn, aliases: name === c.name_en ? "" : c.name_en,
      category: c.category, lat: c.lat, lon: c.lon, osm_id: c.osm_id, source_url: `https://www.openstreetmap.org/${c.osm_id}`,
    };
  });
  const dup = rows.find((r, i) => rows.findIndex((x) => x.id === r.id) !== i);
  if (dup) throw new Error(`two picks share the id ${dup.id}`);
  return rows;
}
