// Database schema (docs/DATA_MODEL.md §3). Routing uses only status = 'operational' AND verified rows.
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const dataStatus = pgEnum("data_status", ["operational", "under_construction", "planned", "closed"]);
export const landmarkCategory = pgEnum("landmark_category", [
  "transport_hub",
  "hospital",
  "college_university",
  "tourist_sight",
  "mall_market",
]);

// Verified = two sources agree AND the owner approved them (DATA_MODEL §1), so both fields are required.
const provenance = {
  status: dataStatus("status").notNull(),
  verified: boolean("verified").notNull().default(false),
  sourceUrl: text("source_url"),
  verifiedAt: date("verified_at"),
};
const verifiedHasSource = (name: string, t: { verified: unknown; sourceUrl: unknown; verifiedAt: unknown }) =>
  check(name, sql`NOT ${t.verified} OR (${t.sourceUrl} IS NOT NULL AND ${t.verifiedAt} IS NOT NULL)`);
const trigram = (name: string, column: unknown) => index(name).using("gin", sql`${column} gin_trgm_ops`);

export const lines = pgTable(
  "lines",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    nameEn: text("name_en").notNull(),
    nameBn: text("name_bn").notNull(),
    colorHex: text("color_hex").notNull(), // our own value, DESIGN §2
    ...provenance,
  },
  (t) => [verifiedHasSource("line_verified_has_source", t)],
);

export const stations = pgTable(
  "stations",
  {
    id: text("id").primaryKey(), // slug, stable forever
    nameEn: text("name_en").notNull(),
    nameBn: text("name_bn").notNull(),
    aliases: text("aliases").array().notNull().default(sql`'{}'`),
    lat: doublePrecision("lat").notNull(), // main entrance, else station node (DATA_MODEL §1)
    lon: doublePrecision("lon").notNull(),
    platformLat: doublePrecision("platform_lat"), // OSM station node
    platformLon: doublePrecision("platform_lon"),
    osmId: text("osm_id"),
    ...provenance,
  },
  (t) => [
    index("stations_status_idx").on(t.status, t.verified),
    trigram("stations_name_en_trgm", t.nameEn),
    trigram("stations_name_bn_trgm", t.nameBn),
    verifiedHasSource("station_verified_has_source", t),
  ],
);

export const stationLines = pgTable(
  "station_lines",
  {
    stationId: text("station_id")
      .notNull()
      .references(() => stations.id),
    lineId: text("line_id")
      .notNull()
      .references(() => lines.id),
    seq: smallint("seq").notNull(),
    stationCode: text("station_code"),
  },
  (t) => [primaryKey({ columns: [t.stationId, t.lineId] }), uniqueIndex("station_lines_line_seq_uq").on(t.lineId, t.seq)],
);

export const connections = pgTable(
  "connections",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    lineId: text("line_id")
      .notNull()
      .references(() => lines.id),
    fromStationId: text("from_station_id")
      .notNull()
      .references(() => stations.id),
    toStationId: text("to_station_id")
      .notNull()
      .references(() => stations.id),
    bidirectional: boolean("bidirectional").notNull().default(true),
    travelTimeS: integer("travel_time_s"), // verified only; NULL → 120 s approximate in routing
    ...provenance,
  },
  (t) => [
    uniqueIndex("connections_uq").on(t.lineId, t.fromStationId, t.toStationId),
    index("connections_routing_idx").on(t.status, t.verified),
    check("connection_not_self", sql`${t.fromStationId} <> ${t.toStationId}`),
    verifiedHasSource("connection_verified_has_source", t),
  ],
);

export const interchanges = pgTable(
  "interchanges",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    fromStationId: text("from_station_id")
      .notNull()
      .references(() => stations.id),
    fromLineId: text("from_line_id")
      .notNull()
      .references(() => lines.id),
    toStationId: text("to_station_id")
      .notNull()
      .references(() => stations.id),
    toLineId: text("to_line_id")
      .notNull()
      .references(() => lines.id),
    walkDistanceM: integer("walk_distance_m"),
    notesEn: text("notes_en"),
    notesBn: text("notes_bn"),
    ...provenance,
  },
  (t) => [
    uniqueIndex("interchanges_uq").on(t.fromStationId, t.fromLineId, t.toStationId, t.toLineId),
    check("interchange_diff_line", sql`${t.fromLineId} <> ${t.toLineId}`),
    verifiedHasSource("interchange_verified_has_source", t),
  ],
);

export const stationEntrances = pgTable(
  "station_entrances",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    stationId: text("station_id")
      .notNull()
      .references(() => stations.id),
    label: text("label"),
    nameEn: text("name_en"),
    nameBn: text("name_bn"),
    isMain: boolean("is_main").notNull().default(false),
    lat: doublePrecision("lat").notNull(),
    lon: doublePrecision("lon").notNull(),
    osmId: text("osm_id"),
    ...provenance,
  },
  (t) => [
    index("station_entrances_station_idx").on(t.stationId),
    uniqueIndex("station_entrances_osm_uq").on(t.osmId),
    verifiedHasSource("entrance_verified_has_source", t),
  ],
);

// The track of a Line, one row per polyline part (a Line with branches has several). Drawing only, never routing.
export const lineGeometries = pgTable(
  "line_geometries",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    lineId: text("line_id")
      .notNull()
      .references(() => lines.id),
    part: smallint("part").notNull(),
    coordinates: jsonb("coordinates").$type<[number, number][]>().notNull(), // GeoJSON order [lon, lat]
    osmRef: text("osm_ref"),
    ...provenance,
  },
  (t) => [uniqueIndex("line_geometries_uq").on(t.lineId, t.part), verifiedHasSource("line_geometry_verified_has_source", t)],
);

export const landmarks = pgTable(
  "landmarks",
  {
    id: text("id").primaryKey(),
    nameEn: text("name_en").notNull(),
    nameBn: text("name_bn").notNull(),
    aliases: text("aliases").array().notNull().default(sql`'{}'`),
    category: landmarkCategory("category").notNull(),
    lat: doublePrecision("lat").notNull(),
    lon: doublePrecision("lon").notNull(),
    osmId: text("osm_id"),
    sourceUrl: text("source_url"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [trigram("landmarks_name_en_trgm", t.nameEn), trigram("landmarks_name_bn_trgm", t.nameBn)],
);
