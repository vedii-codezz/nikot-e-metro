// Fictional test networks only. Station and line ids are made up; coordinates are a
// synthetic grid near the service area and mean nothing. Never put real data here.
import type { ConnectionInput, DataStatus, InterchangeInput, NetworkInput, StationInput } from "../types";

type Rowflags = { status?: DataStatus; verified?: boolean };
type LineSpec = Rowflags & {
  id: string;
  stations: string[];
  /** Ride time per hop (length = stations − 1); null or missing = unknown. */
  times?: (number | null)[];
};
type InterchangeSpec = Rowflags & { from: [stationId: string, lineId: string]; to: [stationId: string, lineId: string] };

export function makeNetwork(spec: {
  lines: LineSpec[];
  /** Extra Connections not on the main sequence (branches, shortcuts). */
  extraConnections?: (Rowflags & { lineId: string; from: string; to: string; travelTimeS?: number | null; seqOfTo?: number })[];
  interchanges?: InterchangeSpec[];
  stationFlags?: Record<string, Rowflags>;
}): NetworkInput {
  const ids = new Set<string>();
  const stationLines: NetworkInput["stationLines"] = [];
  const connections: ConnectionInput[] = [];

  for (const line of spec.lines) {
    line.stations.forEach((stationId, i) => {
      ids.add(stationId);
      stationLines.push({ stationId, lineId: line.id, seq: i + 1 });
      if (i === 0) return;
      connections.push({
        lineId: line.id,
        fromStationId: line.stations[i - 1],
        toStationId: stationId,
        bidirectional: true,
        travelTimeS: line.times?.[i - 1] ?? null,
        status: line.status ?? "operational",
        verified: line.verified ?? true,
      });
    });
  }
  for (const c of spec.extraConnections ?? []) {
    ids.add(c.to);
    if (c.seqOfTo !== undefined) stationLines.push({ stationId: c.to, lineId: c.lineId, seq: c.seqOfTo });
    connections.push({
      lineId: c.lineId,
      fromStationId: c.from,
      toStationId: c.to,
      bidirectional: true,
      travelTimeS: c.travelTimeS ?? null,
      status: c.status ?? "operational",
      verified: c.verified ?? true,
    });
  }

  const stations: StationInput[] = [...ids].sort().map((id, i) => ({
    id,
    lat: 22.45 + i * 0.005,
    lon: 88.3,
    status: spec.stationFlags?.[id]?.status ?? "operational",
    verified: spec.stationFlags?.[id]?.verified ?? true,
  }));
  const interchanges: InterchangeInput[] = (spec.interchanges ?? []).map((x) => ({
    fromStationId: x.from[0],
    fromLineId: x.from[1],
    toStationId: x.to[0],
    toLineId: x.to[1],
    status: x.status ?? "operational",
    verified: x.verified ?? true,
  }));
  return { stations, stationLines, connections, interchanges };
}

/** One line: a – b – c – d. */
export const linear = makeNetwork({ lines: [{ id: "red", stations: ["a", "b", "c", "d"] }] });

/** One line that splits after c into two branches: c – d and c – e. */
export const branch = makeNetwork({
  lines: [{ id: "red", stations: ["a", "b", "c", "d"] }],
  extraConnections: [{ lineId: "red", from: "c", to: "e", seqOfTo: 5 }],
});

/** red: a – b – c – d; blue: p – c – q; Interchange at c. */
export const twoLines = makeNetwork({
  lines: [
    { id: "red", stations: ["a", "b", "c", "d"] },
    { id: "blue", stations: ["p", "c", "q"] },
  ],
  interchanges: [{ from: ["c", "red"], to: ["c", "blue"] }],
});

/** twoLines plus green: m – n – o, which has no Interchange with anything. */
export const disconnected = makeNetwork({
  lines: [
    { id: "red", stations: ["a", "b", "c", "d"] },
    { id: "blue", stations: ["p", "c", "q"] },
    { id: "green", stations: ["m", "n", "o"] },
  ],
  interchanges: [{ from: ["c", "red"], to: ["c", "blue"] }],
});

/** Two single-line routes from s to t with 2 stops each (equal on every criterion but ids). */
export const tieSameCost = makeNetwork({
  lines: [
    { id: "red", stations: ["s", "r1", "t"] },
    { id: "blue", stations: ["s", "b1", "t"] },
  ],
});

/**
 * Stops mode, s → t: red direct = 5 stops (cost 5); blue s – x (1) + Interchange (3) + green x – t (1)
 * = cost 5 with 1 Interchange. Equal cost, so fewer Interchanges must win (red).
 */
export const tieInterchanges = makeNetwork({
  lines: [
    { id: "red", stations: ["s", "r1", "r2", "r3", "r4", "t"] },
    { id: "blue", stations: ["s", "x"] },
    { id: "green", stations: ["x", "t"] },
  ],
  interchanges: [{ from: ["x", "blue"], to: ["x", "green"] }],
});

/** Time mode, s → t: red 2 hops × 150 s = 300 s; blue 3 hops × 100 s = 300 s. Fewer stops must win (red). */
export const tieStops = makeNetwork({
  lines: [
    { id: "red", stations: ["s", "r1", "t"], times: [150, 150] },
    { id: "blue", stations: ["s", "b1", "b2", "t"], times: [100, 100, 100] },
  ],
});

/**
 * s → t: red direct = 4 stops. blue s – x (1 stop), Interchange at x, green x – t (1 stop) = 2 stops.
 * Without a penalty blue+green wins; with the penalty (3 stops / 300 s) red must win.
 */
export const penaltyFlip = makeNetwork({
  lines: [
    { id: "red", stations: ["s", "r1", "r2", "r3", "t"] },
    { id: "blue", stations: ["s", "x"] },
    { id: "green", stations: ["x", "t"] },
  ],
  interchanges: [{ from: ["x", "blue"], to: ["x", "green"] }],
});

/**
 * linear plus rows routing must ignore: an unverified shortcut a – d, a planned station e (with an
 * operational verified connection to it), an under-construction line, and an unverified Interchange.
 */
export const withExcluded = makeNetwork({
  lines: [
    { id: "red", stations: ["a", "b", "c", "d"] },
    { id: "pink", stations: ["c", "z"], status: "under_construction" },
    { id: "blue", stations: ["b", "y"] },
  ],
  extraConnections: [
    { lineId: "red", from: "a", to: "d", verified: false },
    { lineId: "red", from: "d", to: "e", seqOfTo: 5 },
  ],
  interchanges: [{ from: ["b", "red"], to: ["b", "blue"], verified: false }],
  stationFlags: { e: { status: "planned" } },
});

/**
 * s → t: red direct = 6 stops, no Interchange. blue s – x and green x – t = 2 stops + 1 Interchange.
 * fewest_stops (penalty 3 stops) takes blue + green (2 + 3 = 5 < 6); fewest_interchanges must stay on red.
 */
export const interchangeTrade = makeNetwork({
  lines: [
    { id: "red", stations: ["s", "r1", "r2", "r3", "r4", "r5", "t"] },
    { id: "blue", stations: ["s", "x"] },
    { id: "green", stations: ["x", "t"] },
  ],
  interchanges: [{ from: ["x", "blue"], to: ["x", "green"] }],
});

/** interchangeTrade with measured times: red 6 × 60 s = 360 s; blue + green 2 × 300 s = 600 s. Time weight must pick red, stop weight blue + green. */
export const timedTrade = makeNetwork({
  lines: [
    { id: "red", stations: ["s", "r1", "r2", "r3", "r4", "r5", "t"], times: [60, 60, 60, 60, 60, 60] },
    { id: "blue", stations: ["s", "x"], times: [300] },
    { id: "green", stations: ["x", "t"], times: [300] },
  ],
  interchanges: [{ from: ["x", "blue"], to: ["x", "green"] }],
});
