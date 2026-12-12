// Pure: CSV records (all strings) → typed rows for the DB, validated with Zod. Throws with the table and row on any problem.
import { z } from "zod";

const bool = z.enum(["true", "false"]).transform((v) => v === "true");
const text = z.string().min(1);
const orNull = <T extends z.ZodType>(t: T) => z.union([z.literal("").transform(() => null), t]);
const num = z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number);
const int = z.string().regex(/^\d+$/).transform(Number);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

// A polyline as written by generate-seed: JSON [[lon, lat], ...], at least two points.
const polyline = z
  .string()
  .transform((s, ctx) => {
    try {
      return JSON.parse(s) as unknown;
    } catch {
      ctx.addIssue("not JSON");
      return z.NEVER;
    }
  })
  .pipe(z.array(z.tuple([z.number(), z.number()])).min(2));

// DATA_MODEL §1: verified ⇒ source_url and verified_at. Also checked here so the failure names the row, not a DB constraint.
const provenance = {
  status: z.enum(["operational", "under_construction", "planned", "closed"]),
  verified: bool,
  source_url: orNull(text),
  verified_at: orNull(date),
};
const provenanceOk = (r: { verified: boolean; source_url: string | null; verified_at: string | null }) =>
  !r.verified || (r.source_url !== null && r.verified_at !== null);
// cast in refine: Zod cannot infer the provenance fields through the generic shape
const withProvenance = <T extends z.ZodRawShape>(shape: T) =>
  z.object({ ...shape, ...provenance }).refine((r) => provenanceOk(r as Parameters<typeof provenanceOk>[0]), "verified row needs source_url and verified_at");

const aliases = z.string().transform((s) => s.split(";").filter(Boolean)); // data/seed/README.md

export const schemas = {
  lines: withProvenance({ id: text, code: text, name_en: text, name_bn: text, color_hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/) }),
  stations: withProvenance({
    id: text, name_en: text, name_bn: text, aliases, lat: num, lon: num,
    platform_lat: orNull(num), platform_lon: orNull(num), osm_id: orNull(text),
  }),
  station_lines: z.object({ station_id: text, line_id: text, seq: int, station_code: orNull(text) }),
  connections: withProvenance({ line_id: text, from_station_id: text, to_station_id: text, bidirectional: bool, travel_time_s: orNull(int) }),
  interchanges: withProvenance({
    from_station_id: text, from_line_id: text, to_station_id: text, to_line_id: text,
    walk_distance_m: orNull(int), notes_en: orNull(text), notes_bn: orNull(text),
  }),
  line_geometries: withProvenance({ line_id: text, part: int, coordinates: polyline, osm_ref: orNull(text) }),
  station_entrances: withProvenance({
    station_id: text, label: orNull(text), name_en: orNull(text), name_bn: orNull(text), is_main: bool, lat: num, lon: num, osm_id: orNull(text),
  }),
  landmarks: z.object({
    id: text, name_en: text, name_bn: z.string(), aliases, // name_bn may be empty: TODO until the owner supplies it
    category: z.enum(["transport_hub", "hospital", "college_university", "tourist_sight", "mall_market"]),
    lat: num, lon: num, osm_id: orNull(text), source_url: text,
  }),
};

export type Table = keyof typeof schemas;
export type Rows<T extends Table> = z.output<(typeof schemas)[T]>[];

export function parseRows<T extends Table>(table: T, records: Record<string, string>[]): Rows<T> {
  return records.map((r, i) => {
    const res = schemas[table].safeParse(r);
    if (!res.success) throw new Error(`${table} row ${i + 2}: ${res.error.issues.map((x) => `${x.path.join(".") || "row"} ${x.message}`).join("; ")}`);
    return res.data;
  }) as Rows<T>;
}
