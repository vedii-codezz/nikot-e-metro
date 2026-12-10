// Pure extraction of station facts from Metro Railway Kolkata (MRK) HTML pages. No I/O.

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", rsquo: "’" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") return String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
    return NAMED[e.toLowerCase()] ?? m;
  });
}

const clean = (html: string) =>
  decodeEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/** Visible page text; block boundaries (p, div, br, cells…) become " | " so a legend entry cannot run into the next block. */
export function pageText(html: string): string {
  return clean(
    html
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<\/?(?:p|div|br|li|ul|ol|h\d|table|tbody|thead|tr|td|th)\b[^>]*>/gi, " | "),
  );
}

/** Rows of cell texts for every <table> (inner tables are seen through their outer table's cells too). */
export function tables(html: string): string[][][] {
  return [...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)].map(([, t]) =>
    [...t.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(([, r]) => [...r.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(([, c]) => clean(c))),
  );
}

const CODE = /^[A-Z]{4}$/;

export type FareTable = { label: string | null; codes: string[]; rowCodes: string[] };

/** Station-to-station fare matrices: header row and first column are 4-letter station codes. */
export function fareTables(html: string): FareTable[] {
  const out: FareTable[] = [];
  for (const rows of tables(html)) {
    const headerIdx = rows.findIndex((r) => r.slice(1).filter((c) => CODE.test(c)).length >= 2);
    if (headerIdx < 0) continue;
    const codes = rows[headerIdx].slice(1).filter((c) => CODE.test(c));
    const rowCodes = rows.slice(headerIdx + 1).map((r) => r[0]).filter((c) => CODE.test(c));
    const label = rows.flat().join(" ").match(/Fare Structure of (\w+) LINE/i)?.[1].toLowerCase() ?? null;
    out.push({ label, codes, rowCodes });
  }
  return out;
}

/**
 * "CODE: NAME", "CODE - NAME" or "CODE-- NAME METRO STATION" pairs, accepted only for codes in `known`
 * (page headings like "JOKA-ESPLANADE" would otherwise look like a code).
 */
export function codeNames(text: string, known: ReadonlySet<string>): Map<string, string> {
  const out = new Map<string, string>();
  const re = /\b([A-Z]{4})\s*(?:-{1,2}|–|:)\s*([A-Za-z][A-Za-z .'-]*?)\s*(?=[,;|]|\b[A-Z]{4}\s*(?:-{1,2}|–|:)|\bSource\s*:|$)/g;
  for (const [, code, raw] of text.matchAll(re)) {
    if (!known.has(code) || out.has(code)) continue;
    const name = raw.replace(/\s+METRO STATION$/i, "").trim();
    if (name) out.set(code, name);
  }
  return out;
}
