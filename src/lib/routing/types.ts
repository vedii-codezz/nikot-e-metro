// Plain data types for the pure routing core (ARCHITECTURE §3). No framework types.

export type Point = { lat: number; lon: number };

export type DataStatus = "operational" | "under_construction" | "planned" | "closed";
type Provenance = { status: DataStatus; verified: boolean };

// Inputs: plain copies of DB rows (DATA_MODEL §3), only the fields routing needs.
export type StationInput = Provenance & { id: string; lat: number; lon: number };
export type StationLineInput = { stationId: string; lineId: string; seq: number };
export type ConnectionInput = Provenance & {
  lineId: string;
  fromStationId: string;
  toStationId: string;
  bidirectional: boolean;
  travelTimeS: number | null;
};
export type InterchangeInput = Provenance & {
  fromStationId: string;
  fromLineId: string;
  toStationId: string;
  toLineId: string;
};

export type NetworkInput = {
  stations: StationInput[];
  stationLines: StationLineInput[];
  connections: ConnectionInput[];
  interchanges: InterchangeInput[];
};

// Graph: one node per Station on each Line it serves.
export type NodeId = string; // `${stationId}@${lineId}`
export type GraphNode = { id: NodeId; stationId: string; lineId: string; seq: number };
export type GraphEdge =
  | { kind: "ride"; to: NodeId; travelTimeS: number | null }
  | { kind: "interchange"; to: NodeId };
export type Graph = {
  nodes: Map<NodeId, GraphNode>;
  edges: Map<NodeId, GraphEdge[]>;
  /** Lowest and highest `seq` station per Line, for travel direction. */
  lineEnds: Map<string, { firstStationId: string; lastStationId: string }>;
};

export type WeightMode = "stops" | "time";
/** What a search puts first (docs/API.md `optimize`); the others only break ties. */
export type Optimize = "fewest_stops" | "fewest_interchanges" | "least_walking";
/** What a returned option can be best at: an `Optimize` value, or the shortest ride time (time weight). */
export type Objective = Optimize | "fastest";
export type WalkMode = "estimated" | "routed";
export type RideTimeQuality = "verified" | "approximate";

/** A Walking Leg between a Point and a Station (geometry lives in src/lib/walking). */
export type Walk = { stationId: string; mode: WalkMode; distanceM: number; durationS: number };

export type Leg =
  | ({ kind: "walk"; direction: "to_station" | "from_station" } & Walk)
  | {
      kind: "metro";
      lineId: string;
      fromStationId: string;
      toStationId: string;
      stationIds: string[];
      stops: number;
      towardsStationId: string;
      rideTimeS: number;
      rideTimeQuality: RideTimeQuality;
    }
  | { kind: "interchange"; atStationId: string; toStationId: string; fromLineId: string; toLineId: string };

export type Journey = {
  summary: {
    stops: number;
    interchanges: number;
    walkingM: number;
    walkingMode: WalkMode | null; // null when the Journey has no Walking Legs
    rideTimeS: number;
    rideTimeQuality: RideTimeQuality;
  };
  legs: Leg[];
};
