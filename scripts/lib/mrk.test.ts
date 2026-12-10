import { describe, expect, it } from "vitest";
import { codeNames, decodeEntities, fareTables, pageText } from "./mrk.ts";

// Fictional codes and names only.
const FARE = `<html><body><table><tr><td>menu</td></tr></table>
<table>
 <tr><td>FARE: text&nbsp;*** Fare Structure of RED LINE STN</td><td>AAAA</td><td>BBBB</td><td>CCCC</td></tr>
 <tr><td>AAAA</td><td>0.00</td><td>5.00</td><td>10.00</td></tr>
 <tr><td>BBBB</td><td>5.00</td><td>0.00</td><td>5.00</td></tr>
 <tr><td>CCCC</td><td>10.00</td><td>5.00</td><td>0.00</td></tr>
 <tr><td>AAAA - Alpha Road,&nbsp; BBBB &#8211; Beta Park, CCCC– Gamma</td></tr>
</table>
<table>
 <tr><td>STN</td><td>DDDX</td><td>EEEE</td></tr>
 <tr><td>DDDD</td><td>0.00</td><td>5.00</td></tr>
 <tr><td>EEEE</td><td>5.00</td><td>0.00</td></tr>
</table></body></html>`;

describe("fareTables", () => {
  it("reads header codes, row codes and an inline line label", () => {
    expect(fareTables(FARE)).toEqual([
      { label: "red", codes: ["AAAA", "BBBB", "CCCC"], rowCodes: ["AAAA", "BBBB", "CCCC"] },
      { label: null, codes: ["DDDX", "EEEE"], rowCodes: ["DDDD", "EEEE"] },
    ]);
  });
});

describe("codeNames", () => {
  const known = new Set(["AAAA", "BBBB", "CCCC", "DDDD", "EEEE", "FFFF"]);
  it("reads legend pairs with -, – and : separators", () => {
    const names = codeNames(pageText(FARE), known);
    expect(Object.fromEntries(names)).toEqual({ AAAA: "Alpha Road", BBBB: "Beta Park", CCCC: "Gamma" });
  });
  it("splits back-to-back pairs, strips 'METRO STATION', stops at Source", () => {
    const text = "DDDD:DELTA ONE EEEE-- SECTOR-V METRO STATION FFFF: FOXTROT Source : MRK";
    expect(Object.fromEntries(codeNames(text, known))).toEqual({ DDDD: "DELTA ONE", EEEE: "SECTOR-V", FFFF: "FOXTROT" });
  });
  it("ignores headings that look like codes but are not in the line's fare table", () => {
    expect(codeNames("ZETA-OMEGA (RED LINE) AAAA: ALPHA;", known)).toEqual(new Map([["AAAA", "ALPHA"]]));
  });
});

describe("decodeEntities", () => {
  it("decodes named and numeric entities", () => {
    expect(decodeEntities("a&amp;b &#8211; &#x2019;&nbsp;&unknown;")).toBe("a&b – ’ &unknown;");
  });
});
