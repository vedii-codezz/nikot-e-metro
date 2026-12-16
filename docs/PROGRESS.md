# PROGRESS (resume notes)

## M10 (branch `m10`, not merged; 2026-12-12)
Done: tasks 1–11 of the M10 list (all "logic and tests first" and "assets"). Stopped before the UI tasks (owner).
- Logic: `bearing.ts`, `slice-line.ts`, `three-d/timeline.ts` (1.5 s per km, 6–20 s), `three-d/fallback.ts`.
- Data: LineGeometry for all 5 Lines; entrances limited to 300 m (203, all verified).
- DB/API: `line_geometries` (`drizzle/0002`), seed loading; Journey and network follow verified geometry (snap 50 m).
- Assets: procedural Station, Interchange and Preview Train meshes; 3D chunk 142 KB gzipped, checked in CI.
- Offline fallback fix is also on `main` (cherry-picked, deployed).

2026-12-13: owner ran migrate and seed; Gitanjali and Masterda Surya Sen entrances and `/api/network` geometry checked (53/53 Connections follow the track).
Done since: entrance connectors, tasks 12–15 (Station Card, ViewToggle, `three-d-layer`, picking). Checked in desktop Chromium, not on a phone.
Then: models at the platform point, turned to the track, with Line-colour bands, drawn in front of basemap buildings; "2D / 3D" in both languages; Blue southern curve checked (real track, DATA_REVIEW).
Gaps: OpenFreeMap `liberty` already draws 3D buildings once pitched (look at this in the building-heights task).
2026-12-13 (later): task order 5, 1, 2, 3, 4, then stop before 6–8 (owner). Models stay drawn in front of buildings for now.
- 5 done: frame-rate watch and `use-view-mode` (slow → 2D once, with notice; see Q43).
- 1 done: tap/hover or legend button highlights a Line; choosing a Station flies to its platform at zoom 16 (jumps without camera motion) with a halo.
- 2 done: light style already extrudes buildings; added a 40 % extrusion for the dark style only (3D view).
- 3 done: "Preview in 3D" on the Journey screen (`three-d/journey-preview.tsx`); train enlarged when zoomed out; Interchange ring. The Bengali banner was not yet checked in a browser (task 6).
- 4 done: walking pin (Pin Fallback style) on `routed` walks in 2D and 3D; `estimated` walks never move.
Stopped here (owner): 6–8 not started.

## M9 (merged to main 2026-12-12)
Done: BN "সবচেয়ে কম লাইন বদল"; Share button (query params only, the selected option is not in the link); `/privacy` note; CSS transitions under `motion-safe:` (Framer Motion skipped); PWA (`public/sw.js`, see ARCHITECTURE "Offline"). M10/M11 "Accessibility pass" unticked (ticked by mistake in `33695bd`). Skipped by the owner: self-hosted walking router, fares.
Checked: offline in headless Chromium against a local production build with the server stopped (map, station sheet, unvisited station page, offline page, language switch; cache listed, no location-bearing entries). Local database host did not resolve, so `/api/network` was served from production's public response. Not checked: a real phone, install prompt.
Offline limits: no basemap; the map needs one online load first; a new deploy is picked up on the next online visit.
Owner review fixes: About and the privacy note now share one location sentence (walking routes are dropped from memory after 1 h); Framer Motion removed from AGENTS.md and README; with signal but no data the saved network still draws (checked in headless Chromium with a server and tile host that never answer).
Later the same day: BN "ইন্টারচেঞ্জ স্টেশন" and "সাংকেতিক রূপ"; client requests and in-app navigation now give up after 8 s. In headless Chromium against a server that never answers, each tap resolved in 11–16 s.
Next: owner's OK to start M10.

## M8 (merged to main 2026-12-12, `76e0acb`)
Plan is in docs/TASKS.md (M8). Done: task 1 (optimize objectives in routing), task 2 (`pareto.ts`, `paretoPaths`). task 3 (`planJourneys` returns up to 3 `JourneyOption { journey, best[] }`). task 4 (`POST /api/journey`: optimize values + `alternatives`, `journeys[].best`). task 5 (Other options UI: radio group, labelled by `best`, only the shown option is upgraded to routed). task 6 (Fastest: time-weight candidate, tagged `fastest` on displayed rideTimeS, labelled Approximate unless verified). Checked: real data gives up to 3 options between points (e.g. 5 stops/0 changes/3.7 km walk vs 9/1/3.0 km); Lighthouse accessibility 100 on all screens EN+BN after the change. All M8 tasks done except deferred `astar.ts`. Owner tested the m8 preview, then asked for worded option labels: an option that wins nothing is named by what it improves on the first one ("Fewer changes · Less walking"), else "Balanced"; never a number, and a second "Balanced" is named by its difference ("More stops · More walking").

After the merge: CI green, Vercel deploy succeeded, production serves the new labels, `POST /api/journey` on a fixed test point returned `x-walking: routed-enabled`.

Next: answer the open questions below.

## M7 (merged)
Rules: one commit per task, lint/typecheck/tests green, push after each commit.

## Production walking check (2026-12-12)
`x-walking: routed-enabled`. Nearest returned `routed` for all 3 Stations. Timing: cached point 0.9 s; fresh point 4.5–5.3 s (3 router calls one second apart, FOSSGIS policy). SPEC acceptance says Nearest < 2 s on 4G, so a fresh routed Nearest misses it.

## Done
- About page (`/about`, EN+BN, footer link) — tests, lint, typecheck green
- Favicon (icon.svg, icon.png 32 px, favicon.ico; served and linked, verified locally)
- Footer padding + fixed nav (measured: last footer link clear of the nav at scroll end, 360×640, EN/BN)
- Stations ordered along each Line: `orderAlongLine` (pure, tested) + `lines[].stationIds` in /api/network + ordered list view; checked on real data (Blue 26 stations Dakshineshwar → … ; Green, Purple, Yellow, Orange also contiguous)
- Progressive walking: Nearest and Journey ask for `walk: "estimated"` (instant), then upgrade each Walking Leg via `POST /api/walk`, one at a time (server keeps FOSSGIS at 1 req/s); polite sr-only live region, no layout shift; fallback notice if a leg falls back
- Lighthouse accessibility re-run (local production build): 100 on Home, Nearest, Journey, Station, Map in EN and BN (Bengali Journey was 96)

- `POST /api/walk` rate limit: 10/min per caller, sliding window, in memory, IP hashed with a per-process salt, never logged (429 RATE_LIMITED + Retry-After)
- m7-finish merged to main (beee62a) and deployed; production check: `x-walking: routed-enabled`, one `/api/walk` call returned `routed`, /about and /favicon.ico 200

## Next
Nothing queued. Waiting on the owner: MRK terms review, TalkBack run, mini-map check on a phone.

## Open questions
- M8: `astar.ts` deferred (see TASKS). Build it anyway? Needs station coordinates in the Graph; no speed need today.
- M8: `fastest` is a returned tag, not an `optimize` value (API enum unchanged). Add `optimize: fastest`?
- Resolved: fresh routed Nearest was ~4.5 s; now the estimated list shows at once and walks upgrade one by one (owner's decision, 2026-12-12). Not measured on production yet.
- MRK terms review is still the owner's (docs/MRK-TERMS-NOTES.md). The About page keeps the "independent project, not run by Metro Railway Kolkata" sentence (owner confirmed).
- Mini map on the owner's phone: owner will report.
- Q42, Q43 answered: 3D buildings 60 % opacity in both styles (the style's own layer too, so also on the flat map).
- 6 done: BN banner checked in Chromium, light and dark: exact text, conjuncts correct, drawn with Noto Sans Bengali (no system fallback). "আবার শুরু" (owner).
- `/journey` no longer raises the URL-data insight (`instant = false`); `/nearest` got the same line later (owner).
- 7 done: fallback notices announced on both screens; slider steps 1 %; MapLibre zoom buttons 44 px with our focus ring, attribution readable in dark mode; axe tests for the 3D map and the preview; Lighthouse 100 on the five screens, EN and BN. Not done: no run with a real screen reader; MapLibre's control names now follow the language (BN wording awaits the owner).
Stopped before 8 (performance pass, owner).
- 8 done: owner tested on a real Android phone: 3D view and "Preview in 3D" smooth, no fallback to 2D. One phone only (model and price class not recorded); no DevTools 4× CPU + Fast 4G run, no frame-rate figures.

## M11 · Avatar Builder (branch `m11`)
- 2026-12-13: preset ids, EN/BN names and colours proposed in DESIGN §5; awaiting the owner. Tasks 2–5 start after approval. Q44: parts built in code, plain three.js.
- 1 approved (Q45): final outfit colours and BN names in DESIGN §5; SPEC, DATA_MODEL, ARCHITECTURE and AGENTS updated to Q44.
- 2 done: `lib/avatar/config.ts` (preset ids, strict schema, default).
- 3 done: `lib/avatar/storage.ts` (load reports corrupt data; save, delete, skip flag; never throws).
- 4 done: `lib/avatar/code.ts`; longest valid code 224 characters, limit 300 (DATA_MODEL).
- 5 done: `lib/avatar/alt-text.ts`, words in `en.ts`/`bn.ts`; BN template words (অবতার, গড়ন, পোশাক, চুল, ত্বকের) approved; "খোঁপা করা" → "খোঁপা বাঁধা" (owner, 2026-12-16). Q46: tell once, then delete the corrupt value.
Stopped after task 5 (owner).
- 9 done: `lib/avatar/capability.ts` (3d / sprite / pin) and `components/avatar/use-marker-mode.ts`; `watchFrames` takes a frame-rate floor. Nothing draws the avatar on a map yet. Q47: time window of the 20 fps step.
- 10 done: the maps already drew the Pin Fallback; added its 15 % accuracy circle (the fix's accuracy stays in component state, never sent) and `avatar/pin-fallback.tsx`. Not yet seen on a real device.
- 6, 7 done: `components/avatar/avatar-meshes.ts` (one merged mesh per AvatarConfig, colours checked against DESIGN §5); plain `three`, no R3F. Trousers, bag and umbrella colours and the body proportions are not in DESIGN: owner to look at them on `/avatar`.
- 8 done: the size test builds the avatar meshes into the 3D chunk: 146 KB gzipped (< 250 KB).
- 11 done: `/avatar` (lazy builder and preview, native radio groups, rotate, Save / Skip / Reset, corrupt-avatar notice, privacy line). Checked in headless Chromium, EN light and BN dark, 360 px; preview has a light backdrop in both schemes. Reached by URL only until the entry-point task. Not on this page yet: export/import, "Use simple pin", Delete avatar. New BN strings await the owner. Not tried on a phone or with a screen reader.
- 12 done: Avatar Code error messages added (shown by the export / import task); all builder, alt text and error strings are in EN and BN. New BN wording awaits the owner.
Stopped after task 12 (owner). Not merged.
