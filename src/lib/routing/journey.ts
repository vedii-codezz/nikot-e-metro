import type { PathResult } from "./dijkstra";
import { rideTime } from "./ride-time";
import type { Graph, GraphNode, Journey, Leg, Walk } from "./types";

/** Turns a path into Legs: Walking Leg?, Metro Legs joined by Interchange legs, Walking Leg?. */
export function assembleJourney(graph: Graph, path: PathResult, walks: { origin?: Walk; destination?: Walk } = {}): Journey {
  const nodes = path.nodes.map((id) => {
    const node = graph.nodes.get(id);
    if (!node) throw new Error(`Node ${id} not in graph`);
    return node;
  });
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (walks.origin && walks.origin.stationId !== first.stationId)
    throw new Error(`Origin walk ends at ${walks.origin.stationId}, path starts at ${first.stationId}`);
  if (walks.destination && walks.destination.stationId !== last.stationId)
    throw new Error(`Destination walk starts at ${walks.destination.stationId}, path ends at ${last.stationId}`);

  const legs: Leg[] = [];
  if (walks.origin) legs.push({ kind: "walk", direction: "to_station", ...walks.origin });

  // Same Line consecutive = ride; Line change = Interchange (Interchanges always join different Lines).
  let run: GraphNode[] = [nodes[0]];
  const flushRun = () => {
    if (run.length > 1) legs.push(metroLeg(graph, run));
  };
  for (let i = 1; i < nodes.length; i++) {
    const prev = nodes[i - 1];
    const node = nodes[i];
    if (node.lineId === prev.lineId) {
      run.push(node);
      continue;
    }
    flushRun();
    legs.push({ kind: "interchange", atStationId: prev.stationId, toStationId: node.stationId, fromLineId: prev.lineId, toLineId: node.lineId });
    run = [node];
  }
  flushRun();

  if (walks.destination) legs.push({ kind: "walk", direction: "from_station", ...walks.destination });

  const walkList = [walks.origin, walks.destination].filter((w): w is Walk => w !== undefined);
  const ride = rideTime(graph, path.nodes);
  return {
    summary: {
      stops: path.stops,
      interchanges: path.interchanges,
      walkingM: walkList.reduce((sum, w) => sum + w.distanceM, 0),
      walkingMode: walkList.length === 0 ? null : walkList.every((w) => w.mode === "routed") ? "routed" : "estimated",
      rideTimeS: ride.rideTimeS,
      rideTimeQuality: ride.rideTimeQuality,
    },
    legs,
  };
}

// shortcut: on a branched Line "towards" is the Line's overall first/last station by seq, which can name
// the other branch; fix when a verified branched Line exists (needs per-branch terminals).
function metroLeg(graph: Graph, run: GraphNode[]): Leg {
  const from = run[0];
  const to = run[run.length - 1];
  const ends = graph.lineEnds.get(from.lineId);
  if (!ends) throw new Error(`No line ends for ${from.lineId}`);
  return {
    kind: "metro",
    lineId: from.lineId,
    fromStationId: from.stationId,
    toStationId: to.stationId,
    stationIds: run.map((n) => n.stationId),
    stops: run.length - 1,
    towardsStationId: to.seq > from.seq ? ends.lastStationId : ends.firstStationId,
    ...rideTime(graph, run.map((n) => n.id)),
  };
}
