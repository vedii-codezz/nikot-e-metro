import type { Graph, GraphEdge, GraphNode, NetworkInput, NodeId } from "./types";

export const nodeId = (stationId: string, lineId: string): NodeId => `${stationId}@${lineId}`;

const routable = (row: { status: string; verified: boolean }) => row.status === "operational" && row.verified;

/**
 * Routing graph from verified operational rows only (SPEC F5). Nodes exist only where a routable
 * Connection serves them, so stations on lines under construction never enter the graph.
 * Interchange rows apply in both directions.
 */
export function buildGraph(network: NetworkInput): Graph {
  const routableStations = new Set(network.stations.filter(routable).map((s) => s.id));
  const seqOf = new Map(network.stationLines.map((sl) => [nodeId(sl.stationId, sl.lineId), sl.seq]));
  const nodes = new Map<NodeId, GraphNode>();
  const edges = new Map<NodeId, GraphEdge[]>();
  const addEdge = (from: NodeId, edge: GraphEdge) => {
    const list = edges.get(from);
    if (list) list.push(edge);
    else edges.set(from, [edge]);
  };

  const ensureNode = (stationId: string, lineId: string): NodeId => {
    const id = nodeId(stationId, lineId);
    const seq = seqOf.get(id);
    if (seq === undefined) throw new Error(`Connection references station ${stationId} not on line ${lineId}`);
    if (!nodes.has(id)) nodes.set(id, { id, stationId, lineId, seq });
    return id;
  };

  for (const c of network.connections) {
    if (!routable(c) || !routableStations.has(c.fromStationId) || !routableStations.has(c.toStationId)) continue;
    const from = ensureNode(c.fromStationId, c.lineId);
    const to = ensureNode(c.toStationId, c.lineId);
    addEdge(from, { kind: "ride", to, travelTimeS: c.travelTimeS });
    if (c.bidirectional) addEdge(to, { kind: "ride", to: from, travelTimeS: c.travelTimeS });
  }

  for (const x of network.interchanges) {
    const from = nodeId(x.fromStationId, x.fromLineId);
    const to = nodeId(x.toStationId, x.toLineId);
    if (!routable(x) || !nodes.has(from) || !nodes.has(to)) continue;
    addEdge(from, { kind: "interchange", to });
    addEdge(to, { kind: "interchange", to: from });
  }

  const lineEnds: Graph["lineEnds"] = new Map();
  const byLine = Map.groupBy(nodes.values(), (n) => n.lineId);
  for (const [lineId, lineNodes] of byLine) {
    const sorted = [...lineNodes].sort((a, b) => a.seq - b.seq);
    lineEnds.set(lineId, { firstStationId: sorted[0].stationId, lastStationId: sorted[sorted.length - 1].stationId });
  }

  return { nodes, edges, lineEnds };
}

/** All graph nodes of one Station (one per Line serving it), in id order. */
export function stationNodes(graph: Graph, stationId: string): NodeId[] {
  return [...graph.nodes.values()]
    .filter((n) => n.stationId === stationId)
    .map((n) => n.id)
    .sort();
}
