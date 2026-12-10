import { describe, expect, it } from "vitest";
import { parseCsv, toCsv } from "./csv";

describe("toCsv / parseCsv", () => {
  it("writes a header and rows, quoting only when needed", () => {
    const csv = toCsv(["id", "name", "n"], [{ id: "a", name: "Plain", n: 3 }]);
    expect(csv).toBe("id,name,n\na,Plain,3\n");
  });

  it("round-trips commas, quotes, newlines, Bengali and empty values", () => {
    const rows = [
      { id: "x", name: 'Says "hi", then leaves', note: "line1\nline2" },
      { id: "y", name: "স্টেশন এ", note: null },
      { id: "z", name: " padded ", note: true },
    ];
    const parsed = parseCsv(toCsv(["id", "name", "note"], rows));
    expect(parsed).toEqual([
      { id: "x", name: 'Says "hi", then leaves', note: "line1\nline2" },
      { id: "y", name: "স্টেশন এ", note: "" },
      { id: "z", name: " padded ", note: "true" },
    ]);
  });

  it("writes columns in the given order and ignores extra keys", () => {
    expect(toCsv(["b", "a"], [{ a: 1, b: 2, c: 3 }])).toBe("b,a\n2,1\n");
  });

  it("parses CRLF line endings and a missing final newline", () => {
    expect(parseCsv("a,b\r\n1,2\r\n3,4")).toEqual([
      { a: "1", b: "2" },
      { a: "3", b: "4" },
    ]);
  });

  it("throws on a row with the wrong number of fields", () => {
    expect(() => parseCsv("a,b\n1,2,3\n")).toThrow(/row 2/);
  });

  it("throws on an unterminated quote", () => {
    expect(() => parseCsv('a\n"open\n')).toThrow(/quote/);
  });
});
