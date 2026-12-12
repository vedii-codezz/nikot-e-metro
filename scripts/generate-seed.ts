// data/sources → data/seed/*.csv + the generated part of docs/DATA_REVIEW.md.
// Run: node scripts/generate-seed.ts [--approved=YYYY-MM-DD]  (the flag marks agreeing rows verified, after owner review)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { toCsv } from "./lib/csv.ts";
import { lineGeometries, type Relation } from "./lib/line-geometry.ts";
import { generateSeed, type Decisions, type MrkLine, type Osm, type Review, type Row } from "./lib/seed-gen.ts";

const LINES = ["blue", "green", "purple", "yellow", "orange"]; // MRK Lines with data; order = DESIGN §2 table
// Our own values, mirrored from docs/DESIGN.md "Kolkata Metro Line colours"; change both together.
const COLOURS: Record<string, string> = { blue: "#1D4ED8", green: "#15803D", purple: "#7E22CE", yellow: "#FACC15", pink: "#BE185D", orange: "#C2410C" };
// Owner decisions of 2026-12-11 (docs/DATA_REVIEW.md "Decisions"); keys are MRK station codes.
const DECIDED: Decisions = {
  stationNames: { KSHO: "Shobhabazar", KJHD: "Jai Hind Bimanbandar", KMJH: "Majherhat" }, // MRK spellings; OSM ones become aliases
  connectionStatus: { "KSKD>KKVS": "closed" }, // Blue platforms at Kavi Subhash closed since July 2025
  noInterchange: { kavisubhash: "owner decision 2026-12-11: Orange stays unlinked (Blue platforms closed since July 2025)" },
  bnSingleSource: true,
  lineNamesBn: { blue: "নীল লাইন", green: "সবুজ লাইন", purple: "বেগুনি লাইন", orange: "কমলা লাইন", yellow: "হলুদ লাইন" },
  // MRK and OSM disagree on spelling and code only; position and Line order agree (owner, 2026-12-11).
  ownerConfirmed: { KSHO: "2026-12-11", KJHD: "2026-12-11", KMJH: "2026-12-11" },
  entranceRuleAt: "2026-12-12",
};
const GEOMETRY_VERIFIED_AT = "2026-12-12"; // owner's matching rule for LineGeometry, decided on this date
const PROV = ["status", "verified", "source_url", "verified_at"];
const COLUMNS: Record<string, string[]> = {
  lines: ["id", "code", "name_en", "name_bn", "color_hex", ...PROV],
  stations: ["id", "name_en", "name_bn", "aliases", "lat", "lon", "platform_lat", "platform_lon", "osm_id", ...PROV],
  station_lines: ["station_id", "line_id", "seq", "station_code"],
  connections: ["line_id", "from_station_id", "to_station_id", "bidirectional", "travel_time_s", ...PROV],
  interchanges: ["from_station_id", "from_line_id", "to_station_id", "to_line_id", "walk_distance_m", "notes_en", "notes_bn", ...PROV],
  line_geometries: ["line_id", "part", "coordinates", "osm_ref", ...PROV],
  station_entrances: ["station_id", "label", "name_en", "name_bn", "is_main", "lat", "lon", "osm_id", ...PROV],
};
const REVIEW = "docs/DATA_REVIEW.md";
const START = "<!-- generated:start (scripts/generate-seed.ts; do not edit by hand) -->";
const END = "<!-- generated:end -->";

const approvedArg = process.argv.find((a) => a.startsWith("--approved="))?.slice("--approved=".length) ?? null;
if (approvedArg !== null && !/^\d{4}-\d{2}-\d{2}$/.test(approvedArg)) throw new Error("--approved must be YYYY-MM-DD");

const json = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const els = (name: string) => json<{ elements: Osm["stations"] }>(`data/sources/osm/${name}.json`).elements;
const osm: Osm = { stations: els("stations"), entrances: els("entrances"), routes: els("routes"), stopAreas: els("stopAreas") };
const mrk = LINES.map((l) => json<MrkLine>(`data/sources/mrk/${l}.json`));

const out = generateSeed(osm, mrk, COLOURS, approvedArg, DECIDED);
const geometry = lineGeometries(json<{ elements: Relation[] }>("data/sources/osm/lineGeometry.json").elements, out.lines as Parameters<typeof lineGeometries>[1], approvedArg && GEOMETRY_VERIFIED_AT);
for (const id of geometry.unmatched.lines) out.review.push({ kind: "geometry", subject: id, detail: "no OSM route relation matches this Line; no LineGeometry" });
for (const id of geometry.unmatched.relations) out.review.push({ kind: "geometry", subject: `relation/${id}`, detail: "matches no seeded Line; left out" });
const tables: Record<string, Row[]> = { ...out, line_geometries: geometry.rows } as unknown as Record<string, Row[]>;
for (const [table, columns] of Object.entries(COLUMNS)) {
  const rows = tables[table];
  writeFileSync(`data/seed/${table}.csv`, toCsv(columns, rows));
  console.log(`${table}: ${rows.length} rows`);
}

const cell = (s: string) => s.replace(/\|/g, "\\|");
const counts = Object.entries(COLUMNS)
  .map(([t]) => {
    const rows = tables[t];
    return `| ${t} | ${rows.length} | ${"candidate" in (rows[0] ?? {}) ? rows.filter((r) => r.candidate).length : "–"} |`;
  })
  .join("\n");
const groups = Map.groupBy(out.review, (r: Review) => r.kind);
const generated = [
  START,
  `## Generated summary`,
  "",
  `Sources: OSM snapshot ${json<{ fetchedAt: string }>("data/sources/osm/meta.json").fetchedAt}, MRK facts ${mrk[0].source.fetchedAt}, OSM Line geometry ${json<{ results: { lineGeometry: { fetchedAt: string } } }>("data/sources/osm/meta.json").results.lineGeometry.fetchedAt}. ` +
    `Approval: ${approvedArg ?? "not yet: every row has verified = false"}.`,
  "",
  "| Table | Rows | Candidates (MRK and OSM agree; entrances: within 300 m of their Station) |",
  "|---|---|---|",
  counts,
  "",
  `## Conflicts and gaps (${out.review.length})`,
  "",
  ...[...groups].flatMap(([kind, items]) => [
    `### ${kind} (${items.length})`,
    "",
    "| Subject | Detail |",
    "|---|---|",
    ...items.map((r) => `| ${cell(r.subject)} | ${cell(r.detail)} |`),
    "",
  ]),
  END,
].join("\n");

const current = existsSync(REVIEW) ? readFileSync(REVIEW, "utf8") : `# Data review\n\n${START}\n${END}\n`;
const [before, rest] = current.split(START);
if (rest === undefined || !rest.includes(END)) throw new Error(`${REVIEW} lacks the generated markers`);
writeFileSync(REVIEW, `${before}${generated}${rest.slice(rest.indexOf(END) + END.length)}`);
console.log(`${REVIEW}: ${out.review.length} items`);
