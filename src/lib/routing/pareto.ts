import { compareResults, edgeCost, walkCost, type Endpoint, type PathResult } from "./dijkstra";
import { MinHeap } from "./min-heap";
import type { Graph, NodeId, WeightMode } from "./types";

export const DEFAULT_MAX_LABELS = 8; // per node; metro graphs are tiny, this only guards against pathological inputs

const vec = (p: PathResult) => [p.stops, p.interchanges, p.walkS];
/** `a` is at least as good as `b` on stops, Interchanges and walking time (so `b` adds nothing). */
const covers = (a: PathResult, b: PathResult) => vec(a).every((x, i) => x <= vec(b)[i] + 1e-9);

/**
 * Multi-label Dijkstra: every Pareto-optimal path over (stops, Interchanges, walking time) from any source to any target,
 * best first by the default weights. Walking at both ends counts in the third criterion. `maxLabels` keeps at most that many
 * labels per node (the best by the default weights), so a result set can miss a trade-off only when the cap bites.
 */
export function paretoPaths(graph: Graph, sources: Endpoint[], targets: Endpoint[], weight: WeightMode, maxLabels = DEFAULT_MAX_LABELS): PathResult[] {
  const kept = new Map<NodeId, PathResult[]>();
  const heap = new MinHeap<PathResult>(compareResults);
  const targetWalks = Map.groupBy(targets, (t) => t.node);
  const found: PathResult[] = [];

  const offer = (label: PathResult) => {
    const node = label.nodes[label.nodes.length - 1];
    const current = kept.get(node) ?? [];
    if (current.some((k) => covers(k, label))) return; // equal or worse than a kept label: nothing new
    const list = current.filter((k) => !covers(label, k)); // drop labels the new one beats
    list.push(label);
    if (list.length > maxLabels) list.sort(compareResults).length = maxLabels;
    kept.set(node, list);
    if (list.includes(label)) heap.push(label);
  };

  for (const s of sources) {
    if (graph.nodes.has(s.node)) offer({ nodes: [s.node], cost: walkCost(s.walkS, weight), interchanges: 0, walkS: s.walkS, stops: 0 });
  }

  for (let label = heap.pop(); label; label = heap.pop()) {
    const node = label.nodes[label.nodes.length - 1];
    if (!kept.get(node)?.includes(label)) continue; // removed after it was queued
    for (const t of targetWalks.get(node) ?? []) found.push({ ...label, cost: label.cost + walkCost(t.walkS, weight), walkS: label.walkS + t.walkS });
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

  // Final filter: the end walks change the vectors, so dominance is decided again on the complete paths.
  found.sort(compareResults);
  return found.filter((p, i) => !found.slice(0, i).some((q) => covers(q, p)));
}
