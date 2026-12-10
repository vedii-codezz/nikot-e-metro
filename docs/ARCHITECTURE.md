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
| `src/lib/three-d` (M10) | Preview timeline, camera/fallback decisions, model registry (plain data) | `routing` (no React, no three) |
| `src/components/three-d` (M10) | 3D Metro View: shared MapLibre custom layer, Station Models, Preview Train, Station Card, 2D/3D toggle | `three`, `maplibre-gl`, `lib/three-d`, `lib/routing` |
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

- Provider: FOSSGIS OSRM foot instance `https://routing.openstreetmap.de/routed-foot`, within its usage policy (identify the app in `User-Agent`/`Referer`, low volume, cached). Self-hosted OSRM/Valhalla is a later task (swap via env).
- Timeout or any error → `estimated`. TODO (M5): confirm exact request path format against FOSSGIS docs.
- ⚠ TODO (M5 spike): confirm the demo server really serves a foot profile. If it only routes by car, switch `WALK_PROVIDER_URL` to a public OSRM foot instance (e.g. FOSSGIS `routing.openstreetmap.de/routed-foot`), subject to owner approval.
- Only first and last Walking Legs, and only for the top N candidate Stations, are routed: bounds external calls per request to ≤ 2N.
- In-memory LRU (per server instance) keyed by rounded coordinates to reduce calls. No external cache service. `shortcut:` cache is per instance and lost on cold start; upgrade only if the router's rate limit is hit.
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
| 3D Metro View assets (compressed) | ≤ ~1.5 MB (separate from avatar; ≤ ~1.8 MB if both load) |
| 3D JS chunk (three + R3F + drei, gzipped) | target < ~250 KB; TODO: measure in first M10 task |
| 2D MVP bundle | unchanged: 3D code never imported by 2D routes |

### Libraries

| Library | Why |
|---|---|
| `three` | 3D engine; draws Station Models, Preview Train and avatar inside MapLibre's own WebGL context via one custom layer |
| `three` `GLTFLoader` + `MeshoptDecoder` (part of three) | Loads compressed `.glb` models with no extra dependency |
| `@react-three/fiber` | Avatar Builder preview as React components (not used inside the map layer, which stays imperative three.js for control over the shared GL context) |
| `@react-three/drei` | Ready-made glTF loading and camera controls for the Avatar Builder preview |
| MapLibre `fill-extrusion` (already installed) | Building context from tile data; no 3D library needed |
| `@gltf-transform/cli` (dev only) | Compresses `.glb` files (meshopt, texture resize) to stay within the asset budgets |

### 3D Metro View on the map (M10)

| Concern | Approach |
|---|---|
| One WebGL context | A single MapLibre `CustomLayerInterface` (`three-d-layer`) owns one `THREE.WebGLRenderer` on the map's GL context; Station Models, Preview Train and avatar are objects in that one scene |
| Station Models | `InstancedMesh` per model type (generic, Interchange; structure variants later); `THREE.LOD` with 2–3 levels; hidden below zoom 15; pitch default 50°, clamped 45–60° in 3D |
| Picking | Raycast on tap/click → Station Card; same Station also selectable from a keyboard list |
| Line highlight | MapLibre `feature-state` on the Line layer (2D layer, no three.js) |
| Camera | `map.flyTo` with pitch; `map.jumpTo` when reduced motion is on |
| Buildings | MapLibre `fill-extrusion` from the tile `building` layer, only in 3D view; skipped if the tiles have no height data |
| Journey Preview | Pure timeline in `src/lib/three-d/timeline.ts`: ordered segments (walk / metro / Interchange) with geometry + illustrative duration; `t ∈ [0,1]` → position + heading via `pointAlong`/`bearingDeg`. Scrubbing sets `t` |
| Loading | Models fetched only when 3D view is first opened; cached by the browser |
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
│   ├── three-d/               (M10) models/*.glb  LICENSES.md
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
    │   ├── three-d/                          (M10) three-d-layer.ts station-models.ts preview-train.ts StationCard.tsx ViewToggle.tsx JourneyPreviewControls.tsx
    │   └── avatar/                           (M11) AvatarBuilder.tsx AvatarPreview.tsx avatar-layer.ts avatar-sprite.ts PinFallback.tsx
    └── lib/
        ├── routing/                          PURE (+ *.test.ts)
        ├── walking/
        ├── db/                               schema.ts client.ts queries.ts graph.ts
        ├── validation/
        ├── three-d/                          (M10) timeline.ts fallback.ts models.ts (+ *.test.ts)
        ├── avatar/                           (M11) config.ts storage.ts code.ts alt-text.ts (+ *.test.ts)
        └── i18n/                             en.ts bn.ts
```

## 7. Configuration (env)

| Var | Purpose |
|---|---|
| `DATABASE_URL` | Neon connection string |
| `WALK_PROVIDER` | `osrm` (MVP, FOSSGIS) / `valhalla` (later) / `none` |
| `WALK_PROVIDER_URL` | Base URL of walking router (MVP: `https://routing.openstreetmap.de/routed-foot`) |
| `NEXT_PUBLIC_MAP_STYLE_URL` | MapLibre style URL: OpenFreeMap `liberty` (light) |
| `NEXT_PUBLIC_MAP_STYLE_URL_DARK` | OpenFreeMap `dark` (dark mode). Both swappable for MapTiler free tier |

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
