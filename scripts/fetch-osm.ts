// Snapshots Kolkata Metro data from OpenStreetMap (Overpass API) into data/sources/osm/.
// Data © OpenStreetMap contributors, ODbL. Run: node scripts/fetch-osm.ts [query name ...] (no name = all)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { SERVICE_AREA_BBOX as B } from "../src/lib/routing/config.ts";

const ENDPOINT = "https://overpass-api.de/api/interpreter";
const USER_AGENT = "nikot-e-metro data snapshot (https://github.com/vedii-codezz/nikot-e-metro)";
const OUT_DIR = "data/sources/osm";
const bbox = `${B.minLat},${B.minLon},${B.maxLat},${B.maxLon}`; // Overpass order: south,west,north,east

const QUERIES: Record<string, string> = {
  stations: `[out:json][timeout:90][bbox:${bbox}];
(
  nwr["railway"="station"]["station"="subway"];
  nwr["public_transport"="station"]["subway"="yes"];
  nwr["railway"="station"]["network"~"Kolkata Metro",i];
);
out center tags;`,
  entrances: `[out:json][timeout:90][bbox:${bbox}];
node["railway"="subway_entrance"];
out body;`,
  routes: `[out:json][timeout:120][bbox:${bbox}];
rel["route"="subway"]->.r;
.r out body;
node(r.r);
out body;
way(r.r:"platform");
out center tags;
rel["route_master"="subway"];
out body;`,
  // Line geometry: every metro route relation with its member ways' coordinates.
  lineGeometry: `[out:json][timeout:120][bbox:${bbox}];
rel["route"~"^(subway|light_rail)$"];
out geom;`,
  // stop_area relations group a station with its stop positions and entrances: the OSM-native join key.
  stopAreas: `[out:json][timeout:90][bbox:${bbox}];
node["railway"="station"]["station"="subway"]->.s;
rel(bn.s)["public_transport"="stop_area"];
out body;`,
};

type OsmElement = { type: string; id: number };

const BUSY = new Set([429, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post(name: string, query: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ data: query }),
    });
    if (res.ok) return res;
    if (!BUSY.has(res.status) || attempt === 5) throw new Error(`Overpass ${name}: HTTP ${res.status} ${await res.text()}`);
    const waitS = 30 * attempt; // server busy: back off politely instead of hammering it
    console.log(`${name}: HTTP ${res.status}, retrying in ${waitS} s`);
    await sleep(waitS * 1000);
  }
}

async function run(name: string, query: string) {
  const res = await post(name, query);
  const json = (await res.json()) as { osm3s?: { timestamp_osm_base?: string }; elements: OsmElement[] };
  // Stable order (type, then id) keeps refresh diffs small; drop duplicates from overlapping clauses.
  const seen = new Set<string>();
  const elements = json.elements
    .filter((e) => {
      const key = `${e.type}/${e.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.type.localeCompare(b.type, "en") || a.id - b.id);
  writeFileSync(`${OUT_DIR}/${name}.json`, JSON.stringify({ elements }, null, 1) + "\n");
  return { count: elements.length, osmBase: json.osm3s?.timestamp_osm_base ?? null };
}

mkdirSync(OUT_DIR, { recursive: true });
// A named query refreshes only its own file, so the other snapshots (and the seed made from them) stay as they were.
const only = process.argv.slice(2);
const unknown = only.filter((n) => !(n in QUERIES));
if (unknown.length) throw new Error(`Unknown query: ${unknown.join(", ")}`);
const previous = only.length && existsSync(`${OUT_DIR}/meta.json`) ? JSON.parse(readFileSync(`${OUT_DIR}/meta.json`, "utf8")) : null;
const results: Record<string, { count: number; osmBase: string | null; fetchedAt?: string }> = { ...previous?.results };
for (const [name, query] of Object.entries(QUERIES).filter(([n]) => !only.length || only.includes(n))) {
  results[name] = await run(name, query); // sequential: one request at a time (Overpass usage policy)
  if (previous) results[name].fetchedAt = new Date().toISOString();
  console.log(`${name}: ${results[name].count} elements`);
}
writeFileSync(
  `${OUT_DIR}/meta.json`,
  JSON.stringify(
    {
      source: "OpenStreetMap via Overpass API",
      licence: "© OpenStreetMap contributors, ODbL 1.0",
      endpoint: ENDPOINT,
      fetchedAt: previous?.fetchedAt ?? new Date().toISOString(),
      bbox,
      queries: QUERIES,
      results,
    },
    null,
    2,
  ) + "\n",
);
