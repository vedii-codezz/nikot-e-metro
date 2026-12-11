// The one place that reads DATABASE_URL. Lazy, so importing a handler never needs the database (tests mock this layer).
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

let db: ReturnType<typeof create> | undefined;
const create = (url: string) => drizzle(neon(url), { schema });

export function getDb() {
  if (!db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    db = create(url);
  }
  return db;
}
export type Db = ReturnType<typeof getDb>;
