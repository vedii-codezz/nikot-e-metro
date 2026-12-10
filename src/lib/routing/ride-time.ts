import { DEFAULT_HOP_TIME_S } from "./config";
import type { Graph, NodeId, RideTimeQuality } from "./types";

/**
 * Ride time along a path (SPEC F7): verified Connection times where known, else the 120 s default.
 * Any default makes the result `approximate`. Interchange edges add nothing: the penalty is a
 * routing weight, not time.
 */
export function rideTime(graph: Graph, nodes: NodeId[]): { rideTimeS: number; rideTimeQuality: RideTimeQuality } {
  let rideTimeS = 0;
  let usedDefault = false;
  for (let i = 1; i < nodes.length; i++) {
    const edge = graph.edges.get(nodes[i - 1])?.find((e) => e.to === nodes[i]);
    if (!edge) throw new Error(`No edge ${nodes[i - 1]} → ${nodes[i]} in graph`);
    if (edge.kind !== "ride") continue;
    if (edge.travelTimeS === null) usedDefault = true;
    rideTimeS += edge.travelTimeS ?? DEFAULT_HOP_TIME_S;
  }
  return { rideTimeS, rideTimeQuality: usedDefault ? "approximate" : "verified" };
}
