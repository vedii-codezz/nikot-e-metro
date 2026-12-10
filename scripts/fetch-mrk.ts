// Extracts station facts from Metro Railway Kolkata pages into data/sources/mrk/<line>.json.
// Raw pages go to gitignored data/sources/raw/. Run: node scripts/fetch-mrk.ts
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { codeNames, fareTables, pageText } from "./lib/mrk.ts";

const USER_AGENT = "nikot-e-metro data snapshot (https://github.com/vedii-codezz/nikot-e-metro)";
const BASE = "https://oldmtp.indianrailways.gov.in/view_section.jsp?lang=0&id=";
const FARE_URL = `${BASE}0,2,661`;
// Timetable pages carry the code → name legends; the menu labels them by Line.
const TIMETABLE_URLS: Record<string, string> = {
  green: `${BASE}0,2,630,658`,
  purple: `${BASE}0,2,630,659`,
  orange: `${BASE}0,2,630,663`,
  yellow: `${BASE}0,2,630,671`,
};
const LINES = ["blue", "green", "purple", "orange", "yellow"];

type Source = { url: string; fetchedAt: string; sha256: string };
type Page = Source & { html: string; text: string };

async function get(url: string, rawName: string): Promise<Page> {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`MRK ${url}: HTTP ${res.status}`);
  const html = await res.text();
  writeFileSync(`data/sources/raw/${rawName}.html`, html);
  await new Promise((r) => setTimeout(r, 2000)); // one request at a time, gently
  return { url, fetchedAt: new Date().toISOString().slice(0, 10), sha256: createHash("sha256").update(html).digest("hex"), html, text: pageText(html) };
}
const src = ({ url, fetchedAt, sha256 }: Page): Source => ({ url, fetchedAt, sha256 });

mkdirSync("data/sources/raw", { recursive: true });
mkdirSync("data/sources/mrk", { recursive: true });
const fare = await get(FARE_URL, "mrk-fare-chart");
const timetables: Record<string, Page> = {};
for (const [line, url] of Object.entries(TIMETABLE_URLS)) {
  timetables[line] = await get(url, `mrk-timetable-${line}`);
  if (!timetables[line].text.includes(`${line.toUpperCase()} LINE`)) throw new Error(`${url} is not the ${line} line page`);
}

// A fare table names its Line ("Fare Structure of BLUE LINE") or is matched to the timetable page whose legend uses its codes.
const byLine = new Map<string, ReturnType<typeof fareTables>[number]>();
for (const t of fareTables(fare.html)) {
  const known = new Set(t.codes);
  const line =
    t.label ??
    Object.keys(timetables)
      .map((l) => [l, codeNames(timetables[l].text, known).size] as const)
      .sort((a, b) => b[1] - a[1])
      .find(([, n]) => n >= 2)?.[0];
  if (!line || byLine.has(line)) throw new Error(`Cannot assign fare table ${t.codes.join(",")} to a single Line`);
  byLine.set(line, t);
}

for (const line of LINES) {
  const t = byLine.get(line);
  if (!t) throw new Error(`No fare table for ${line}`);
  const known = new Set(t.codes);
  const fromTimetable = timetables[line] ? codeNames(timetables[line].text, known) : new Map<string, string>();
  const fromFare = codeNames(fare.text, known);
  const stations = t.codes.map((code, i) => {
    const name = fromTimetable.get(code) ?? fromFare.get(code) ?? null;
    return {
      seq: i + 1,
      code,
      ...(t.rowCodes[i] !== code && { rowCode: t.rowCodes[i] ?? null }), // the page's own row/column mismatch
      nameEn: name,
      codeSource: src(fare),
      nameSource: name === null ? null : src(fromTimetable.has(code) ? timetables[line] : fare),
    };
  });
  const lineNameEn = `${line[0].toUpperCase()}${line.slice(1)} Line`;
  writeFileSync(`data/sources/mrk/${line}.json`, JSON.stringify({ line, lineNameEn, source: src(fare), stations }, null, 1) + "\n");
  console.log(`${line}: ${stations.length} stations, ${stations.filter((s) => s.nameEn).length} named`);
}
