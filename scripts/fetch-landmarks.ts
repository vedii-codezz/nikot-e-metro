// Landmark candidates from OpenStreetMap (Overpass) for the owner's pick → data/sources/osm/landmark-candidates.csv.
// Data © OpenStreetMap contributors, ODbL. Run: node scripts/fetch-landmarks.ts
// Mostly objects with a name AND a wikidata tag (a notability filter so the sheet stays pickable); the name-only clauses
// below add places the owner asked for that OSM does not tag with wikidata. Those rows carry the note "no wikidata".
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { SERVICE_AREA_BBOX as B } from "../src/lib/routing/config.ts";
import { parseCsv, toCsv } from "./lib/csv.ts";
import { toCandidates, type Candidate } from "./lib/landmark-candidates.ts";
import type { OsmEl } from "./lib/seed-gen.ts";

const ENDPOINT = "https://overpass-api.de/api/interpreter";
const USER_AGENT = "nikot-e-metro data snapshot (https://github.com/vedii-codezz/nikot-e-metro)";
const bbox = `${B.minLat},${B.minLon},${B.maxLat},${B.maxLon}`;
const N = `["name"]["wikidata"]`;

const CATEGORIES: Record<string, string> = {
  transport_hub: `nwr["railway"="station"]["station"!="subway"]${N};nwr["amenity"="bus_station"]${N};nwr["aeroway"="aerodrome"]${N};nwr["amenity"="ferry_terminal"]${N};node["name"~"Babu ?ghat",i];way["name"~"Babu ?ghat",i];nwr["amenity"="bus_station"]["name"~"Esplanade|Dharmatala",i];`,
  hospital: `nwr["amenity"="hospital"]${N};`,
  college_university: `nwr["amenity"~"^(university|college)$"]${N};`,
  tourist_sight: `nwr["tourism"~"^(attraction|museum|zoo)$"]${N};nwr["historic"~"^(monument|castle|memorial)$"]${N};nwr["amenity"="place_of_worship"]["name"~"Dakshine?sh?war|Kalighat|Kali Temple|(St\\.?|Saint) Paul|Marble Palace|Belur Math|Eco ?Park",i];nwr["historic"]["name"~"Dakshine?sh?war|Kalighat|Kali Temple|(St\\.?|Saint) Paul|Marble Palace|Belur Math|Eco ?Park",i];nwr["tourism"~"^(attraction|museum)$"]["name"~"Dakshine?sh?war|Kalighat|Kali Temple|(St\\.?|Saint) Paul|Marble Palace|Belur Math|Eco ?Park",i];nwr["leisure"="park"]["name"~"Dakshine?sh?war|Kalighat|Kali Temple|(St\\.?|Saint) Paul|Marble Palace|Belur Math|Eco ?Park",i];`,
  mall_market: `nwr["shop"="mall"]${N};nwr["amenity"="marketplace"]${N};nwr["shop"="mall"]["name"];nwr["amenity"="marketplace"]["name"~"New Market|Gariahat|Hatibagan|Burra ?bazar|Bara ?bazar|Posta",i];nwr["landuse"="retail"]["name"~"New Market|Gariahat|Hatibagan|Burra ?bazar|Bara ?bazar|Posta",i];nwr["shop"]["name"~"New Market|Gariahat|Hatibagan|Burra ?bazar|Bara ?bazar|Posta",i];`,
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchCategory(name: string, clauses: string): Promise<OsmEl[]> {
  const query = `[out:json][timeout:90][bbox:${bbox}];(${clauses});out center tags;`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ data: query }),
    });
    if (res.ok) return ((await res.json()) as { elements: OsmEl[] }).elements;
    if (![429, 502, 503, 504].includes(res.status) || attempt === 5) throw new Error(`Overpass ${name}: HTTP ${res.status}`);
    await sleep(30_000 * attempt);
  }
}

const all: Candidate[] = [];
for (const [category, clauses] of Object.entries(CATEGORIES)) {
  const found = toCandidates(category, await fetchCategory(category, clauses)); // sequential: one request at a time
  console.log(`${category}: ${found.length} candidates`);
  all.push(...found);
}
// Re-fetching must not lose the owner's picks or the filled Bengali names: carry them over by OSM id.
const OUT = "data/sources/osm/landmark-candidates.csv";
const previous = new Map((existsSync(OUT) ? parseCsv(readFileSync(OUT, "utf8")) : []).map((r) => [r.osm_id, r]));
for (const c of all) {
  const old = previous.get(c.osm_id);
  if (!old) continue;
  c.pick = old.pick;
  if (!c.name_bn && old.name_bn) [c.name_bn, c.name_bn_source] = [old.name_bn, old.name_bn_source];
}
writeFileSync(
  OUT,
  toCsv(["pick", "id", "category", "name_en", "name_bn", "name_bn_source", "lat", "lon", "osm_id", "wikidata", "note"], all),
);
