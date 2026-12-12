// Run before anything that writes to the database: drizzle-kit exits without a word and the Neon driver throws an empty
// ErrorEvent when the host does not resolve. Never prints the URL or host.
import { lookup } from "node:dns/promises";
import { existsSync } from "node:fs";

if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set (environment or .env.local).");
  process.exit(1);
}
try {
  await lookup(new URL(process.env.DATABASE_URL).hostname);
} catch (e) {
  console.error(`Cannot resolve the database host (${(e as NodeJS.ErrnoException).code}). Your DNS server is not answering for it: switch DNS (e.g. 1.1.1.1) or network and run again. Nothing was changed.`);
  process.exit(1);
}
