import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// Local runs read the Neon URL from .env.local; CI/Vercel provide it as a real env var.
if (!process.env.DATABASE_URL && existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
