// data/seed/*.csv → Neon. Run: node scripts/seed.ts   (DATABASE_URL from env or .env.local)
// Full replace in ONE transaction: the seed tables hold no user data, so delete + insert is simpler and safer than
// upserts (renamed ids leave no orphans). Any invalid row aborts before the database is touched.
import { existsSync, readFileSync } from "node:fs";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as t from "../src/lib/db/schema.ts";
import { parseCsv } from "./lib/csv.ts";
import { parseRows, type Table } from "./lib/seed-rows.ts";

if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");

const load = <T extends Table>(table: T) => {
  const path = `data/seed/${table}.csv`;
  return existsSync(path) ? parseRows(table, parseCsv(readFileSync(path, "utf8"))) : [];
};
const camel = (r: object) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), v]));
const rows = <T extends Table>(table: T) => load(table).map(camel);

// Validate everything first (throws with table + row), then write.
const data = {
  lines: rows("lines"), stations: rows("stations"), stationLines: rows("station_lines"), connections: rows("connections"),
  interchanges: rows("interchanges"), stationEntrances: rows("station_entrances"), lineGeometries: rows("line_geometries"), landmarks: rows("landmarks"),
};

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema: t });
try {
  await db.transaction(async (tx) => {
    // children first
    for (const table of [t.lineGeometries, t.stationEntrances, t.interchanges, t.connections, t.stationLines, t.landmarks, t.stations, t.lines]) await tx.delete(table);
    // parents first; chunked to stay under the parameter limit
    const insert = async (table: Parameters<typeof tx.insert>[0], values: object[]) => {
      for (let i = 0; i < values.length; i += 200) await tx.insert(table).values(values.slice(i, i + 200) as never); // never: rows validated by Zod, shapes match the table
    };
    await insert(t.lines, data.lines);
    await insert(t.lineGeometries, data.lineGeometries);
    await insert(t.stations, data.stations);
    await insert(t.stationLines, data.stationLines);
    await insert(t.connections, data.connections);
    await insert(t.interchanges, data.interchanges);
    await insert(t.stationEntrances, data.stationEntrances);
    await insert(t.landmarks, data.landmarks);
  });
  for (const [name, v] of Object.entries(data)) console.log(`${name}: ${v.length} rows`);
} finally {
  await pool.end();
}
