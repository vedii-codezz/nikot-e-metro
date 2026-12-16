# TASKS: Nikot-e-Metro

Each task fits one sitting. Work top to bottom; algorithm tests come before UI. No fixed deadline: milestones run in order, no dates.
Names follow [SPEC.md](SPEC.md). MVP = M0–M7.

## M0 · Planning (now)

- [x] Draft README, SPEC, DATA_MODEL, ARCHITECTURE, API, DESIGN, TASKS, AGENTS
- [x] Answer open questions Q1–Q10 (see Decisions log)
- [ ] Answer remaining open questions that block M1–M2 (none currently)
- [ ] Freeze docs v1 (tag in git)

## M1 · Scaffold & tooling

- [x] `git init`, public GitHub repo, MIT `LICENSE`, `.gitignore`, `.env.example` (vars from ARCHITECTURE §7)
- [x] Scaffold Next.js (App Router, TypeScript strict, Tailwind, ESLint)
- [x] Monsoon Green colour tokens (DESIGN §2) as CSS variables + Tailwind theme, light + dark, page background
- [x] Add Vitest with one passing smoke test
- [x] ESLint `no-restricted-imports` rule for `src/lib/routing/**`
- [x] Fill commands in AGENTS.md
- [x] Connect repo to Vercel; deploy blank page
- [x] CI (GitHub Actions free): lint + typecheck + test on push

## M2 · Routing core (pure, tests first)

- [x] `types.ts`: Point, GraphNode, GraphEdge, Graph, Leg, Journey
- [x] `config.ts`: decided constants from SPEC §8 (hop 120 s, penalty 300 s / 3 stops, 75 m/min, detour 1.3, walk-only 1 km, bbox)
- [x] `haversine.ts` + tests against reference distances
- [x] `nearest.ts` + tests (ties, limit, empty list)
- [x] Fixture graphs in `src/lib/routing/fixtures/` (fictional stations: linear, branch, two-line with Interchange, disconnected)
- [x] `graph.ts` `buildGraph` + tests (excludes unverified/non-operational rows)
- [x] `dijkstra.ts` with binary heap + tests (stops and time weights, Interchange penalty, multi-source/target, no route)
- [x] Ride time + `rideTimeQuality` tests (all verified → `verified`; any default → `approximate`)
- [x] `journey.ts` `assembleJourney` + tests (merges Metro Legs, direction, Interchange legs)
- [x] Virtual origin/destination nodes with Walking Leg weights + tests

## M3 · Data

Owner-approved plan (sources: OSM via Overpass + MRK website; verified = both agree + owner sign-off).

- [x] Drizzle schema per DATA_MODEL §3; generate first migration
- [x] Apply migrations to Neon (tables only, no data); Neon project created by owner
- [x] Write `data/seed/README.md` with ODbL + MRK source attribution (+ `data/sources/README.md`)
- [x] CSV reader/writer for `data/seed` + tests
- [x] `scripts/fetch-osm.ts`: Overpass snapshot of stations, entrances, subway route relations → `data/sources/osm/`
- [x] MRK facts per Line → `data/sources/mrk/` (URL, fetch date, page hash per record)
- [x] `scripts/generate-seed.ts`: sources → `data/seed/*.csv` + `docs/DATA_REVIEW.md`; matching rules tested on fictional snapshots
- [x] Data integrity tests on the generated seed (DATA_MODEL §4) incl. `buildGraph` on real seed
- [x] Owner spot-check: conflict table + 10 sample stations (approved 2026-12-11)
- [x] `scripts/seed.ts` with Zod row validation; rejects verified rows without source / verified_at; one transaction
- [x] Spike: `pg_trgm` quality for Bengali search; record result (DATA_MODEL §3, "Indexes and search")
- [x] Landmarks: Overpass candidates in 5 categories → owner picks ~50 → `landmarks.csv` → seed (53 rows; Bengali names TODO for 12 in DATA_REVIEW)

## M4 · API (Route Handlers)

- [x] `src/lib/validation` Zod schemas from API.md + tests (incl. service-area bbox)
- [x] Error helper (shape + codes from API.md)
- [x] `loadGraph()` with in-memory cache
- [x] `POST /api/stations/nearest` (was GET until M6: the location must not be in a URL) + tests
- [x] `GET /api/search` + tests
- [x] `POST /api/journey` (estimated walking) + tests
- [x] `GET /api/stations/[id]` + tests
- [x] `GET /api/network` GeoJSON + cache headers

## M5 · Walking Legs (routed + fallback)

- [x] Read FOSSGIS usage policy; set identifying `User-Agent` (app name + repo URL); confirm request path format
- [x] `getWalkingLeg` with timeout, `mode` field, Haversine × 1.3 fallback + tests with mocked fetch (success, timeout, 429, 5xx)
- [x] In-memory LRU for walking results
- [x] Walking service: one routed call at a time, max 1 per second, 2500 ms budget per request, 60 s outage breaker (FOSSGIS terms, ARCHITECTURE §4) + tests
- [x] Wire into nearest + journey; `walkingFallback` flag; test with provider disabled
- [x] Interchange leg `walkQuality: "verified" | "approximate"` (approximate when `walkDistanceM` is null, e.g. Esplanade); API.md + tests

## M6 · UI core

- [x] i18n dictionaries `en.ts`, `bn.ts` + Language Toggle (persist on device)
- [x] Fonts (Noto Sans + Noto Sans Bengali) from DESIGN §3 (colour tokens done in M1)
- [x] Layout + bottom nav + footer/about with the repo issues URL as contact and the OSM/ODbL, MRK and FOSSGIS attributions (no email)
- [x] Home / Search screen with Landmark Search suggestions (show the top 5 results only)
- [x] Geolocation hook with denied/unavailable states
- [x] Nearest Stations screen (list first, mini map later)
- [x] Journey Result screen (legs, labels `estimated`/`routed`, ride time with `approximate` label, walk-only suggestion)
- [x] Station Details screen
- [x] Empty, loading and error states for each screen + accessibility-only Lighthouse gate on the 4 screens, EN and BN (`npm run a11y` against a running server; 2026-12-11: all 100, target ≥ 95)

## M7 · Network Map + MVP release

- [x] Station Details: Interchange response names the other Station
- [x] Home reads a preset start (`?from=station:<id>|…`); "Plan from here" on Station Details
- [x] Swap button on Home, shown only when From and To are both places (not "My location")
- [x] OpenFreeMap styles via env `NEXT_PUBLIC_MAP_STYLE_LIGHT_URL` / `NEXT_PUBLIC_MAP_STYLE_DARK_URL` (`liberty` / `dark`)
- [x] MapLibre component (client-only, lazy) with attribution
- [x] Render `/api/network` Lines + Stations; Yellow Line casing (light), all-Line casing (dark)
- [x] "Show planned" toggle, dashed/faded styling
- [x] Station tap → Station Details sheet
- [x] List view alternative
- [x] Mini map on Nearest Stations and Journey Result
- [x] Map in the bottom nav + `/map` page
- [x] Accessibility pass (axe + keyboard, EN and BN, light and dark) and TalkBack checklist in `docs/A11Y-TALKBACK.md` (owner runs it)
- [x] Lighthouse mobile performance run (`npm run perf`): DevTools "Fast 4G" + 4× CPU, < 2 s (SPEC §8). 2026-12-11 local `next start`: LCP 247–340 ms, content on screen 0.4–1.2 s on all 5 screens; TBT 3.7–5.6 s on map screens is software WebGL in headless Chrome, to confirm on a real phone. **Push after this task for a phone preview.**
- [x] About page: OSM/ODbL, OpenFreeMap, MRK, FOSSGIS attribution + issues URL (`/about`, linked from the footer)
- [x] Favicon: SVG + 32 px PNG + favicon.ico in Monsoon Green (`src/app/icon.*`)
- [x] Footer bottom padding: nav is fixed, footer keeps `pb-24`, so the nav never covers the last line (checked at 360×640, EN and BN)
- [x] Stations ordered along each Line (API `lines[].stationIds`, found by walking Connections from a terminus; list view shows running order)
- [x] Progressive walking: estimated list at once, each walk upgraded to routed as it arrives (Nearest and Journey; `POST /api/walk`)
- [ ] Revisit MRK terms of use before public launch (DRAFT notes written; owner review pending; draft notes in `docs/MRK-TERMS-NOTES.md` for the owner)
- [ ] MVP deploy on Vercel (**ask the owner before the production deploy**)

## M8 · Advanced routing (post-MVP)

Plan (owner approved the milestone; order matters):
- [x] 1. `optimize` objectives in `src/lib/routing` (`fewest_interchanges`, `least_walking`; `fewest_stops` unchanged) + fixture tests
- [x] 2. `pareto.ts` Multi-Label Pareto Dijkstra over (stops, Interchanges, walking time) + tests (no dominated output, label cap, includes the default optimum)
- [x] 3. `planJourneys` in `plan.ts`: up to 3 distinct Journeys (the `optimize` optimum first, then fewest Interchanges, least walking, fastest) + tests
- [x] 4. `POST /api/journey`: accept the three `optimize` values and `alternatives: true`; alternatives reuse the same Walking Legs already fetched (no extra routing calls); docs/API.md
- [x] 5. "Other options" UI on Journey Result (labelled, keyboard and screen-reader friendly, EN + BN); only the selected option's walks are upgraded to routed; every option has a worded label
- [x] 6. "Fastest" option using the `time` weight, labelled approximate unless every Connection time is verified
- [ ] `astar.ts` + tests: **deferred**, needs station coordinates in the Graph and the network has ~100 nodes, so Dijkstra is already instant; ask the owner before building

## M9 · Polish

- [ ] Self-hosted OSRM or Valhalla (swap via env)
- [x] PWA / offline mode: app shell and `/api/network` only (`public/sw.js`)
- [ ] Fares (only from a verified MRK source)
- [x] Transitions (reduced-motion aware): done with CSS transitions on sheet open and option switch; Framer Motion skipped (owner, 2026-12-12)
- [x] Shareable Journey URL (query params only, no storage): Share button on Journey Result
- [x] Privacy note page (location not stored): `/privacy`, linked from the footer

## M10 · 3D Metro View (post-MVP, after M9, before M11)

Logic and tests first:
- [x] Install `three` (R3F/drei wait for M11; `@gltf-transform/cli` skipped, owner 2026-12-12); 3D chunk 142 KB gzipped vs < ~250 KB target
- [x] Drizzle: `line_geometries` + migration (`drizzle/0002`; `station_entrances` exists since M3); owner ran `db:migrate` and the seed (2026-12-13)
- [x] Collect LineGeometry from OSM per Line, cite refs: `data/seed/line_geometries.csv` (all 5 Lines; loading it needs the `line_geometries` table)
- [x] Collect StationEntrances (optional, verified only): `subway_entrance` within 300 m, OSM ids recorded (203 kept)
- [x] `src/lib/routing/bearing.ts`: `bearingDeg`, `pointAlong` + tests
- [x] `src/lib/routing/slice-line.ts` + tests (forward, reverse, branch, missing geometry → straight); snap distance 50 m
- [x] API: Metro Leg `geometry` + `geometrySource`; Station Details `entrances[]` (shipped in M3, tested); network geometry + tests
- [x] `src/lib/three-d/timeline.ts`: Journey → preview segments, `t` → position/heading + tests (Interchanges, scrub to any `t`, capped at 20 s, one scale for walk + train, `estimated` legs skipped); 1.5 s per km, 6–20 s
- [x] `src/lib/three-d/fallback.ts`: WebGL / fps / reduced-motion decision + tests

Assets:
- [x] Generic Station Model, Interchange Model, Preview Train: low-poly meshes built in three.js, Monsoon Green and Line colours, LOD levels; no external models (owner, 2026-12-12)
- [x] Size test: 3D JS chunk < ~250 KB gzipped (fails CI): 142 KB; repoint its entry at `three-d-layer.ts` when written

UI:
- [x] Station Card component (2D first, from Station Details data): it is the existing `StationSheet` + `StationDetails`, the same card in 2D and 3D (see Q38)
- [x] 2D/3D ViewToggle + map pitch, lazy-load 3D chunk
- [x] `three-d-layer` custom layer with instanced Station Models + LOD, zoom ≥ 15, pitch 50° (45–60°); detail level by zoom; Line-colour bands, platform position and track bearing added 2026-12-13 (the Interchange Model's text ring followed with Journey Preview)
- [x] Tap picking → Station Card; keyboard Station list (the existing List view)
- [x] Line highlight (`feature-state`) + camera fly-to / jump (legend Lines are the keyboard path)
- [x] Check OpenFreeMap tiles for building heights; if present, `fill-extrusion` in 3D view, else skip: tiles have `render_height`; `liberty` already extrudes it, `dark` did not, so the 3D view adds that layer; both at 60 % (Q42)
- [x] Journey Preview: Preview Train, play/pause/scrub, "not live" banner, step text; Interchange Model text ring
- [x] Moving 2D pin on `routed` walking legs in preview (Avatar Walker hook in M11)
- [x] Auto-fallback to 2D + notice; manual 3D toggle (Q43)
- [x] EN/BN strings; check "যাত্রার প্রিভিউ – লাইভ নয়" renders correctly in Noto Sans Bengali in the browser (not the terminal)
- [x] Accessibility pass (keyboard, screen reader, reduced motion, dark mode); not yet tried with a real screen reader
- [x] Performance pass on the reference device class (SPEC §8): DevTools 4× CPU + Fast 4G, and a real ~₹8–10k Android if available: passed on one real Android phone only (owner, 2026-12-13); the DevTools throttled run was not done
- [x] Entrance-to-platform dashed connectors: `entranceLinks` in `/api/network`, drawn in the 3D view (owner, 2026-12-13)

## M11 · Avatar Builder (after M10)

- [x] Fill avatar preset hex values and names in DESIGN (skin tones, outfits, hair); approved (Q45)
- [x] `src/lib/avatar/config.ts`: AvatarConfig Zod schema, preset id lists, defaults + tests
- [x] `storage.ts`: load/save/delete, corrupt data → null + tests
- [x] `code.ts`: Avatar Code export/import + tests (round-trip, tampered, oversize, unknown version)
- [x] `alt-text.ts`: EN/BN description from AvatarConfig + tests
- [x] Plain three.js (nothing needed them); install `@react-three/fiber` / `@react-three/drei` only if something needs them (Q44)
- [x] Avatar parts built in code with three.js, like the Station Models: no Blender, no `.glb` (Q44)
- [x] Size test: no avatar asset files, so the avatar meshes count in the 3D JS chunk test (Q44)
- [x] Capability check hook: 3D → sprite (< 30 fps / 2 s) → Pin Fallback (< 20 fps, no WebGL, reduced motion)
- [x] Pin Fallback component (also used in MVP maps if not already): on the maps it is the `overlay-you` circle (now with its accuracy circle); `avatar/pin-fallback.tsx` is the same dot outside a map
- [x] `/avatar` page: three.js preview (lazy), radiogroups, rotate buttons, Save / Skip / Reset
- [ ] EN/BN strings for builder, alt text, errors
- [ ] Export / import code UI with error states
- [ ] Avatar Marker in the shared `three-d-layer`
- [ ] Avatar Walker driven by the Journey Preview timeline
- [ ] Sprite mode for low-end devices
- [ ] Avatar Walker on `routed` legs: distance-scaled, ≤ ~6 s, plays once, pause + replay
- [ ] One-time dismissible card after first Journey Result + Settings entry
- [ ] Bundle check: three.js absent from 2D routes' initial JS
- [ ] Accessibility pass (keyboard-only build, screen reader, reduced motion, dark mode)

## Backlog (later, needs verified data first)

- [ ] Collect verified `stations.structure` (MRK / OSM tags)
- [ ] Underground / elevated / at-grade Station Model variants (procedural; the 3D chunk stays under 250 KB)
- [ ] Walking routes to the nearest verified StationEntrance instead of the main entrance (routing + tests)

## Decisions log (resolved questions)

| # | Decision | Recorded in |
|---|---|---|
| Q1 | No fixed deadline; milestones in order, no dates | README |
| Q2 | MRK official site/maps for names, codes, Interchanges, colours; OSM (ODbL) for coordinates; BN names from signage/MRK; one source per row | DATA_MODEL §1, §4 |
| Q3 | Superseded by Q11 | – |
| Q4 | OpenFreeMap; style URL in env, swappable for MapTiler free tier | ARCHITECTURE §7, DESIGN §6 |
| Q5 | Interchange penalty 300 s / 3 stops; walk-only suggestion < 1 km | SPEC §8 |
| Q6 | 4.5 km/h (75 m/min); 1.3 × detour for `estimated` | SPEC §8 |
| Q7 | bbox lat 22.40–22.75, lon 88.20–88.55 | SPEC §8, API |
| Q8 | Dark mode in MVP (system setting); PWA/offline and fares later | SPEC §6, DESIGN §2 |
| Q9 | 120 s per hop default labelled `approximate`; verified times override | SPEC F7, DATA_MODEL |
| Q10 | Public GitHub, MIT code licence, data keeps ODbL/source attribution | README, DATA_MODEL §4 |
| Q11 | Walking router: FOSSGIS `routed-foot` (OSRM), usage policy respected, Haversine fallback | ARCHITECTURE §4, API |
| Q12 | 2500 ms timeout; timeout/error → `estimated` | ARCHITECTURE §4, API |
| Q13 | MRK names/codes as factual data with attribution; our own colour values; revisit terms before launch (M7 task) | DATA_MODEL §1, §4 |
| Q14 | OpenFreeMap `liberty` (light), `dark` (dark) | DESIGN §6, ARCHITECTURE §7 |
| Q15 | Station `lat`/`lon` = main entrance; optional platform centre fields | DATA_MODEL §3 |
| Q16 | ~50 Landmarks; 5 categories (enum) | DATA_MODEL §3 |
| Q17 | < 2 s on 4G; Lighthouse accessibility ≥ 95 | SPEC §7 |
| Q18 | Noto Sans Bengali | DESIGN §3 |
| Q19 | Asset budgets = models/textures only (avatar ~300 KB, 3D view ~1.5 MB); separate 3D JS chunk target < ~250 KB gz; 3D view asset budget superseded 2026-12-12 (Q37) | SPEC AV9, ARCHITECTURE §5a; avatar asset budget superseded (Q44) |
| Q20 | Self-made Blender parts; CC0 Kenney/Quaternius as starting point; licence per asset | SPEC AV10, DATA_MODEL §6; superseded (Q44) |
| Q21 | 4 per part, 6 skin tones, 8 outfit colours; hex chosen (Q45) | SPEC AV1, DESIGN §5 |
| Q22 | Sprite < 30 fps / 2 s; pin < 20 fps, no WebGL, or reduced motion | SPEC AV8 |
| Q23 | Distance-scaled, capped ~6 s, plays once, replay button | SPEC AV7, DESIGN §6 |
| Q24 | Order: M8 → M9 → M10 3D Metro View → M11 Avatar Builder | TASKS |
| Q25 | Walker on `routed` legs only | SPEC AV7 |
| Q26 | Settings + one-time card after first Journey Result | SPEC AV13 |
| – | Agreed: 75 m/min for both modes; penalty affects route choice only; dark-mode light outline; own line colours | SPEC §8–9, DESIGN §2 |
| – | New 3D deps approved; sizes confirmed in first M10 task | AGENTS, TASKS M10 |
| Q27 | 3D Metro View defined: Station Models, Station Card, Journey Preview, 2D default/fallback | SPEC §11 TD1–TD14 |
| Q28 | Separate budgets: 3D Metro View ~1.5 MB + avatar ~300 KB (≤ ~1.8 MB), both lazy; 3D view asset budget superseded 2026-12-12 (Q37) | SPEC TD12, ARCHITECTURE §5a; avatar asset budget superseded (Q44) |
| Q29 | Generic Station Model + Interchange Model; structure variants in Backlog | SPEC TD3, TASKS Backlog |
| Q30 | Preview scaled to route length, ≤ ~20 s, one scale for walk + train | SPEC §8, TD9 |
| Q31 | Moving 2D pin on `routed` walks before M11; no animation on `estimated` | SPEC TD7 |
| Q32 | Nearest-entrance walking: later, after entrance data verified | TASKS Backlog |
| Q33 | 3D from zoom 15; pitch default 50°, range 45–60° | SPEC §8, TD2 |
| Q34 | BN label approved; render check in browser with Noto Sans Bengali | SPEC TD8, TASKS M10 |
| Q35 | Reference: ~₹8–10k Android, 4 GB RAM; DevTools 4× CPU + Fast 4G | SPEC §8 |
| Q36 | Line geometry snap distance 50 m; preview 1.5 s per km, clamped to 6–20 s | SPEC §8 |
| Q37 | 3D Metro View uses procedural meshes and no model files; its only budget is a 3D JS chunk < 250 KB gzipped; `@gltf-transform/cli` skipped for M10 | SPEC TD12–TD13, ARCHITECTURE §5a |
| Q38 | The Station Card is the existing `StationSheet` + `StationDetails`; no `three-d/StationCard.tsx` (owner, 2026-12-13) | TASKS M10 |
| Q39 | Station Model detail level by map zoom 15 / 16 / 17, not `THREE.LOD` (owner, 2026-12-13) | ARCHITECTURE §5a |
| Q40 | Station Models stand at the platform point; the 2D circle stays at `lat`/`lon` (owner, 2026-12-13) | SPEC TD2 |
| Q41 | Toggle labels are "2D" / "3D" in both languages (owner, 2026-12-13) | i18n test |
| Q42 | Keep the dark-style building layer; 3D building opacity 60 % in light and dark (owner, 2026-12-13) | DESIGN §6, TASKS M10 |
| Q43 | Pressing 3D is a manual switch: with reduced motion it opens without camera motion and falls back at most once if slow; screens that open 3D by themselves start in 2D under reduced motion (owner, 2026-12-13) | TASKS M10 |
| Q44 | Avatar parts are built in code with three.js (no Blender, no `.glb`); plain three.js rather than R3F/drei unless something needs them; supersedes Q20 (owner, 2026-12-13) | TASKS M11 |
| Q45 | Avatar presets approved: outfits differ in lightness and hue; BN Teal সবুজ-নীল, Tall উঁচু (owner, 2026-12-13) | DESIGN §5 |
| Q46 | A corrupt saved avatar: tell the user once, then delete it. BN alt text: "খোঁপা বাঁধা" (not "খোঁপা করা"); the other words approved (owner, 2026-12-16) | DATA_MODEL §6 |
| – | Building heights: check in M10; skip extrusions if missing, no new data source | SPEC TD6 |

## Open questions (single list for the project)

| # | Question |
|---|---|
| Q47 | SPEC AV8 gives no time window for "< 20 fps" (sprite → Pin Fallback). The code reuses the 2 s of the 30 fps step: keep? |

New questions get the next number (Q48).
