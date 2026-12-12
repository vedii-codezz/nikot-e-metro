# data/sources

Raw inputs for `scripts/generate-seed.ts`, kept so the seed is reproducible.

| Folder | Contents | Committed? |
|---|---|---|
| `osm/` | OpenStreetMap Overpass API responses (JSON) + `meta.json` (query, endpoint, fetch time) from `scripts/fetch-osm.ts` | Yes. © OpenStreetMap contributors, ODbL |
| `mrk/` | Facts extracted from Metro Railway Kolkata pages, one JSON file per Line; each record has the page URL, fetch date and the page's SHA-256 | Yes (facts only) |
| `raw/` | Raw MRK pages as fetched | **No** (gitignored; MRK terms not yet reviewed) |

`osm/landmark-candidates.csv` (from `scripts/fetch-landmarks.ts`): Landmark candidates (name + wikidata tag only) for the owner to mark in the `pick` column.

Refresh OSM with `node scripts/fetch-osm.ts`; it overwrites `osm/` and records the fetch time. Name a query (e.g.
`lineGeometry`) to refresh only that file.
Refresh MRK facts with `node scripts/fetch-mrk.ts` (fare chart + Line timetable pages on the MRK site; codes and
line order from the fare matrices, names from the code legends).
