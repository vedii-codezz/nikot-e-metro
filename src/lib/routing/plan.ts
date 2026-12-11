import { shortestPath, type Endpoint } from "./dijkstra";
import { stationNodes } from "./graph";
import { assembleJourney } from "./journey";
import type { Graph, Journey, Optimize, Walk, WeightMode } from "./types";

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

/**
 * Best Journey between two ends. Walking is a start/end cost in the same search as riding, so a
 * farther Station with a shorter ride can win. Returns null when no route exists.
 */
export function planJourney(graph: Graph, origin: JourneyEnd, destination: JourneyEnd, weight: WeightMode, optimize: Optimize = "fewest_stops"): Journey | null {
  const path = shortestPath(graph, endpoints(graph, origin), endpoints(graph, destination), weight, optimize);
  if (!path) return null;
  const stationOf = (id: string) => graph.nodes.get(id)!.stationId; // path nodes always exist in the graph
  return assembleJourney(graph, path, {
    origin: chosenWalk(origin, stationOf(path.nodes[0])),
    destination: chosenWalk(destination, stationOf(path.nodes[path.nodes.length - 1])),
  });
}
