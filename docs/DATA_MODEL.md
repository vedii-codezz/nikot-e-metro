# DATA_MODEL: Nikot-e-Metro

Entities are defined in [SPEC.md §3](SPEC.md#3-vocabulary). Database: Neon PostgreSQL via Drizzle ORM.

## 1. Data status: verified operational vs. planned

| Field | Values | Rule |
|---|---|---|
| `status` | `operational`, `under_construction`, `planned`, `closed` (was open, now shut) | On Line, Station, Connection, Interchange |
| `verified` | boolean | `true` only when **two sources agree** (MRK + OSM) **and** the owner approved the generated data; `verified_at` = approval date. DB check: verified ⇒ `source_url` and `verified_at` set |
| `source_url` | text | Official or citable source for the row; `owner-confirmed YYYY-MM-DD` when the owner verified a row the sources disagree on |
| `verified_at` | date | Date the owner approved the row (spot-check sign-off) |

**Routing graph = rows where `status = 'operational' AND verified = true`** (Station, Connection, Interchange). Everything else is display-only on the Network Map (dashed/greyed).

No row may be added from memory or by an AI agent without a source. Unknown values stay `NULL`, never guessed.

| Data | Source (one `source_url` per row) | Initial state |
|---|---|---|
| Lines: names, codes | Metro Railway Kolkata (MRK) official site / maps, used as factual data with attribution | TODO: collect |
| Lines: colours | Our own hex values (DESIGN §2), not copied from MRK assets | Placeholders in DESIGN |
| Station names EN, codes | MRK official site / maps | TODO: collect |
| Station names BN | Official station signage or MRK site (photo or page as source) | TODO: collect |
| Station coordinates | OpenStreetMap. `lat`/`lon` = main entrance when OSM marks one (or the station has exactly one entrance), else the station node, listed in `docs/DATA_REVIEW.md`. `platform_lat`/`platform_lon` = station node | M3 |
| Connections | Derived from verified MRK station order per Line | TODO: derive |
| Connection travel times | Verified per-segment source only; otherwise `NULL` → routing uses the 120 s `approximate` default (SPEC §8) | `NULL` |
| Interchanges | MRK official site / maps, each verified individually | TODO: collect |
| Landmarks | OpenStreetMap (cite node/way id) | TODO: ~50 to start, categories below |
| LineGeometry | OpenStreetMap `route=subway`/`light_rail` relations whose `ref` or name matches the Line (cite relation and way ids); one direction per Line. `data/seed/line_geometries.csv` | M10 |
| StationEntrances | OpenStreetMap `railway=subway_entrance` nodes within 300 m of their Station (cite node id); `is_main` from OSM tags | M3 (moved from M10) |
| Station `structure` | MRK or OSM (`layer`, `tunnel`, `bridge` tags) | Later (Backlog); not collected in M10 |

## 2. Relationships

```
Line 1──* StationLine *──1 Station
Line 1──* Connection  (from_station → to_station, both on that Line)
Station 1──* Interchange *──1 Station   (same station or linked pair)
Station 1──* StationEntrance            (optional extra entrances)
Line 1──* LineGeometry                  (one row per polyline part, e.g. branches)
Landmark *──? Station   (nearest Station cached, optional)
```

## 3. Drizzle schema (PostgreSQL)

Implemented in `src/lib/db/schema.ts` (M3); the block below is the original draft. Differences: `structure` column deferred to Backlog; `station_entrances` added now; verified rows need `verified_at` too.

```ts
import { pgTable, pgEnum, text, smallint, integer, boolean, date, jsonb,
  doublePrecision, timestamp, primaryKey, index, uniqueIndex, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const dataStatus = pgEnum('data_status', ['operational', 'under_construction', 'planned', 'closed']);
export const stationStructure = pgEnum('station_structure', ['underground', 'elevated', 'at_grade']);
export const landmarkCategory = pgEnum('landmark_category',
  ['transport_hub', 'hospital', 'college_university', 'tourist_sight', 'mall_market']);

// Shared provenance columns
const provenance = {
  status: dataStatus('status').notNull(),
  verified: boolean('verified').notNull().default(false),
  sourceUrl: text('source_url'),
  verifiedAt: date('verified_at'),
};

export const lines = pgTable('lines', {
  id: text('id').primaryKey(),                    // slug, e.g. 'blue'
  code: text('code').notNull().unique(),          // e.g. 'L1' (TODO: confirm official codes)
  nameEn: text('name_en').notNull(),
  nameBn: text('name_bn').notNull(),
  colorHex: text('color_hex').notNull(),          // our own value, see DESIGN.md
  ...provenance,
}, (t) => [check('line_verified_has_source', sql`NOT ${t.verified} OR ${t.sourceUrl} IS NOT NULL`)]);

export const stations = pgTable('stations', {
  id: text('id').primaryKey(),                    // slug, stable forever
  nameEn: text('name_en').notNull(),
  nameBn: text('name_bn').notNull(),
  aliases: text('aliases').array().notNull().default(sql`'{}'`), // old names, spellings (EN+BN)
  lat: doublePrecision('lat').notNull(),          // main entrance
  lon: doublePrecision('lon').notNull(),
  platformLat: doublePrecision('platform_lat'),   // optional platform centre, later use
  platformLon: doublePrecision('platform_lon'),
  structure: stationStructure('structure'),       // later (Backlog): model variants; NULL → generic
  osmId: text('osm_id'),                          // e.g. 'node/123' (entrance)
  ...provenance,
}, (t) => [
  index('stations_status_idx').on(t.status, t.verified),
  check('station_verified_has_source', sql`NOT ${t.verified} OR ${t.sourceUrl} IS NOT NULL`),
]);

export const stationLines = pgTable('station_lines', {
  stationId: text('station_id').notNull().references(() => stations.id),
  lineId: text('line_id').notNull().references(() => lines.id),
  seq: smallint('seq').notNull(),                 // order along the Line
  stationCode: text('station_code'),              // official code if any, else NULL
}, (t) => [
  primaryKey({ columns: [t.stationId, t.lineId] }),
  uniqueIndex('station_lines_line_seq_uq').on(t.lineId, t.seq),
]);

export const connections = pgTable('connections', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  lineId: text('line_id').notNull().references(() => lines.id),
  fromStationId: text('from_station_id').notNull().references(() => stations.id),
  toStationId: text('to_station_id').notNull().references(() => stations.id),
  bidirectional: boolean('bidirectional').notNull().default(true),
  travelTimeS: integer('travel_time_s'),          // verified only; NULL → 120 s approximate default in code
  ...provenance,
}, (t) => [
  uniqueIndex('connections_uq').on(t.lineId, t.fromStationId, t.toStationId),
  index('connections_routing_idx').on(t.status, t.verified),
  check('connection_not_self', sql`${t.fromStationId} <> ${t.toStationId}`),
]);

export const interchanges = pgTable('interchanges', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  fromStationId: text('from_station_id').notNull().references(() => stations.id),
  fromLineId: text('from_line_id').notNull().references(() => lines.id),
  toStationId: text('to_station_id').notNull().references(() => stations.id), // = from for in-station
  toLineId: text('to_line_id').notNull().references(() => lines.id),
  walkDistanceM: integer('walk_distance_m'),      // NULL if unknown
  notesEn: text('notes_en'),
  notesBn: text('notes_bn'),
  ...provenance,
}, (t) => [
  uniqueIndex('interchanges_uq').on(t.fromStationId, t.fromLineId, t.toStationId, t.toLineId),
  check('interchange_diff_line', sql`${t.fromLineId} <> ${t.toLineId}`),
]);

export const landmarks = pgTable('landmarks', {
  id: text('id').primaryKey(),                    // slug
  nameEn: text('name_en').notNull(),
  nameBn: text('name_bn').notNull(),
  aliases: text('aliases').array().notNull().default(sql`'{}'`),
  category: landmarkCategory('category').notNull(),
  lat: doublePrecision('lat').notNull(),
  lon: doublePrecision('lon').notNull(),
  osmId: text('osm_id'),
  sourceUrl: text('source_url'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
```

#### Added in M10 (3D Metro View): `line_geometries` (implemented, `drizzle/0002`); `station_entrances` moved to M3. `src/lib/db/schema.ts` is authoritative; the block below is the original draft

```ts
// One row per polyline part; a Line with branches has several parts.
export const lineGeometries = pgTable('line_geometries', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  lineId: text('line_id').notNull().references(() => lines.id),
  part: smallint('part').notNull(),               // 0, 1, … per Line
  coordinates: jsonb('coordinates').$type<[number, number][]>().notNull(), // GeoJSON order [lon, lat]
  osmRef: text('osm_ref'),                        // e.g. 'relation/123' or way ids
  ...provenance,
}, (t) => [uniqueIndex('line_geometries_uq').on(t.lineId, t.part)]);

export const stationEntrances = pgTable('station_entrances', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  stationId: text('station_id').notNull().references(() => stations.id),
  label: text('label'),                           // gate/exit number if signed, else NULL
  nameEn: text('name_en'),
  nameBn: text('name_bn'),
  lat: doublePrecision('lat').notNull(),
  lon: doublePrecision('lon').notNull(),
  osmId: text('osm_id'),
  ...provenance,
}, (t) => [index('station_entrances_station_idx').on(t.stationId)]);
```

### Indexes and search

| Need | Approach |
|---|---|
| Nearest Station | Load all routable Stations into memory, Haversine in `src/lib/routing` (station count is small, < few hundred). No PostGIS needed |
| Landmark Search | `pg_trgm` GIN indexes on `name_en`, `name_bn` of stations and landmarks (extension enabled in migration `0000`). `aliases` (array) not indexed yet. **M3 spike (2026-12-11, Neon, 56 Stations): Bengali works.** Use `word_similarity(query, name)` (default threshold 0.6) for partial and typo queries and `similarity` (0.3) for whole names. Exact Bengali names scored 1.0, one-letter typos 0.4–0.8 and still ranked first (সোভাবাজার → Shobhabazar 0.80, হাউড়া → Howrah 0.40), and the Latin names behave alike. Limits: a very short query (শোভা) matches by word similarity only; "মেট্রো" hits Sealdah, whose OSM Bengali name contains "মেট্রো স্টেশন" (fixed 2026-12-11: the suffix is stripped from the display name and the full name is an alias) |
| Routing graph | Read once per server instance, cached in memory; invalidated on deploy |
| LineGeometry slicing | Pure `sliceLine(geometry, fromPoint, toPoint)` in `src/lib/routing` at request time; geometry cached with the graph. No PostGIS |

`shortcut:` in-memory nearest search is O(n) over all Stations; upgrade to PostGIS `<->` KNN only if Station + Landmark count grows past ~10k.

## 4. Seed data

- Raw sources: `data/sources/`. OSM Overpass snapshots committed in full (ODbL). MRK: only extracted facts are committed (URL, fetch date, page SHA-256 per record); raw pages stay in gitignored `data/sources/raw/` (MRK terms not yet reviewed, Q13).
- Seed: `scripts/generate-seed.ts` turns sources into versioned CSV files in `data/seed/` (one per table, each row with `source_url`) and lists every disagreement or gap in `docs/DATA_REVIEW.md`. Nothing is guessed.
- Licence: `data/seed/` is ODbL where it contains OSM-derived data, with "© OpenStreetMap contributors" attribution in `data/seed/README.md` and in the app. MRK-sourced fields keep their source link. Code stays MIT.
- MRK names/codes are used as factual data with attribution ("Station names and codes: Metro Railway Kolkata"). TODO: revisit MRK terms of use before public launch (task in M7).
- `scripts/seed.ts` validates every row with Zod, then upserts. Fails on any `verified = true` row with no `source_url`.
- Graph integrity tests (Vitest, M3): every Connection's Stations share that Line in `station_lines`; consecutive `seq` values have a Connection; operational graph is connected per Line; no Interchange references a non-existent StationLine.

## 5. Assumptions

- Coordinates: WGS84 decimal degrees. `lat`/`lon` = main entrance (what walkers reach). Multiple entrances deferred.
- Stations' `lat`/`lon` stays the main entrance; StationEntrances are extra, optional, and not used for walking routing until entrance data is verified (Backlog).
- LineGeometry is display-only: routing still uses Connections.
- Station `id` slugs are stable; renamed stations keep the id and move old name to `aliases`.
- Interchange penalty (300 s / 3 stops) and default hop time (120 s) live in code config, not the DB.

## 6. Client-side types (not in the database)

### AvatarConfig (Avatar Builder, M11)

Lives only in the browser. **No DB table, no API endpoint, never sent to the server.** Planned file: `src/lib/avatar/config.ts`.

```ts
export const AvatarConfig = z.object({
  v: z.literal(1),                                   // schema version, bump on breaking change
  bodyShape: z.enum(BODY_SHAPE_IDS),                  // 4 presets
  skinTone: z.enum(SKIN_TONE_IDS),                    // 'tone-1'…'tone-6', hex in DESIGN §5
  hair: z.object({ style: z.enum(HAIR_STYLE_IDS), colour: z.enum(HAIR_COLOUR_IDS) }), // 4 + 4 presets
  outfitColour: z.enum(OUTFIT_COLOUR_IDS),           // 8 presets, ids not free hex
  accessory: z.enum(['none', 'bag', 'umbrella']),
  marker: z.enum(['avatar', 'pin']).default('avatar'), // user's "Use simple pin" choice
});
export type AvatarConfig = z.infer<typeof AvatarConfig>;
```

| Item | Rule |
|---|---|
| Storage | `localStorage['nem.avatar.v1']` = JSON. Missing → no avatar (Pin Fallback). Corrupt / fails Zod → ignored, Pin Fallback, user told once |
| Skip flag | `localStorage['nem.avatar.skipped'] = '1'` → never prompt again |
| Avatar Code | `NEM1.` + base64url(JSON). Max length TODO (~200 chars). Import = decode → `AvatarConfig.parse` (trust boundary); no `eval`, no free-form strings |
| Preset ids only | Every field is an enum, so an imported code cannot inject arbitrary values |
| Migration | Unknown `v` → reject with message; older `v` → migrate function per version |
| Deletion | "Delete avatar" removes both keys |

### Avatar assets

| Item | Rule |
|---|---|
| Format | Low-poly glTF binary (`.glb`) per part in `public/avatar/parts/` |
| Licence | Self-made (Blender) or CC0 (e.g. Kenney, Quaternius); one row per file in `public/avatar/LICENSES.md` (file, author, licence, source URL) |
| Budget | Avatar assets ≤ ~300 KB compressed (models + textures only; JS budget is separate, see SPEC AV9); checked by a test in CI |
| 3D Metro View assets | ≤ ~1.5 MB compressed, separate from avatar (≤ ~1.8 MB if both load), folder `public/three-d/` (Station Model, Interchange Model, Preview Train, LOD levels); licences in `public/three-d/LICENSES.md` |

