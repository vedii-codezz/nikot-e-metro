# AGENTS.md: Rules for AI-assisted work on Nikot-e-Metro

Read this first. Then read the doc for the area you are touching.

## Project context

- Bilingual (EN/BN), mobile-first web app for Kolkata Metro navigation. Overview: [README.md](README.md).
- Scope and vocabulary: [docs/SPEC.md](docs/SPEC.md). Use its feature and entity names verbatim
  (Nearest Station Finder, Landmark Search, Journey Planner, Network Map, Station Details, Language Toggle;
  Line, Station, StationLine, Connection, Interchange, Landmark; Journey, Leg, Walking Leg, Metro Leg, `estimated`, `routed`, `approximate`;
  later: Alternative Journeys, 3D Metro View, Station Card, Station Model, Journey Preview, Preview Train, LineGeometry, StationEntrance, Avatar Builder, AvatarConfig, Avatar Marker, Avatar Walker, Pin Fallback, Avatar Code).
- Schema: [docs/DATA_MODEL.md](docs/DATA_MODEL.md) · Structure: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · Endpoints: [docs/API.md](docs/API.md) · UI: [docs/DESIGN.md](docs/DESIGN.md) · Work queue: [docs/TASKS.md](docs/TASKS.md).

## Stack (fixed, do not change without the owner's approval)

Next.js · React · TypeScript (strict) · Tailwind CSS · MapLibre GL JS · OpenStreetMap · OpenFreeMap tiles · Next.js Route Handlers · Neon PostgreSQL · Drizzle ORM · Zod · OSRM via FOSSGIS routed-foot (self-host later) · Vitest · Vercel.

M10: `three` (dev-only `@types/three`); no model files, the meshes are built in code. M11: avatar parts are built in code with plain `three`; no model files, no Blender. `@react-three/fiber` / `@react-three/drei` only if something needs them. 3D code is code-split, loaded only when the 3D Metro View or Avatar Builder is opened.

Repo: public GitHub, MIT licence for code. Seed data keeps ODbL / source attribution.

## Commands

| Task | Command |
|---|---|
| Install | `npm ci` (Node ≥ 24) |
| Dev server | `npm run dev` → http://localhost:3000 |
| Lint | `npm run lint` |
| Typecheck | `npm run typecheck` (runs `next typegen` first) |
| Test | `npm test` (Vitest, single run) |
| Build | `npm run build` |
| DB migrate | `npm run db:migrate` (needs `DATABASE_URL`, e.g. in `.env.local`) |
| Seed | `node scripts/seed.ts` (full replace of the seed tables, one transaction) |

Run lint, typecheck and test before every commit; CI runs the same three.

## Conventions

- TypeScript strict; no `any` without a one-line reason.
- `src/lib/routing` is pure: no imports of Next, React, Drizzle, `fetch`, env, or time. Inputs in, outputs out.
- Every Route Handler validates input with Zod from `src/lib/validation` and returns the error shape in API.md.
- Every user-facing string lives in `src/lib/i18n/en.ts` **and** `bn.ts`. No hard-coded UI text.
- Every Walking Leg carries `mode: 'estimated' | 'routed'`, and the UI shows it.
- Tests colocated as `*.test.ts`. Algorithm tests use fictional fixture graphs, not real station data.
- File and folder names: kebab-case; React components: PascalCase.
- Comments explain *why*, not *what*. Known shortcuts use `// shortcut: <limit>, <when to upgrade>`.

## Rules for AI-assisted work

1. **No code beyond the current task.** Do one checkbox from TASKS.md. No extra features, options or "for later" abstractions.
2. **Never invent station data or timings.** No Station names, Bengali names, coordinates, codes, Line colours, Interchanges, travel times, frequencies or arrival times from memory. Leave `NULL` / `TODO` and ask. The only allowed default is the documented 120 s per hop (SPEC §8), always labelled `approximate`.
   Decided constants live in one config file and come from SPEC §8; do not change them without the owner.
3. Only `status = 'operational' AND verified = true` data may be used for routing.
4. No new services, dependencies or paid tiers without asking. Prefer what is already installed.
5. No LLM/chatbot features, accounts, analytics trackers or live train tracking.
6. Do not store or log user location. AvatarConfig never leaves the device: no API endpoint, no DB table.
7. Write or update tests in the same task as the logic. Routing changes must keep all fixture tests green.
8. If a doc and the code disagree, stop and ask; update the doc in the same change when the owner agrees.
9. Do not edit `docs/` vocabulary (feature/entity names) without the owner's approval.
10. When unsure, ask. Mark gaps as `TODO` rather than guessing.
11. Avatar Builder: no photo upload, camera or face-scanning APIs; no social/multiplayer features; 3D code only under `avatar` / `three-d` folders and lazy-loaded; avatar meshes are procedural; a model file, if one is ever added, gets a row in `public/avatar/LICENSES.md`.
12. 3D Metro View: the Preview Train never shows or implies real train positions, times or frequencies, and always carries the "Journey preview – not live" label. Station Models are generic; never model a real station's layout from memory. One shared `three-d-layer`. Its meshes are procedural; a model file, if one is ever added, gets a row in `public/three-d/LICENSES.md`.
13. Respect the FOSSGIS routing usage policy: identify the app (generic app name + repo URL, no personal data), cache results, never batch or prefetch walking routes.

## Definition of done (per task)

- [ ] Lint, typecheck and tests pass (commands above, once defined)
- [ ] New strings exist in EN and BN
- [ ] Accessible: keyboard, labels, contrast per DESIGN.md
- [ ] Task box ticked in TASKS.md

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
