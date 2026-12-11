// Journey Planner (docs/API.md). Estimated walking only until M5; one Journey until M8.
import { ApiError, withErrors } from "@/lib/api/errors";
import { toApiJourney } from "@/lib/api/journey-response";
import { getLandmarkPoint } from "@/lib/db/landmarks";
import { loadGraph, type Snapshot } from "@/lib/db/snapshot";
import { planJourney, type JourneyEnd } from "@/lib/routing/plan";
import { nearestStations } from "@/lib/routing/nearest";
import type { Point } from "@/lib/routing/types";
import { suggestWalkOnly } from "@/lib/routing/walk-only";
import { journeyBody, type Place } from "@/lib/validation";
import { estimatedWalk } from "@/lib/walking/estimated";

const CANDIDATE_STATIONS = 3; // SPEC F2: top N (default 3) Stations are offered at each free end

async function locate(place: Place, net: Snapshot): Promise<Point> {
  if (place.type === "point") return place;
  if (place.type === "station") {
    const s = net.stations.get(place.id);
    if (!s) throw new ApiError("NOT_FOUND", "Unknown station", { type: "station", id: place.id });
    return s;
  }
  const l = await getLandmarkPoint(place.id);
  if (!l) throw new ApiError("NOT_FOUND", "Unknown landmark", { type: "landmark", id: place.id });
  return l;
}

function endOf(place: Place, point: Point, net: Snapshot): JourneyEnd {
  if (place.type === "station") return { station: place.id };
  const candidates = [...net.routableStationIds].map((id) => net.stations.get(id)!);
  const walks = nearestStations(point, candidates, CANDIDATE_STATIONS).map(({ station }) => {
    const { mode, distanceM, durationS } = estimatedWalk(point, station); // geometry is rebuilt in toApiJourney
    return { stationId: station.id, mode, distanceM, durationS };
  });
  return { walks };
}

export const POST = (request: Request) =>
  withErrors(async () => {
    const raw: unknown = await request.json().catch(() => {
      throw new ApiError("INVALID_INPUT", "Body must be valid JSON");
    });
    const body = journeyBody.parse(raw);
    const net = await loadGraph();
    const [from, to] = [await locate(body.origin, net), await locate(body.destination, net)];

    // optimize is always fewest_stops here (validation rejects the rest); alternatives and routed walking arrive in M8 / M5.
    const journey = planJourney(net.graph, endOf(body.origin, from, net), endOf(body.destination, to, net), "stops");
    if (!journey) throw new ApiError("NO_ROUTE", "No route over verified operational Connections");

    const interchange = (at: string, fromLine: string, toLine: string) =>
      net.data.interchanges.find((x) => x.status === "operational" && x.verified && ((x.fromStationId === at && x.fromLineId === fromLine && x.toLineId === toLine) || (x.toStationId === at && x.toLineId === fromLine && x.fromLineId === toLine)))?.walkDistanceM ?? null;
    const api = toApiJourney(journey, {
      origin: { place: body.origin, point: from },
      destination: { place: body.destination, point: to },
      stations: net.stations,
      lines: net.lines,
      interchangeWalkM: interchange,
    });
    return Response.json({ walkingFallback: false, journeys: [api], suggestWalkOnly: suggestWalkOnly(from, to) });
  });
