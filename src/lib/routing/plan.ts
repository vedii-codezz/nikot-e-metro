import { shortestPath, type Endpoint, type PathResult } from "./dijkstra";
import { stationNodes } from "./graph";
import { assembleJourney } from "./journey";
import { paretoPaths } from "./pareto";
import type { Graph, Journey, Objective, Optimize, Walk, WeightMode } from "./types";

/** One end of a Journey: a known Station, or candidate Walking Legs to nearby Stations. */
export type JourneyEnd = { station: string } | { walks: Walk[] };

const endpoints = (graph: Graph, end: JourneyEnd): Endpoint[] =>
  "station" in end
    ? stationNodes(graph, end.station).map((node) => ({ node, walkS: 0 }))
    : end.walks.flatMap((w) => stationNodes(graph, w.stationId).map((node) => ({ node, walkS: w.durationS })));

/** The shortest walk offered to the chosen Station (a Station may be offered more than once). */
function chosenWalk(end: JourneyEnd, stationId: string): Walk | undefined {
  if ("station" in end) return undefined;
  return end.walks.filter((w) => w.stationId === stationId).sort((a, b) => a.durationS - b.durationS)[0];
}

const MAX_OPTIONS = 3;

function assemble(graph: Graph, path: PathResult, origin: JourneyEnd, destination: JourneyEnd): Journey {
  const stationOf = (id: string) => graph.nodes.get(id)!.stationId; // path nodes always exist in the graph
  return assembleJourney(graph, path, {
    origin: chosenWalk(origin, stationOf(path.nodes[0])),
    destination: chosenWalk(destination, stationOf(path.nodes[path.nodes.length - 1])),
  });
}

/**
 * Best Journey between two ends. Walking is a start/end cost in the same search as riding, so a
 * farther Station with a shorter ride can win. Returns null when no route exists.
 */
export function planJourney(graph: Graph, origin: JourneyEnd, destination: JourneyEnd, weight: WeightMode, optimize: Optimize = "fewest_stops"): Journey | null {
  const path = shortestPath(graph, endpoints(graph, origin), endpoints(graph, destination), weight, optimize);
  return path && assemble(graph, path, origin, destination);
}

export type JourneyOption = { journey: Journey; best: Objective[] };

/**
 * Up to 3 different Journeys: the requested optimum first, then the best for each other objective (and the fastest ride), then the rest of the
 * Pareto set. Every option is built from the Walking Legs already offered in `origin` and `destination`, so alternatives
 * never need more walking routes. `best` names the objectives an option wins, only where the options actually differ.
 */
export function planJourneys(graph: Graph, origin: JourneyEnd, destination: JourneyEnd, weight: WeightMode, optimize: Optimize): JourneyOption[] {
  const [from, to] = [endpoints(graph, origin), endpoints(graph, destination)];
  const objectives: Optimize[] = [optimize, ...(["fewest_stops", "fewest_interchanges", "least_walking"] as const).filter((o) => o !== optimize)];
  const optima = objectives.map((o) => shortestPath(graph, from, to, weight, o));
  const fastest = shortestPath(graph, from, to, "time"); // approximate when Connection times are unknown (the Journey says so in rideTimeQuality)
  const candidates = [...optima, fastest, ...paretoPaths(graph, from, to, weight)].filter((p): p is PathResult => p !== null);

  const chosen: Journey[] = [];
  const seen = new Set<string>();
  for (const path of candidates) {
    const journey = assemble(graph, path, origin, destination);
    const key = JSON.stringify([journey.summary.stops, journey.summary.interchanges, journey.summary.walkingM, journey.summary.rideTimeS]); // same numbers = same trade-off
    if (seen.has(key)) continue;
    seen.add(key);
    chosen.push(journey);
    if (chosen.length === MAX_OPTIONS) break;
  }

  const criteria: [Objective, (j: Journey) => number][] = [
    ["fewest_stops", (j) => j.summary.stops],
    ["fewest_interchanges", (j) => j.summary.interchanges],
    ["least_walking", (j) => j.summary.walkingM],
    ["fastest", (j) => j.summary.rideTimeS],
  ];
  return chosen.map((journey) => ({
    journey,
    best: criteria.filter(([, value]) => new Set(chosen.map(value)).size > 1 && value(journey) === Math.min(...chosen.map(value))).map(([name]) => name),
  }));
}
