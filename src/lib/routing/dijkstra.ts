import { DEFAULT_HOP_TIME_S, INTERCHANGE_PENALTY } from "./config";
import { MinHeap } from "./min-heap";
import { byCodePoint } from "./nearest";
import type { Graph, GraphEdge, NodeId, Optimize, WeightMode } from "./types";

/** A start or end node, with the walking time (s) to or from it. 0 for station queries. */
export type Endpoint = { node: NodeId; walkS: number };

export type PathResult = {
  nodes: NodeId[];
  cost: number; // stops mode: stop-equivalents (fractional with walking); time mode: seconds
  interchanges: number;
  walkS: number;
  stops: number;
};

const EPSILON = 1e-9; // fractional walking costs make exact float equality unreliable

export const edgeCost = (edge: GraphEdge, weight: WeightMode): number =>
  edge.kind === "interchange"
    ? INTERCHANGE_PENALTY[weight]
    : weight === "stops"
      ? 1
      : (edge.travelTimeS ?? DEFAULT_HOP_TIME_S);

export const walkCost = (walkS: number, weight: WeightMode) => (weight === "stops" ? walkS / DEFAULT_HOP_TIME_S : walkS);

function compareNodes(a: NodeId[], b: NodeId[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const c = byCodePoint(a[i], b[i]);
    if (c !== 0) return c;
  }
  return a.length - b.length;
}

const close = (a: number, b: number) => Math.abs(a - b) <= EPSILON;

/** Tie-break order (owner-approved): cost, Interchanges, walking time, stops, station ids. */
export function compareResults(a: PathResult, b: PathResult): number {
  if (!close(a.cost, b.cost)) return a.cost - b.cost;
  if (a.interchanges !== b.interchanges) return a.interchanges - b.interchanges;
  if (!close(a.walkS, b.walkS)) return a.walkS - b.walkS;
  if (a.stops !== b.stops) return a.stops - b.stops;
  return compareNodes(a.nodes, b.nodes);
}

// Lexicographic orders stay valid for Dijkstra: every step only adds to each part, so a better label never becomes worse by extending it.
const comparators: Record<Optimize, (a: PathResult, b: PathResult) => number> = {
  fewest_stops: compareResults,
  fewest_interchanges: (a, b) =>
    a.interchanges - b.interchanges || (!close(a.cost, b.cost) ? a.cost - b.cost : 0) || (!close(a.walkS, b.walkS) ? a.walkS - b.walkS : 0) || a.stops - b.stops || compareNodes(a.nodes, b.nodes),
  least_walking: (a, b) =>
    (!close(a.walkS, b.walkS) ? a.walkS - b.walkS : 0) || a.interchanges - b.interchanges || (!close(a.cost, b.cost) ? a.cost - b.cost : 0) || a.stops - b.stops || compareNodes(a.nodes, b.nodes),
};

type Entry = { label: PathResult; done: boolean }; // done = walking to the destination already added

/**
 * Best path from any source to any target. Start/end walking is part of the cost, so walking
 * and riding trade off in one search. Returns null when no target is reachable.
 */
// shortcut: labels carry full node lists for the id tie-break; fine for a metro-sized graph (< ~1k nodes).
export function shortestPath(graph: Graph, sources: Endpoint[], targets: Endpoint[], weight: WeightMode, optimize: Optimize = "fewest_stops"): PathResult | null {
  const compare = comparators[optimize];
  const best = new Map<NodeId, PathResult>();
  const heap = new MinHeap<Entry>((a, b) => compare(a.label, b.label));
  const targetWalks = Map.groupBy(targets, (t) => t.node);

  const offer = (label: PathResult) => {
    const node = label.nodes[label.nodes.length - 1];
    const current = best.get(node);
    if (current && compare(current, label) <= 0) return;
    best.set(node, label);
    heap.push({ label, done: false });
  };

  for (const s of sources) {
    if (!graph.nodes.has(s.node)) continue;
    offer({ nodes: [s.node], cost: walkCost(s.walkS, weight), interchanges: 0, walkS: s.walkS, stops: 0 });
  }

  for (let entry = heap.pop(); entry; entry = heap.pop()) {
    const { label, done } = entry;
    if (done) return label;
    const node = label.nodes[label.nodes.length - 1];
    if (best.get(node) !== label) continue; // stale entry

    for (const t of targetWalks.get(node) ?? []) {
      heap.push({ label: { ...label, cost: label.cost + walkCost(t.walkS, weight), walkS: label.walkS + t.walkS }, done: true });
    }
    for (const edge of graph.edges.get(node) ?? []) {
      offer({
        nodes: [...label.nodes, edge.to],
        cost: label.cost + edgeCost(edge, weight),
        interchanges: label.interchanges + (edge.kind === "interchange" ? 1 : 0),
        walkS: label.walkS,
        stops: label.stops + (edge.kind === "ride" ? 1 : 0),
      });
    }
  }
  return null;
}
