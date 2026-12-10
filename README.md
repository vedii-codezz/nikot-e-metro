# Nikot-e-Metro (নিকটে মেট্রো)

> A city, more connected.

Mobile-first, bilingual (English / বাংলা) web app that connects a commuter's real location in Kolkata to the Kolkata Metro network: find the nearest station, plan a walk + metro journey with interchanges, and explore the network on a map.

**Status:** Planning. No application code yet. See [docs/TASKS.md](docs/TASKS.md).

## Features (MVP names used across all docs)

| Feature | One-line description |
|---|---|
| Nearest Station Finder | Nearest Stations to the user's location or a chosen point, with walking distance |
| Landmark Search | Bilingual search over Stations and Landmarks |
| Journey Planner | Origin → walk → metro (with Interchanges) → walk → destination |
| Network Map | Interactive MapLibre map of Lines and Stations |
| Station Details | One Station: Lines served, Interchanges, nearby Landmarks |
| Language Toggle | Switch UI and names between English and Bengali |

Later (post-MVP, in this order): Alternative Journeys (M8), Polish (M9), 3D Metro View (M10): pitched 3D stations and an illustrative Journey Preview (not live), Avatar Builder (M11): an optional 3D avatar used as the map marker.

Definitions: [docs/SPEC.md](docs/SPEC.md).

## Stack

Next.js + React + TypeScript · Tailwind CSS · Framer Motion · MapLibre GL JS + OpenStreetMap · Next.js Route Handlers · Neon PostgreSQL + Drizzle ORM · Zod · OSRM via FOSSGIS routed-foot (walking; self-host later) · OpenFreeMap tiles · Vitest · Vercel.

Navigation is fully deterministic (Haversine, Dijkstra, A*, Multi-Label Pareto Dijkstra). No LLM, no chatbot, no accounts, no live train tracking.

## Docs

| File | Purpose |
|---|---|
| [docs/SPEC.md](docs/SPEC.md) | Product scope, features, vocabulary, acceptance criteria |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Entities, Drizzle schema, data verification rules |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Modules, folder structure, routing core, walking fallback |
| [docs/API.md](docs/API.md) | Route Handlers, Zod shapes, responses, errors |
| [docs/DESIGN.md](docs/DESIGN.md) | Palette, typography, accessibility, wireframes |
| [docs/TASKS.md](docs/TASKS.md) | Milestones and checkbox tasks |
| [AGENTS.md](AGENTS.md) | Rules for AI-assisted development |

## Getting started

Requires Node.js 24 or newer and npm.

```bash
git clone https://github.com/vedii-codezz/nikot-e-metro.git
cd nikot-e-metro
npm ci
cp .env.example .env.local   # fill in real values; never commit .env.local
npm run dev                  # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run lint` | ESLint (incl. the `src/lib/routing` purity rules) |
| `npm run typecheck` | Generate route types, then `tsc --noEmit` |
| `npm test` | Vitest, single run |
| `npm run build` | Production build |

No environment variable is needed yet: the database (M3), walking router (M5) and map styles (M7) arrive in later milestones.

## Project facts

| Item | Value |
|---|---|
| Location | Kolkata, West Bengal, India |
| Development | Solo, AI-assisted |
| Hosting | Vercel (free tier first) |
| Deadline | None fixed: milestones run in order, no dates |
| Code host | Public GitHub repo |
| Code licence | MIT |
| Data licence | Seed data keeps its source attribution; OSM-derived data is ODbL (© OpenStreetMap contributors) |
