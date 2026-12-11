// Picked rows of data/sources/osm/landmark-candidates.csv → data/seed/landmarks.csv, plus the Bengali-source table in
// docs/DATA_REVIEW.md. Run: node scripts/build-landmarks.ts
import { readFileSync, writeFileSync } from "node:fs";
import { parseCsv, toCsv } from "./lib/csv.ts";
import { toLandmarkRows } from "./lib/landmark-candidates.ts";
import { parseRows } from "./lib/seed-rows.ts";

const picked = parseCsv(readFileSync("data/sources/osm/landmark-candidates.csv", "utf8")).filter((r) => r.pick);
const rows = toLandmarkRows(picked);
parseRows("landmarks", rows.map((r) => ({ ...r }))); // same Zod check the seed script runs
writeFileSync("data/seed/landmarks.csv", toCsv(["id", "name_en", "name_bn", "aliases", "category", "lat", "lon", "osm_id", "source_url"], rows));

const START = "<!-- landmarks:start (scripts/build-landmarks.ts; do not edit by hand) -->";
const END = "<!-- landmarks:end -->";
const table = [
  START,
  `## Landmarks (${rows.length}), Bengali names`,
  "",
  "| Landmark | Category | name_bn | Source |",
  "|---|---|---|---|",
  ...rows.map((r, i) => `| ${r.name_en} | ${r.category} | ${r.name_bn || "TODO"} | ${picked[i].name_bn_source || "TODO"}${picked[i].note ? `; ${picked[i].note}` : ""} |`),
  END,
].join("\n");
const doc = readFileSync("docs/DATA_REVIEW.md", "utf8");
const next = doc.includes(START)
  ? doc.slice(0, doc.indexOf(START)) + table + doc.slice(doc.indexOf(END) + END.length)
  : doc.replace(/\n*$/, `\n\n${table}\n`);
writeFileSync("docs/DATA_REVIEW.md", next);
console.log(`landmarks.csv: ${rows.length} rows`);
