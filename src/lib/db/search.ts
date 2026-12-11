// Landmark Search queries (pg_trgm, enabled in migration 0000). Score = best word_similarity of the query against the
// English name, the Bengali name and every alias; spike result in DATA_MODEL §3 ("Indexes and search").
import { sql } from "drizzle-orm";
import { getDb } from "./client";

/** Below this a hit is noise: unrelated names scored up to ~0.3 in the Bengali spike, one-letter typos 0.4 and up. */
export const MIN_SCORE = 0.4;

type Row = { id: string; name_en: string; name_bn: string; lat: number; lon: number; category?: string; score: number };
const rows = (r: unknown) => (r as { rows: Row[] }).rows; // neon-http returns { rows }

// shortcut: aliases are matched with unnest() and no index; fine for ~60 Stations and ~50 Landmarks, add a GIN index past a few thousand.
const score = (table: "stations" | "landmarks", q: string, lang: "en" | "bn") => ({
  best: sql`greatest(word_similarity(${q}, ${sql.raw(`${table}.name_en`)}), word_similarity(${q}, ${sql.raw(`${table}.name_bn`)}),
    coalesce((select max(word_similarity(${q}, a)) from unnest(${sql.raw(`${table}.aliases`)}) a), 0))`,
  lang: sql`word_similarity(${q}, ${sql.raw(`${table}.name_${lang}`)})`, // tie-break: prefer the language being typed
});

export async function searchStations(q: string, lang: "en" | "bn", limit: number, ids: string[]) {
  if (ids.length === 0) return [];
  const sc = score("stations", q, lang);
  const idList = sql.join(ids.map((i) => sql`${i}`), sql`, `);
  return rows(
    await getDb().execute(sql`select id, name_en, name_bn, lat, lon, ${sc.best} as score from stations
      where id in (${idList}) and ${sc.best} >= ${MIN_SCORE} order by score desc, ${sc.lang} desc, id limit ${limit}`),
  );
}

export async function searchLandmarks(q: string, lang: "en" | "bn", limit: number) {
  const sc = score("landmarks", q, lang);
  return rows(
    await getDb().execute(sql`select id, name_en, name_bn, lat, lon, category, ${sc.best} as score from landmarks
      where ${sc.best} >= ${MIN_SCORE} order by score desc, ${sc.lang} desc, id limit ${limit}`),
  );
}
