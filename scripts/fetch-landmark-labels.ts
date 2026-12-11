// Fills name_bn for PICKED Landmark candidates that have a wikidata id but no OSM name:bn, from the Wikidata Bengali label.
// Wikidata data is CC0. Run: node scripts/fetch-landmark-labels.ts   (one API call: picks are ~50, the limit is 50 ids)
import { readFileSync, writeFileSync } from "node:fs";
import { parseCsv, toCsv } from "./lib/csv.ts";

const OUT = "data/sources/osm/landmark-candidates.csv";
const rows = parseCsv(readFileSync(OUT, "utf8"));
const todo = rows.filter((r) => r.pick && !r.name_bn && /^Q\d+$/.test(r.wikidata));
if (todo.length > 50) throw new Error("more than 50 labels to fetch; split the request");
if (todo.length) {
  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&props=labels&languages=bn&format=json&ids=${todo.map((r) => r.wikidata).join("|")}`;
  const res = await fetch(url, { headers: { "User-Agent": "nikot-e-metro data snapshot (https://github.com/vedii-codezz/nikot-e-metro)" } });
  if (!res.ok) throw new Error(`Wikidata: HTTP ${res.status}`);
  const { entities } = (await res.json()) as { entities: Record<string, { labels?: { bn?: { value: string } } }> };
  for (const r of todo) {
    const label = entities[r.wikidata]?.labels?.bn?.value;
    if (label) [r.name_bn, r.name_bn_source] = [label, `wikidata ${r.wikidata}`];
  }
}
writeFileSync(OUT, toCsv(Object.keys(rows[0]), rows));
console.log(`${todo.length} asked, ${todo.filter((r) => r.name_bn).length} labelled`);
