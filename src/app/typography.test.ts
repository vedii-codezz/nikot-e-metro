import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// DESIGN §3 as a contract: the CSS and the layout must keep these rules.
const css = readFileSync("src/app/globals.css", "utf8");
const layout = readFileSync("src/app/layout.tsx", "utf8");

describe("typography (DESIGN §3)", () => {
  it("uses Noto Sans, then Noto Sans Bengali, then system fonts", () => {
    const stack = css.match(/--font-sans:\s*([^;]+);/)?.[1] ?? "";
    expect(stack.indexOf("--font-noto-sans")).toBeGreaterThanOrEqual(0);
    expect(stack.indexOf("--font-noto-sans")).toBeLessThan(stack.indexOf("--font-noto-sans-bengali"));
    expect(stack.indexOf("--font-noto-sans-bengali")).toBeLessThan(stack.indexOf("system-ui"));
  });

  it("loads both families through next/font/google with a Bengali subset and font-display swap", () => {
    expect(layout).toMatch(/Noto_Sans\b/);
    expect(layout).toMatch(/Noto_Sans_Bengali/);
    expect(layout).toMatch(/subsets:\s*\["bengali"\]/);
    expect(layout).toMatch(/display:\s*"swap"/);
  });

  it("sets base 16 px, line-height 1.5, and 1.6 for Bengali", () => {
    expect(css).toMatch(/html\s*\{[^}]*font-size:\s*16px/);
    expect(css).toMatch(/body\s*\{[^}]*line-height:\s*1\.5/);
    expect(css).toMatch(/html\[lang="bn"\]\s+body\s*\{[^}]*line-height:\s*1\.6/);
  });

  it("offers tabular figures for distances and counts, and wraps long names instead of truncating them", () => {
    expect(css).toMatch(/\.numeric\s*\{[^}]*font-variant-numeric:\s*tabular-nums/);
    expect(css).toMatch(/overflow-wrap:\s*anywhere|overflow-wrap:\s*break-word/);
  });
});
