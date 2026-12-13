# ARCHITECTURE: Nikot-e-Metro

Vocabulary: [SPEC.md](SPEC.md). Schema: [DATA_MODEL.md](DATA_MODEL.md). Endpoints: [API.md](API.md).

## 1. Overview

```
Browser (Next.js pages, MapLibre, Language Toggle)
   │  fetch JSON
   ▼
Next.js Route Handlers (/api/*)  ── Zod validate ──┐
   │                                               │
   ├── src/lib/db        → Neon PostgreSQL (Drizzle)
   ├── src/lib/walking   → FOSSGIS routed-foot OSRM (2500 ms timeout, cached) ─ fallback → Haversine × 1.3
   └── src/lib/routing   → PURE: Haversine, Dijkstra, A*, Pareto (no I/O)
```

One Next.js app on Vercel. No other backend, queue, cache service, auth or LLM.

## 2. Modules

| Module | Responsibility | May import |
|---|---|---|
| `src/lib/routing` | Pure algorithms over plain data | Nothing outside itself (no `next`, `react`, `drizzle`, `fetch`, `Date.now`) |
| `src/lib/walking` | Walking Leg: routed via provider, else estimated | `routing` (Haversine) |
| `src/lib/db` | Drizzle schema, client, queries, graph loader | `drizzle-orm`, `@neondatabase/serverless` |
| `src/lib/validation` | Zod schemas shared by API and client | `zod` |
| `src/lib/i18n` | EN/BN string dictionaries, name picker | Nothing |
| `src/lib/avatar` (M11) | AvatarConfig schema, storage, Avatar Code, alt text | `zod`, `i18n` (no React, no three) |
| `src/lib/three-d` (M10) | Preview timeline, camera/fallback decisions (plain data) | `routing` (no React, no three) |
| `src/components/three-d` (M10) | 3D Metro View: shared MapLibre custom layer, Station Models, Preview Train, 2D/3D toggle | `three`, `maplibre-gl`, `lib/three-d`, `lib/routing` |
| `src/components/avatar` (M11) | Avatar Builder UI, 3D preview, map layer, Pin Fallback | `three`, `@react-three/fiber`, `@react-three/drei`, `maplibre-gl`, `lib/avatar`, `lib/routing` |
| `src/app/api/*` | Route Handlers: validate → call libs → JSON | all `lib` |
| `src/app/*` pages, `src/components` | UI | `validation`, `i18n`, API via fetch |

Purity is enforced with an ESLint `no-restricted-imports` rule scoped to `src/lib/routing/**`.

## 3. Routing core (`src/lib/routing`)

| File | Exports | Notes |
|---|---|---|
| `types.ts` | `Point`, `GraphNode`, `GraphEdge`, `Graph`, `Journey`, `Leg` | Plain objects only |
| `haversine.ts` | `haversineM(a: Point, b: Point): number` | Earth radius 6 371 008.8 m (mean) |
| `nearest.ts` | `nearestStations(p, stations, n)` | Sort by Haversine |
| `graph.ts` | `buildGraph({ stations, stationLines, connections, interchanges })` | Node = (Station, Line); edges = ride + Interchange |
| `dijkstra.ts` | `shortestPath(graph, sources, targets, weight)` | Binary-heap; multi-source/target |
| `astar.ts` | `aStar(graph, ..., heuristic)` | Heuristic only admissible for time weights; with stops weight it equals Dijkstra |
| `pareto.ts` | `paretoJourneys(graph, ..., criteria, maxLabels)` | Multi-Label Pareto Dijkstra: (stops, Interchanges, walking m) |
| `journey.ts` | `assembleJourney(graph, path, walks)` | Merges consecutive edges into Metro Legs |
| `ride-time.ts` | `rideTime(graph, nodes)` | Verified times, else 120 s `approximate`; penalty excluded |
| `plan.ts` | `planJourney(graph, origin, destination, weight)` | Entry point: station or walk candidates at each end → Journey or null |
| `bearing.ts` (M10) | `bearingDeg(a, b)`, `pointAlong(line, fraction)` | Preview Train and Avatar Walker position + facing; pure, tested |
| `slice-line.ts` (M10) | `sliceLine(geometry, from, to)` | Metro Leg path from LineGeometry; straight-segment fallback flagged `approximate path` |

### Graph model

- Node = `stationId@lineId`, created only where a verified operational Connection (between routable Stations) serves it. Ride edge per such Connection, both directions unless `bidirectional = false`. A Connection whose Station is not on its Line throws (data error).
- Each Interchange row is usable in both directions.
- Interchange edge between nodes of different Lines, weight = Interchange penalty (300 s or 3 stops).
- Origin/destination walking: candidate Walking Legs to the N nearest Stations become start/finish costs of the search (no virtual nodes are added; the graph stays immutable), so walking and riding trade off in one search. Stops mode converts walking at 120 s per stop-equivalent, fractional.
- Tie-break (owner-approved): cost → fewer Interchanges → less walking time → fewer stops → node ids (code-point order).
- Weight modes: `stops` (default; Connection = 1) and `time` (Connection = verified `travelTimeS`, else 120 s `approximate`). Journey records whether any default was used.

### Tests (Vitest, colocated `*.test.ts`)

- Haversine against known reference distances (with tolerance).
- Dijkstra/A*/Pareto on small hand-made fixture graphs (no real station data needed).
- A* and Dijkstra return equal cost on every fixture.
- Pareto output contains no dominated Journey.
- Unverified / non-operational edges never used.

## 4. Walking Legs (`src/lib/walking`)

```
getWalkingLeg(from, to):
  if provider configured:
     try provider (timeout 2500 ms)  → { mode: 'routed', distanceM, durationS: distanceM / 75 m/min, geometry }
     on error/timeout/over-limit → fall through
  return { mode: 'estimated', distanceM: haversineM × 1.3, durationS: distanceM / 75 m/min, geometry: straight line }
```

- Provider: FOSSGIS OSRM foot instance `https://routing.openstreetmap.de/routed-foot` (`WALK_PROVIDER_URL`, never hard-coded).
- **Request format (confirmed 2026-12-11 with one test request):** `GET {WALK_PROVIDER_URL}/route/v1/foot/{lon},{lat};{lon},{lat}?overview=full&geometries=geojson` → `{ code: "Ok", routes: [{ distance /* m */, geometry: GeoJSON LineString }] }`. The foot profile is real (604 m, duration ≈ 4.5 km/h). `code: "NoRoute"` and any other code → fall back. We use `distance` and the geometry; `durationS` is always `distanceM` ÷ 75 m/min (SPEC §8).
- **FOSSGIS terms (routing servers, read 2026-12-11, <https://fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen>):** maximum **one request per second**; valid HTTP `User-Agent` that identifies the application (library defaults are not enough; faking another app gets blocked); a valid `Referer` where technically possible; scripts limited to **one connection**; no high-traffic sites; no availability guarantee (single server); do not hard-code the service URL. We send `User-Agent: nikot-e-metro (https://github.com/vedii-codezz/nikot-e-metro)` and `Referer` = the repo URL: generic, no personal data.
- **Concurrency cap (owner condition):** because of the above, walking calls are **never parallel**. One limiter per server instance runs routed calls one at a time, starting at most one per second. A request has a **2500 ms budget** for routed walking: calls are made in order (Journey interleaves origin and destination candidates: o1, d1, o2, d2, …); candidates not started within the budget use the estimate. Cache hits cost nothing.
- `walkingFallback` is `true` when routing was enabled and at least one **returned** Walking Leg is `estimated` (failed, skipped for the budget, or no route).
- Website operator contact (owner decision 2026-12-11): the app footer/about shows the repo issues URL <https://github.com/vedii-codezz/nikot-e-metro/issues> as the contact; no email. Built in M6 (layout task).
- **Node `fetch` check (2026-12-11, two requests from the dev machine):** the router answers correctly from Node with our headers. With Node's default DNS order (IPv6 first) the response took 2548 ms (over our 2500 ms timeout); with `ipv4first` 941 ms. One sample each, and the second route may have been warm on the server, so this is a hint, not proof. If routed walks time out on Vercel, set `NODE_OPTIONS=--dns-result-order=ipv4first` (an env var, no code change) before changing the timeout. Not changed in code.
- `shortcut:` the limiter is per instance, so several serverless instances can exceed 1 request/s in total. Fine at MVP volume; self-host OSRM/Valhalla (swap via env) before traffic grows. FOSSGIS says high-traffic sites are not allowed.
- Only first and last Walking Legs, and only for the top N (3) candidate Stations, are routed: ≤ 2N calls per Journey, ≤ `limit` per nearest request, subject to the budget.
- In-memory LRU (per server instance) keyed by coordinates rounded to 4 decimals (about 11 m), max 500 entries, 1 hour TTL, routed results only. The key is the only place a user coordinate is kept; it is never logged or persisted. `shortcut:` lost on cold start; no external cache service.
- Outage breaker: after a failed routed call, routed calls are skipped for 60 s per instance (estimated, `walkingFallback: true`).
- Response always carries `mode`; UI must label it (SPEC F6).

## 5. Data flow: Journey Planner

1. Client POSTs origin/destination (API.md `POST /api/journey`).
2. Handler validates with Zod; resolves Station/Landmark ids to Points.
3. `loadGraph()` (cached) → `nearestStations` for both ends → `getWalkingLeg` in parallel.
4. `shortestPath` (or `paretoJourneys` when alternatives requested, M8).
5. `assembleJourney` → JSON.

## 5a. 3D: 3D Metro View (M10) and Avatar Builder (M11), later

Both features share the libraries below, one WebGL context, and the lazy-loading rule.

| Budget | Limit |
|---|---|
| Avatar assets (models + textures, compressed) | ≤ ~300 KB |
| 3D Metro View assets | none: meshes are built in code (owner, 2026-12-12) |
| 3D JS chunk (gzipped) | < 250 KB, checked in CI by `src/components/three-d/chunk-size.test.ts` (Vite build of the meshes plus the `three` classes the map layer needs): 143 KB on 2026-12-13 (entry: `three-d-layer.ts` and the Preview Train) with `three` 0.187.0. R3F and drei (M11) not measured |
| 2D MVP bundle | unchanged: 3D code never imported by 2D routes |

### Libraries

| Library | Why |
|---|---|
| `three` | 3D engine; draws Station Models, Preview Train and avatar inside MapLibre's own WebGL context via one custom layer |
| `three` `GLTFLoader` + `MeshoptDecoder` (part of three) | Loads compressed `.glb` avatar parts (M11). The 3D Metro View loads no model files: its meshes are built in code |
| `@react-three/fiber` | Avatar Builder preview as React components (not used inside the map layer, which stays imperative three.js for control over the shared GL context) |
| `@react-three/drei` | Ready-made glTF loading and camera controls for the Avatar Builder preview |
| MapLibre `fill-extrusion` (already installed) | Building context from tile data; no 3D library needed |
| `@gltf-transform/cli` (dev only, not installed) | Would compress `.glb` files. Not needed for M10 (owner, 2026-12-12); decide again for M11 |

### 3D Metro View on the map (M10)

| Concern | Approach |
|---|---|
| One WebGL context | A single MapLibre `CustomLayerInterface` (`three-d-layer`) owns one `THREE.WebGLRenderer` on the map's GL context; Station Models, Preview Train and avatar are objects in that one scene |
| Station Models | Procedural meshes, `InstancedMesh` per model type (generic, Interchange; structure variants later) plus one for its Line-colour bands; at the platform point, turned to the track bearing; depth cleared first so basemap buildings cannot hide them; 3 detail levels picked by map zoom (15, 16, 17), since MapLibre gives the layer only a projection matrix and `THREE.LOD` needs a camera distance; hidden below zoom 15; pitch default 50°, clamped 45–60° in 3D |
| Picking | Raycast on tap/click → Station Card; same Station also selectable from a keyboard list |
| Line highlight | MapLibre `feature-state` on the Line layer (2D layer, no three.js) |
| Camera | `map.flyTo` with pitch; `map.jumpTo` when reduced motion is on |
| Buildings | The `liberty` style extrudes the tile `building` layer itself (also visible in 2D when tilted); for a style that only draws it flat (`dark`) the 3D view adds a `fill-extrusion` |
| Journey Preview | Pure timeline in `src/lib/three-d/timeline.ts`: ordered segments (walk / metro / Interchange) with geometry + illustrative duration; `t ∈ [0,1]` → position + heading via `pointAlong`/`bearingDeg`. Scrubbing sets `t` |
| Loading | The 3D JS chunk is loaded only when 3D view is first opened; no model files |
| Fallback | WebGL missing, < 30 fps for 2 s, or reduced motion → 2D map with a short notice; manual 3D toggle stays available |

### Rendering the avatar on the map (M11)

| Mode | When | How |
|---|---|---|
| 3D custom layer | WebGL OK, motion allowed, performance OK | MapLibre `CustomLayerInterface` drawing the three.js scene in the map's GL context, positioned at the user's Point |
| Sprite | 3D layer < 30 fps for 2 s | Render the avatar once off-screen to a sprite sheet (8 headings), add with `map.addImage`, show as a symbol rotated by heading |
| Pin Fallback | No avatar, reduced motion, no WebGL, sprite still < 20 fps, or user choice | Plain 2D pin (DESIGN §6) |

- Avatar Walker: position = `pointAlong(walkGeometry, t)`, facing = `bearingDeg` of the current segment (both pure, in `src/lib/routing/bearing.ts`). In a Journey Preview, the walker is driven by the same timeline as the Preview Train.
- The avatar 3D mode reuses `three-d-layer`; no second WebGL context.
- All 3D code is loaded with `next/dynamic` (`ssr: false`) only when the 3D Metro View, `/avatar`, or a map with an Avatar Marker is opened; three.js is never in 2D routes' initial bundle.
- Avatar Walker runs only on `routed` Walking Legs; duration ∝ distance (rate TODO), capped at ~6 s, plays once.
- No network calls: AvatarConfig stays in `localStorage`; `.glb` parts are static files.

## 6. Folder structure (planned)

```
nikot-e-metro/
├── AGENTS.md  README.md
├── docs/                      SPEC, DATA_MODEL, ARCHITECTURE, API, DESIGN, TASKS
├── data/seed/                 lines.csv stations.csv station_lines.csv connections.csv interchanges.csv landmarks.csv
├── drizzle/                   generated migrations
├── scripts/seed.ts
├── public/
│   └── avatar/                (M11) parts/*.glb  LICENSES.md
└── src/
    ├── app/
    │   ├── layout.tsx  page.tsx              Home / Search
    │   ├── nearest/page.tsx                  Nearest Station Finder
    │   ├── journey/page.tsx                  Journey Planner result
    │   ├── map/page.tsx                      Network Map
    │   ├── stations/[id]/page.tsx            Station Details
    │   ├── avatar/page.tsx                   Avatar Builder (M11)
    │   └── api/
    │       ├── stations/nearest/route.ts
    │       ├── stations/[id]/route.ts
    │       ├── search/route.ts
    │       ├── journey/route.ts
    │       └── network/route.ts
    ├── components/                           UI components
    │   ├── three-d/                          (M10) three-d-layer.ts meshes.ts station-models.ts preview-train.ts ViewToggle.tsx JourneyPreviewControls.tsx
    │   └── avatar/                           (M11) AvatarBuilder.tsx AvatarPreview.tsx avatar-layer.ts avatar-sprite.ts PinFallback.tsx
    └── lib/
        ├── routing/                          PURE (+ *.test.ts)
        ├── walking/
        ├── db/                               schema.ts client.ts queries.ts graph.ts
        ├── validation/
        ├── three-d/                          (M10) timeline.ts fallback.ts (+ *.test.ts)
        ├── avatar/                           (M11) config.ts storage.ts code.ts alt-text.ts (+ *.test.ts)
        └── i18n/                             en.ts bn.ts
```

## 7. Configuration (env)

| Var | Purpose |
|---|---|
| `DATABASE_URL` | Neon connection string |
| `WALK_PROVIDER` | `osrm` (MVP, FOSSGIS) / `valhalla` (later) / `none` |
| `WALK_PROVIDER_URL` | Base URL of walking router (MVP: `https://routing.openstreetmap.de/routed-foot`) |
| `NEXT_PUBLIC_MAP_STYLE_LIGHT_URL` | MapLibre style URL: OpenFreeMap `liberty` (light) |
| `NEXT_PUBLIC_MAP_STYLE_DARK_URL` | OpenFreeMap `dark` (dark mode). Both swappable for MapTiler free tier |

## 8. Decisions

| Decision | Why |
|---|---|
| No PostGIS | Station count is small; Haversine in memory is simpler and testable |
| Graph cached in memory | Data changes only on deploy/seed |
| Language Toggle without i18n routing library | Two languages, plain dictionaries + `localStorage`/cookie |
| Stops as default weight | Per-segment times are not reliably published; time weight uses a labelled 120 s default |
| Routed durations from distance at 75 m/min | One walking speed for both modes; independent of router's profile speed |
| Service-area check in `src/lib/validation` | bbox lat 22.40–22.75, lon 88.20–88.55 (SPEC §8) |
| Avatar is client-only | No account, no server storage; keeps the no-personal-data rule (SPEC F11) |
| Avatar 3D code lazy-loaded | MVP pages stay light on low-end phones |
| One custom layer for all 3D | One WebGL context, one render loop, avoids GPU memory duplication |
| LineGeometry display-only | Routing correctness stays in verified Connections; geometry gaps only affect drawing |

## Offline (M9)

`public/sw.js` is an allowlist: the app shell (`/`, `/map`, `/about`, `/privacy`, `/offline`, visited `/stations/[id]` pages, hashed assets, the map worker) and `GET /api/network`. Nothing else is intercepted for storage, so Nearest, Walk, Journey and search never reach disk. Pages and data are network-first; hashed assets are cache-first. Offline, Station Details are rebuilt from the saved network (names, Lines, status), and the map draws over a plain background because tiles are not cached. The map library is saved once it has been loaded online. With signal but no data, requests hang: the worker serves the saved copy after 3 s, the map switches to the plain background if the base style has not arrived in 5 s, and Station Details give up after 5 s. Other client requests give up after 8 s; an in-app navigation that stalls for 8 s becomes a full page load, which serves the saved page or `/offline`. For 30 s after such a time-out, saved pages and data are served at once and unsaved pages give up after 3 s.
