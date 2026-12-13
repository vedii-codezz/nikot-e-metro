# SPEC: Nikot-e-Metro

Source of truth for scope and vocabulary. Other docs reuse these terms verbatim.

## 1. Problem

Metro apps assume you already know your station. Nikot-e-Metro starts from where you actually are (or a landmark you name) and gives the complete journey: walk to a station, ride, change lines, walk to the destination.

## 2. Users

Daily commuters · students · working professionals · tourists · new residents · occasional riders. Must work one-handed on a phone, in English or Bengali, with no sign-up.

## 3. Vocabulary

### Features

| Feature | Definition | MVP |
|---|---|---|
| Nearest Station Finder | Ranks Stations by distance from a Point; shows Walking Leg to each | Yes |
| Landmark Search | Bilingual, typo-tolerant search over Stations and Landmarks, returns a Point | Yes |
| Journey Planner | Builds a Journey between two Points or Stations | Yes |
| Network Map | MapLibre map of Lines, Stations, Interchanges | Yes |
| Station Details | Lines, Interchanges and nearby Landmarks for one Station | Yes |
| Language Toggle | Switches UI text and place names EN ⇄ BN; remembered on device | Yes |
| Alternative Journeys | Up to 3 Pareto-optimal Journeys (stops / Interchanges / walking) | No (M8) |
| 3D Metro View | Optional pitched 3D map: Station Models, Station Card, Journey Preview with a Preview Train (§11) | No (M10) |
| Avatar Builder | Optional stylised 3D avatar from preset parts, shown on maps as Avatar Marker / Avatar Walker (§11) | No (M11) |

### Entities (stored, see DATA_MODEL.md)

| Entity | Definition |
|---|---|
| Line | A metro line (e.g. Blue Line), with colour and status |
| Station | A physical station with EN/BN names and coordinates |
| StationLine | A Station's membership and order on one Line |
| Connection | A direct ride between two adjacent Stations on one Line |
| Interchange | A transfer between Lines, within one Station or between two linked Stations |
| Landmark | A named place (EN/BN) used as a search target |
| LineGeometry | The track path of a Line as a polyline (one or more parts for branches), from OSM. Used for drawing and Journey Preview, never for routing |
| StationEntrance | An optional extra entrance of a Station (EN/BN name, coordinates) |

### Computed terms (never stored)

| Term | Definition |
|---|---|
| Point | `{ lat, lon }` in WGS84 |
| Journey | Ordered list of Legs from origin to destination |
| Leg | Either a Walking Leg or a Metro Leg |
| Walking Leg | Walk between a Point and a Station; `estimated` or `routed` |
| Metro Leg | Consecutive Connections on one Line |
| estimated | Walking distance from Haversine (straight line). Always labelled |
| Station Card | Station Details shown as a card on the map (2D or 3D), with "Plan from here" / "Plan to here" |
| Station Model | Generic low-poly 3D model drawn at a Station's coordinates in the 3D Metro View; Interchange stations use a distinct Interchange Model |
| Journey Preview | Play/pause/scrub animation of a Journey Result in the 3D Metro View. Illustrative only, labelled "Journey preview – not live" |
| Preview Train | Stylised train in the Line colour that moves along LineGeometry during a Journey Preview. Never represents a real train |
| routed | Walking distance from OSRM foot routing (FOSSGIS `routed-foot`) along real paths |
| approximate | Ride time from the default 2 min per hop, used where no verified segment time exists. Always labelled |

### Client-side terms (device only, never sent to the server; see DATA_MODEL §6)

| Term | Definition |
|---|---|
| AvatarConfig | Small JSON of preset ids describing one avatar, stored in `localStorage` |
| Avatar Marker | The avatar used as the "You are here" marker on any map |
| Avatar Walker | The avatar animated along the first/last Walking Leg on Journey Result, facing the route heading |
| Pin Fallback | The 2D pin shown instead of the avatar (no avatar, reduced motion, slow/no WebGL, or user choice) |
| Avatar Code | Text string encoding an AvatarConfig for export/import |

## 4. Functional requirements

| ID | Feature | Requirement |
|---|---|---|
| F1 | Nearest Station Finder | Use browser geolocation (with permission) or a Point from Landmark Search / map tap |
| F2 | Nearest Station Finder | Return top N (default 3) Stations by Haversine; then add routed walking where available |
| F3 | Landmark Search | Match EN, BN and aliases; Station and Landmark results distinguished |
| F4 | Journey Planner | Origin/destination may each be a Point, a Station or a Landmark |
| F5 | Journey Planner | Route only over Connections and Interchanges with `status = operational` and `verified = true` |
| F6 | Journey Planner | Show stops count, Interchanges, Line colours, walking distance with `estimated`/`routed` label |
| F7 | Journey Planner | Show ride time per Metro Leg and total. Each Connection uses its verified time if present, else the default 2 min per hop; any default used → label the time `approximate` |
| F8 | Journey Planner | If origin-to-destination straight-line distance is < 1 km, suggest walking only (still offer the metro Journey) |
| F9 | Network Map | Show Lines in official-style colours; planned/under-construction Lines hidden by default, toggle to show, visually distinct |
| F10 | Language Toggle | All UI strings and all Station/Line/Landmark names have EN and BN |
| F11 | All | No account, no login, no personal data stored server-side |

## 5. Non-functional requirements

- Mobile-first; usable at 360 px width; WCAG 2.2 AA (see DESIGN.md). Light and dark mode, following the system setting.
- Free-tier-first: Vercel, Neon free tier, FOSSGIS `routed-foot` OSRM (within its usage policy, results cached, 2500 ms timeout), OpenFreeMap tiles.
- Graceful fallback: if walking routing fails or times out, return `estimated` and say so in the UI.
- Routing algorithms in a pure, framework-free module tested with Vitest.
- Location is sent to our API only for the request; not logged or stored.

## 6. Out of scope

LLM / chatbot · accounts · live GPS train tracking · train arrival/departure times · buses, suburban rail, ferries · native apps · photo-based avatars (photo upload, camera, face scanning) · multiplayer/social avatars (seeing other users, sharing avatars online) · live train positions · real timetables or schedules (the Preview Train is never tied to either) · accurate 3D replicas of real station buildings.

Later (post-MVP, not out of scope forever): Alternative Journeys (M8) · fares · PWA / offline mode · self-hosted walking router · 3D Metro View (M10) · Avatar Builder (M11, §11).

## 7. Acceptance criteria (MVP)

- [ ] From a location in Kolkata, Nearest Station Finder shows 3 Stations with labelled walking distances in < 2 s on 4G.
- [ ] Journey Planner returns the fewest-stops Journey for any two operational Stations, with correct Interchanges, verified by Vitest fixtures.
- [ ] Every walking distance displays `estimated` or `routed`.
- [ ] Disabling the walking routing service still returns a Journey (with `estimated` legs).
- [ ] No unverified or non-operational Connection ever appears in a Journey.
- [ ] Every screen works fully in Bengali, in light and dark mode.
- [ ] Any ride time built from the default hop time is labelled `approximate`.
- [ ] Lighthouse accessibility score ≥ 95 on all four main screens.

## 8. Decided parameters

| Parameter | Value |
|---|---|
| Service area bbox | lat 22.40 – 22.75, lon 88.20 – 88.55; outside → `OUT_OF_SERVICE_AREA` |
| Default hop time | 120 s per Connection, labelled `approximate`; verified `travelTimeS` overrides |
| Interchange penalty | 300 s in time weight; 3 stops in stops weight |
| Walking speed | 4.5 km/h = 75 m/min, for both `estimated` and `routed` durations |
| Reference low-end device | ~₹8–10k Android, 4 GB RAM (Redmi A-series / Galaxy M-series class); lab check: Chrome DevTools 4× CPU throttle + Fast 4G |
| 3D view | From zoom 15; default pitch 50°, allowed 45–60° |
| Journey Preview length | 1.5 s per km of animated route, at least 6 s and at most 20 s; walk and train share one playback scale |
| Line geometry snap distance | 50 m; a Station farther than this from its Line's track is drawn with straight segments |
| Estimated detour factor | 1.3 × Haversine distance for `estimated` Walking Legs |
| Walk-only suggestion | Straight-line origin → destination < 1 km |

## 9. Assumptions

- A1. Default optimisation is fewest stops (with the 3-stop Interchange penalty); ride time is still shown.
- A2. `routed` durations are recomputed from the routed distance at 75 m/min, not taken from the router, so both modes use one speed.
- A3. Station and Landmark data are curated manually from cited sources (see DATA_MODEL.md).

## 10. Open questions

See the list at the end of TASKS.md (single list, kept in one place).

## 11. Later features

| Feature | Milestone | Summary |
|---|---|---|
| Alternative Journeys | M8 | Pareto set of up to 3 Journeys |
| 3D Metro View | M10 | Pitched 3D map with Station Models, Station Card, Journey Preview. Procedural meshes; 3D JS chunk < 250 KB gzipped |
| Avatar Builder | M11 | Optional 3D avatar for Avatar Marker / Avatar Walker |
| Fares, PWA / offline, self-hosted walking router | M9 | See TASKS.md |

### 3D Metro View: requirements

| ID | Requirement |
|---|---|
| TD1 | 2D Network Map stays the default and the fallback; a visible 2D/3D toggle switches views |
| TD2 | Station Models at each Station's platform point (else its coordinates), turned to the track bearing there and drawn in front of basemap buildings, shown from zoom 15 with map pitch (default 50°, range 45–60°); one generic Station Model plus an Interchange Model |
| TD3 | Models are generic and stylised, not replicas of real stations. Underground / elevated / at-grade variants are later (Backlog), only once verified `structure` data exists |
| TD4 | Tap/click a Station → Station Card: EN/BN name, Lines served, Interchange info, StationEntrances, nearby Landmarks, "Plan from here" / "Plan to here" |
| TD5 | Tap/hover a Line highlights it; selecting a Station flies the camera to it (instant jump with reduced motion) |
| TD6 | Simple building context via MapLibre `fill-extrusion` from the tile building layer; if OpenFreeMap tiles lack building heights, skip extrusions (no new data source) |
| TD7 | Journey Preview on Journey Result: Preview Train in the Line colour follows LineGeometry for each Metro Leg, including Interchanges; walking legs: moving 2D pin on `routed` legs before M11, Avatar Walker from M11; `estimated` legs never animate (dashed line) |
| TD8 | Journey Preview has play, pause and scrub controls, never auto-plays, and always shows "Journey preview – not live" (BN: "যাত্রার প্রিভিউ – লাইভ নয়", approved; must render in Noto Sans Bengali) |
| TD9 | Journey Preview shows no clock times, no train frequencies and no positions of real trains; duration is illustrative: scaled to route length, capped at ~20 s, same scale for walking and train so proportions stay honest |
| TD10 | Auto-fallback to 2D when WebGL is unavailable, 3D < 30 fps for 2 s, or `prefers-reduced-motion` is on; the user may still switch to 3D manually (no auto camera motion then) |
| TD11 | Everything in the 3D view is reachable without 3D: Station Card = Station Details page, Journey steps list, keyboard Station list |
| TD12 | 3D Metro View meshes are built in code, so it downloads no model files; its JS chunk is under 250 KB gzipped, lazy-loaded only in 3D view (the avatar keeps its own ~300 KB of assets); instancing + LOD for Station Models |
| TD13 | No external models in the 3D Metro View. Any model file added later is CC0 or self-made, licence recorded per asset |
| TD14 | If a Line has no verified LineGeometry, the Preview Train follows straight segments between Stations and the leg is marked "approximate path" |

### 3D Metro View: user stories

- As a new resident, I want to see stations in 3D on the map, so I can recognise where a station is among the buildings around it.
- As a commuter, I want to tap a station and see its lines, Interchanges and entrances, so I know which way to walk in.
- As a tourist, I want to watch a preview of my Journey, including where I change lines, so the trip feels familiar before I go.
- As a user, I want it obvious that the preview train is not a real train, so I don't wait for something that isn't coming.
- As a user on a low-end phone, I want the app to stay on the 2D map automatically, so it stays fast.
- As a user sensitive to motion, I want no automatic animation or camera flights.
- As a keyboard or screen-reader user, I want all station information without using the 3D view.

### Avatar Builder: requirements

| ID | Requirement |
|---|---|
| AV1 | Build an avatar from preset parts only: body shape (4), skin tone (6, diverse Fitzpatrick-style range), hair style (4) and colour (4), outfit colour (8), accessory (none / bag / umbrella) |
| AV2 | No photo upload, no camera access, no face scanning |
| AV3 | Fully optional and skippable; with no avatar, maps show the Pin Fallback |
| AV4 | AvatarConfig saved in `localStorage` only; never sent to the server; no account |
| AV5 | Optional export/import as an Avatar Code; invalid codes are rejected with a message and change nothing |
| AV6 | Avatar Marker replaces the "You are here" pin on all maps |
| AV7 | Avatar Walker animates along the first and last **`routed`** Walking Legs on Journey Result; facing follows the route heading; duration scaled to distance, capped at ~6 s per leg; plays once, with pause and replay controls. `estimated` legs: dashed straight line, no walker |
| AV8 | Degrade: 3D → sprite if < 30 fps for 2 s; → Pin Fallback if still < 20 fps, WebGL unavailable, `prefers-reduced-motion` on, or the user picks "Use simple pin" |
| AV9 | Budgets: avatar model/texture assets ≤ ~300 KB compressed; 3D JS chunk target < ~250 KB gzipped (TODO: measure in M10). 3D code is code-split and loaded only when the 3D Metro View or Avatar Builder is opened; 2D MVP bundle unaffected |
| AV10 | Parts self-made in Blender; CC0 packs (e.g. Kenney, Quaternius) allowed as a starting point; licence recorded per asset |
| AV11 | Builder fully keyboard-usable; avatar has EN/BN alt text generated from AvatarConfig |
| AV12 | All builder strings in EN and BN; skin tones labelled neutrally ("Tone 1…n"), not by ethnicity |
| AV13 | Offered in Settings and once as a dismissible card after the first Journey Result |

### Avatar Builder: user stories

- As a commuter, I want to make a simple avatar from presets, so the map feels like mine without uploading a photo.
- As a tourist on a Journey, I want my avatar to walk the first-mile path facing the way I should go, so I can orient myself.
- As a user on a low-end phone, I want a simple pin instead, so the map stays fast.
- As a user sensitive to motion, I want no animation when I have reduced motion on.
- As a keyboard or screen-reader user, I want to build and hear a description of my avatar without a mouse or touch.
- As a user changing phones, I want to export my avatar as a code and import it on the new device.
- As a privacy-conscious user, I want my avatar to stay on my device.
- As a user who doesn't care about avatars, I want to skip the feature completely and never be asked again.

