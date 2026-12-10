import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

// Lints virtual files so the routing purity rules are proven without real routing code.
const eslint = new ESLint();
const errorsFor = async (filePath: string, code: string) => {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((m) => m.ruleId?.startsWith("no-restricted")).map((m) => m.ruleId);
};

describe("src/lib/routing purity rules", () => {
  it.each([
    ["framework import", 'import { NextResponse } from "next/server";\nexport const x = NextResponse;'],
    ["react import", 'import { useState } from "react";\nexport const x = useState;'],
    ["database import", 'import { sql } from "drizzle-orm";\nexport const x = sql;'],
    ["node I/O import", 'import { readFileSync } from "node:fs";\nexport const x = readFileSync;'],
    ["alias import outside routing", 'import { x as y } from "@/lib/db/schema";\nexport const x = y;'],
    ["relative import leaving the folder", 'import { x as y } from "../db/schema";\nexport const x = y;'],
    ["fetch", 'export const x = () => fetch("https://example.org");'],
    ["env access", "export const x = process.env.DATABASE_URL;"],
    ["Date.now", "export const x = () => Date.now();"],
    ["new Date", "export const x = () => new Date();"],
  ])("rejects %s", async (_label, code) => {
    expect(await errorsFor("src/lib/routing/sample.ts", code)).not.toHaveLength(0);
  });

  it("rejects leaving the folder from a subfolder", async () => {
    const code = 'import { x as y } from "../../db/schema";\nexport const x = y;';
    expect(await errorsFor("src/lib/routing/fixtures/sample.ts", code)).not.toHaveLength(0);
  });

  it("allows imports from inside routing", async () => {
    const code = [
      'import { a } from "./haversine";',
      'import { b } from "../types";',
      'import { c } from "@/lib/routing/graph";',
      "export const x = [a, b, c];",
    ].join("\n");
    expect(await errorsFor("src/lib/routing/fixtures/sample.ts", code)).toHaveLength(0);
    expect(await errorsFor("src/lib/routing/sample.ts", 'import { a } from "./haversine";\nexport const x = a;')).toHaveLength(0);
  });

  it("does not apply outside routing", async () => {
    const code = 'import { sql } from "drizzle-orm";\nexport const x = () => [sql, Date.now()];';
    expect(await errorsFor("src/lib/db/sample.ts", code)).toHaveLength(0);
  });
});
