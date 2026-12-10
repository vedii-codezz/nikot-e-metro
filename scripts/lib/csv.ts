// Minimal RFC 4180 CSV for data/seed (UTF-8, "\n" line endings). null/undefined are written as empty fields.

type Cell = string | number | boolean | null | undefined;

const quote = (value: Cell): string => {
  if (value === null || value === undefined) return "";
  const s = String(value);
  return /[",\r\n]|^\s|\s$/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

export function toCsv(columns: readonly string[], rows: readonly Record<string, Cell>[]): string {
  const lines = [columns.join(","), ...rows.map((row) => columns.map((c) => quote(row[c])).join(","))];
  return lines.join("\n") + "\n";
}

/** Parses CSV with a header row into records of strings (empty field → ""). */
export function parseCsv(text: string): Record<string, string>[] {
  const records: string[][] = [];
  let field = "";
  let record: string[] = [];
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") {
      record.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else field += ch;
  }
  if (inQuotes) throw new Error("Unterminated quote in CSV");
  if (field !== "" || record.length > 0) records.push([...record, field]);

  const [header, ...rows] = records;
  if (!header) return [];
  return rows.map((r, i) => {
    if (r.length !== header.length) throw new Error(`CSV row ${i + 2} has ${r.length} fields, expected ${header.length}`);
    return Object.fromEntries(header.map((h, j) => [h, r[j]]));
  });
}
