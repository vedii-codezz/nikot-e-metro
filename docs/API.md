# API: Nikot-e-Metro

Next.js Route Handlers under `src/app/api`. JSON only. No auth. Zod schemas live in `src/lib/validation` and are shared with the client.

Examples use **placeholder** ids and coordinates (`stn-a`, `line-x`); they are not real data.

## Conventions

- Coordinates: WGS84 decimals, `lat` ∈ [-90, 90], `lon` ∈ [-180, 180]; then checked against the service-area bbox: lat 22.40–22.75, lon 88.20–88.55 (SPEC §8).
- `lang`: `en` | `bn` (default `en`). Responses always include both `nameEn` and `nameBn`; `lang` only affects search ranking and messages.
- Walking Leg `mode`: `"estimated"` (Haversine × 1.3 detour factor) or `"routed"` (OSRM foot via FOSSGIS `routed-foot`; self-host later). Never omitted.
- Walking `durationS` = `distanceM` ÷ 75 m/min (4.5 km/h) in both modes.
- Ride time: `rideTimeS` always present; `rideTimeQuality` is `"verified"` only if every Connection used has a verified time, otherwise `"approximate"` (120 s per hop default).
- Error shape (all endpoints):

```json
{ "error": { "code": "INVALID_INPUT", "message": "lat must be a number", "details": {} } }
```

| Code | HTTP | When |
|---|---|---|
| `INVALID_INPUT` | 400 | Zod validation failed |
| `OUT_OF_SERVICE_AREA` | 422 | Point outside service-area bbox |
| `NOT_FOUND` | 404 | Unknown Station / Landmark id |
| `NO_ROUTE` | 404 | No path over verified operational graph |
| `RATE_LIMITED` | 429 | Too many requests from one caller (`POST /api/walk`: 10 per minute; `Retry-After` header in seconds) |
| `INTERNAL` | 500 | Unexpected error (DB down etc.) |

Walking-router failure is **not** an error: the response falls back to `estimated` and sets `walkingFallback: true`.

Shared Zod pieces:

```ts
const Point = z.object({ lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180) });
const Place = z.discriminatedUnion('type', [
  z.object({ type: z.literal('point'), lat: Point.shape.lat, lon: Point.shape.lon }),
  z.object({ type: z.literal('station'), id: z.string().min(1).max(64) }),
  z.object({ type: z.literal('landmark'), id: z.string().min(1).max(64) }),
]);
const WalkingLeg = { mode: 'estimated' | 'routed', distanceM: number, durationS: number, geometry: GeoJSON.LineString };
```

---

## POST `/api/stations/nearest`: Nearest Station Finder

POST with a JSON body, not GET: the user's location must never be in a URL, which hosts log (AGENTS rule 6). Body (Zod, same fields as before; numbers or numeric strings accepted):

```ts
z.object({ lat: Point.shape.lat, lon: Point.shape.lon,
  limit: z.coerce.number().int().min(1).max(5).default(3),
  walk: z.enum(['routed', 'estimated']).default('routed') })   // 'estimated' skips the external router
```

200:

```json
{
  "origin": { "lat": 22.5, "lon": 88.3 },
  "walkingFallback": false,
  "stations": [
    {
      "id": "stn-a", "nameEn": "Station A", "nameBn": "স্টেশন এ",
      "lat": 22.501, "lon": 88.301,
      "lines": [{ "id": "line-x", "nameEn": "X Line", "nameBn": "এক্স লাইন", "colorHex": "#1D4ED8" }],
      "straightLineM": 140,
      "walk": { "mode": "routed", "distanceM": 190, "durationS": 152, "geometry": { "type": "LineString", "coordinates": [[88.3, 22.5], [88.301, 22.501]] } }
    }
  ]
}
```

Errors: `INVALID_INPUT`, `OUT_OF_SERVICE_AREA`, `INTERNAL`.

---

## GET `/api/search`: Landmark Search

Query: `z.object({ q: z.string().trim().min(1).max(80), lang: z.enum(['en','bn']).default('en'), limit: z.coerce.number().int().min(1).max(10).default(8) })`

200:

```json
{
  "results": [
    { "type": "station",  "id": "stn-a", "nameEn": "Station A",  "nameBn": "স্টেশন এ",  "lat": 22.501, "lon": 88.301, "score": 0.92 },
    { "type": "landmark", "id": "lmk-b", "nameEn": "Landmark B", "nameBn": "ল্যান্ডমার্ক বি", "lat": 22.51, "lon": 88.32, "category": "college_university", "score": 0.81 }
  ]
}
```

Stations are matched on `nameEn`, `nameBn` and `aliases` (trigram word similarity ≥ 0.4) and only routable Stations are searched. Empty result is `200` with `results: []`. Errors: `INVALID_INPUT`, `INTERNAL`.

---

## POST `/api/journey`: Journey Planner

Body:

```ts
z.object({
  origin: Place,
  destination: Place,
  optimize: z.enum(['fewest_stops', 'fewest_interchanges', 'least_walking']).default('fewest_stops'),
  alternatives: z.boolean().default(false),   // true → up to 3 different Journeys (Pareto set), the `optimize` optimum first
  walk: z.enum(['routed', 'estimated']).default('routed'),
}).refine(b => JSON.stringify(b.origin) !== JSON.stringify(b.destination), 'origin equals destination')
```

200:

```json
{
  "walkingFallback": true,
  "journeys": [
    {
      "best": [],
      "summary": { "stops": 6, "interchanges": 1, "walkingM": 520, "walkingMode": "estimated", "rideTimeS": 720, "rideTimeQuality": "approximate" },
      "legs": [
        { "kind": "walk", "from": { "type": "point", "lat": 22.5, "lon": 88.3 }, "to": { "type": "station", "id": "stn-a" },
          "mode": "estimated", "distanceM": 210, "durationS": 168, "geometry": { "type": "LineString", "coordinates": [] } },
        { "kind": "metro", "lineId": "line-x", "colorHex": "#1D4ED8", "fromStationId": "stn-a", "toStationId": "stn-c",
          "stops": 4, "stationIds": ["stn-a", "stn-b", "stn-c"], "geometry": { "type": "LineString", "coordinates": [] }, "geometrySource": "line", "directionEn": "towards Station Z", "directionBn": "স্টেশন জেড অভিমুখে", "rideTimeS": 480, "rideTimeQuality": "approximate" },
        { "kind": "interchange", "atStationId": "stn-c", "fromLineId": "line-x", "toLineId": "line-y", "walkDistanceM": null, "walkQuality": "approximate" },
        { "kind": "metro", "lineId": "line-y", "colorHex": "#15803D", "fromStationId": "stn-c", "toStationId": "stn-e",
          "stops": 2, "stationIds": ["stn-c", "stn-d", "stn-e"], "directionEn": "towards Station Q", "directionBn": "স্টেশন কিউ অভিমুখে", "rideTimeS": 240, "rideTimeQuality": "approximate" },
        { "kind": "walk", "from": { "type": "station", "id": "stn-e" }, "to": { "type": "point", "lat": 22.52, "lon": 88.35 },
          "mode": "estimated", "distanceM": 310, "durationS": 248, "geometry": { "type": "LineString", "coordinates": [] } }
      ]
    }
  ],
  "names": {
    "stations": { "stn-a": { "nameEn": "Station A", "nameBn": "স্টেশন এ" } },
    "lines": { "line-x": { "nameEn": "X Line", "nameBn": "এক্স লাইন", "colorHex": "#1D4ED8" } }
  },
  "suggestWalkOnly": false
}
```

- Interchange leg `walkQuality` is `"verified"` when `walkDistanceM` is a verified number, else `"approximate"` (distance `null`); the routing weight is the default Interchange penalty either way and is not shown as walking time.
- `rideTimeS` sums Connection times (verified, else 120 s); the Interchange penalty is a routing weight only and is **not** added to `rideTimeS` (SPEC F7).
- Metro Leg `geometry` is sliced from LineGeometry (`geometrySource: "line"`) or, if none is verified, straight segments between Stations (`"straight"`, shown as "approximate path"). Used for drawing and the Journey Preview only. A Station more than 50 m from the track (measured at its platform point) is drawn straight.
- `optimize` puts one thing first and only breaks ties with the rest: `fewest_stops` (stops with the Interchange penalty of SPEC §8, the default), `fewest_interchanges` (Interchanges, then stops), `least_walking` (start and end walking time, then Interchanges, then stops). Interchange walks are not counted as walking (their distances are mostly unknown).
- `alternatives: true` returns up to 3 different Journeys, the `optimize` optimum first, then the best for each other objective and for the shortest ride (the `time` weight, so the Interchange penalty counts as 300 s while routing, but is not shown), then the rest of the Pareto set over (stops, Interchanges, walking time); none is dominated by another. Without it the response holds one Journey. Alternatives are built from the same Walking Legs the first request already fetched (nearest 3 Stations per free end), so they cause **no extra walking route requests**.
- `fastest` is judged on the displayed `rideTimeS`; it is `approximate` unless every Connection time on the Journey is verified (the Journey's `rideTimeQuality`, and the UI labels it).
- Each Journey has `best`: the objectives it wins among the returned Journeys (`fewest_stops`, `fewest_interchanges`, `least_walking`, `fastest`), only where the Journeys differ; otherwise `[]`. The UI uses it for the option labels; an option with `[]` is labelled by what it improves on the first one, else "Balanced" (never a number; a second "Balanced" is named by how it differs from the first one).
- `names` holds the bilingual name of every Station and Line the legs mention (added in M6 so the UI can label legs without a second request).
- `suggestWalkOnly` is `true` when origin → destination straight-line distance < 1 km (SPEC F8).
- `walkingMode` in summary is `routed` only if all Walking Legs are routed; otherwise `estimated`.

Errors: `INVALID_INPUT`, `OUT_OF_SERVICE_AREA`, `NOT_FOUND`, `NO_ROUTE`, `INTERNAL`.

---

## GET `/api/stations/[id]`: Station Details

Params: `z.object({ id: z.string().min(1).max(64) })`

200: Station fields + `lines[]` + `interchanges[]` (`{ toStationId, toStationNameEn, toStationNameBn, toLineId, walkDistanceM, notesEn, notesBn }`) + `nearbyLandmarks[]` (top 5 by Haversine, `straightLineM`) + `entrances[]` (`{ id, label, nameEn, nameBn, lat, lon }`, M10, may be empty) + `structure` (later, `null` until verified) + `status`, `verified`. Same payload feeds the Station Card.

Errors: `INVALID_INPUT`, `NOT_FOUND`, `INTERNAL`.

---

## GET `/api/network`: Network Map

Query: `z.object({ include: z.enum(['operational', 'all']).default('operational') })`

200: one GeoJSON `FeatureCollection`:

- `Point` features for Stations: `{ kind: 'station', id, nameEn, nameBn, lineIds, platform, bearingDeg, status, verified }`. `platform` is `[lon, lat]` of the platform centre (else the Station's own point); `bearingDeg` (0 = north, clockwise) is the way the track runs there, else towards a neighbouring Station, else 0. Both are for the 3D Station Models
- Top-level `lines[]` (GeoJSON foreign member): `{ id, nameEn, nameBn, colorHex, status, verified, stationIds }` per Line, for the legend and the list view (added in M7). `stationIds` are the Line's included Stations in running order, found by walking its included Connections from a terminus.
- Top-level `entranceLinks[]` (foreign member, M10): `{ stationId, coordinates: [[entrance], [platform]] }` per verified operational StationEntrance of an included Station. Schematic (a straight segment, not a walking route); the 3D Metro View draws it dashed. Not used for routing.
- `LineString` features per Connection: `{ kind: 'connection', lineId, colorHex, status, geometrySource }`, geometry sliced from verified LineGeometry (`geometrySource: "line"`), else straight

Cacheable: `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800` (data changes only on seed/deploy).

Errors: `INVALID_INPUT`, `INTERNAL`.

---

## POST `/api/walk`: one routed Walking Leg

Body: `{ "from": { "lat", "lon" }, "to": { "lat", "lon" } }` (both inside the service area; POST so the location is never in a URL).
200: `{ "leg": { "mode", "distanceM", "durationS", "geometry" }, "fellBack": false }`. `fellBack: true` means the router failed or had no route and `leg` is the estimate. With routing not configured, `leg` is estimated and `fellBack` is `false` (see `x-walking`).
Used by the screens to **upgrade** walks: Nearest and Journey are first requested with `walk: "estimated"` (instant), then the client calls this once per leg, one after another. The walking service keeps FOSSGIS at one request per second and caches results. Limit: 10 calls per minute per caller (sliding window, in memory per server instance). The caller is the first `x-forwarded-for` address, hashed with a per-process random salt at once; it is never stored, logged or returned. Invalid calls count too. Errors: `INVALID_INPUT`, `OUT_OF_SERVICE_AREA`, `RATE_LIMITED`, `INTERNAL`.

## Walking fallback (all endpoints that return Walking Legs)

`POST /api/stations/nearest` and `POST /api/journey` send `x-walking: routed-enabled` or `x-walking: estimated-only; off: <reason>` (the reason names the missing or invalid setting, never its value), so you can see from outside whether this deployment has routed walking configured (it is `estimated-only` when `WALK_PROVIDER` / `WALK_PROVIDER_URL` are missing or invalid). On startup each server instance logs one line `walking provider on|off: <reason>; dns order <order>` (no request data).

> **Until M5** every request is served as `estimated` (`walk=routed` is accepted but treated as `estimated`) and `walkingFallback` is always `false`.

| Step | Behaviour |
|---|---|
| 1 | `walk=estimated` or `WALK_PROVIDER=none` → Haversine only, `mode: "estimated"`, `walkingFallback: false` |
| 2 | Call FOSSGIS `routed-foot` with 2500 ms timeout, cached per instance. Success → `mode: "routed"` |
| 3 | Timeout / non-2xx / rate-limited / no route → Haversine × 1.3, `mode: "estimated"`, `walkingFallback: true` |
| 4 | Never return 5xx because the walking router failed |

## Location privacy

- Only `POST /api/stations/nearest` and `POST /api/journey` can receive the user's location, and both take it in the JSON body. No GET URL carries coordinates of the user.
- `GET /api/search` takes `q` (typed text), `GET /api/stations/[id]` an id, `GET /api/network` a fixed option.
- Handlers log nothing about requests. Unexpected errors log only the error name (`withErrors`).

## Not provided (by design)

No train arrival times, no timetables, no live train positions (the Journey Preview is computed client-side from the Journey response and is not live), no user accounts, no chat endpoint.
