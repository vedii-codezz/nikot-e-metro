// Journey Planner (docs/API.md). Walking routed via FOSSGIS when enabled, else estimated; one Journey until M8.
import { ApiError, withErrors } from "@/lib/api/errors";
import { namesFor, toApiJourney } from "@/lib/api/journey-response";
import { getLandmarkPoint } from "@/lib/db/landmarks";
import { loadGraph, type Snapshot } from "@/lib/db/snapshot";
import { planJourney, type JourneyEnd } from "@/lib/routing/plan";
import { nearestStations } from "@/lib/routing/nearest";
import type { Point } from "@/lib/routing/types";
import { suggestWalkOnly } from "@/lib/routing/walk-only";
import { journeyBody, type Place } from "@/lib/validation";
import { walkLegs, walkingHeaders } from "@/lib/walking/instance";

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

type EndSide = "origin" | "destination";
type Candidate = { side: EndSide; station: Station };
type Station = { id: string; lat: number; lon: number };

/** The N nearest routable Stations for each free end (a Station end needs no walk). */
function candidatesFor(side: EndSide, place: Place, point: Point, net: Snapshot): Candidate[] {
  if (place.type === "station") return [];
  const stations = [...net.routableStationIds].map((id) => net.stations.get(id)!);
  return nearestStations(point, stations, CANDIDATE_STATIONS).map(({ station }) => ({ side, station }));
}

export const POST = (request: Request) =>
  withErrors(async () => {
    const raw: unknown = await request.json().catch(() => {
      throw new ApiError("INVALID_INPUT", "Body must be valid JSON");
    });
    const body = journeyBody.parse(raw);
    const net = await loadGraph();
    const [from, to] = [await locate(body.origin, net), await locate(body.destination, net)];

    // Origin and destination candidates alternate (o1, d1, o2, d2, …): the walking budget is limited (1 router call per
    // second, ARCHITECTURE §4), so if it runs out the nearest Station of each end has been routed first.
    const o = candidatesFor("origin", body.origin, from, net);
    const d = candidatesFor("destination", body.destination, to, net);
    const ordered = Array.from({ length: Math.max(o.length, d.length) }, (_, i) => [o[i], d[i]]).flat().filter((c): c is Candidate => c !== undefined);
    const results = ordered.length === 0 ? [] : await walkLegs(ordered.map((c) => (c.side === "origin" ? { from, to: c.station } : { from: c.station, to })), body.walk);
    // Keyed like the planner's Walking Legs: "to_station" ends at a Station, "from_station" starts at one.
    const dir = (side: EndSide) => (side === "origin" ? "to_station" : "from_station");
    const walkOf = new Map(ordered.map((c, i) => [`${dir(c.side)}:${c.station.id}`, results[i]]));
    const endOf = (side: EndSide, place: Place): JourneyEnd =>
      place.type === "station"
        ? { station: place.id }
        : {
            walks: ordered.filter((c) => c.side === side).map((c) => {
              const { mode, distanceM, durationS } = walkOf.get(`${dir(side)}:${c.station.id}`)!.leg; // geometry stays in walkOf
              return { stationId: c.station.id, mode, distanceM, durationS };
            }),
          };

    // optimize is always fewest_stops here (validation rejects the rest); alternatives arrive in M8.
    const journey = planJourney(net.graph, endOf("origin", body.origin), endOf("destination", body.destination), "stops");
    if (!journey) throw new ApiError("NO_ROUTE", "No route over verified operational Connections");
    const chosen = journey.legs.flatMap((l) => (l.kind === "walk" ? [walkOf.get(`${l.direction}:${l.stationId}`)!] : []));

    const interchange = (at: string, fromLine: string, toLine: string) =>
      net.data.interchanges.find((x) => x.status === "operational" && x.verified && ((x.fromStationId === at && x.fromLineId === fromLine && x.toLineId === toLine) || (x.toStationId === at && x.toLineId === fromLine && x.fromLineId === toLine)))?.walkDistanceM ?? null;
    const api = toApiJourney(journey, {
      origin: { place: body.origin, point: from },
      destination: { place: body.destination, point: to },
      stations: net.stations,
      lines: net.lines,
      walkGeometry: (direction, stationId) => walkOf.get(`${direction}:${stationId}`)!.leg.geometry,
      interchangeWalkM: interchange,
    });
    return Response.json({ walkingFallback: chosen.some((w) => w.fellBack), journeys: [api], names: namesFor(api.legs, net.stations, net.lines), suggestWalkOnly: suggestWalkOnly(from, to) }, { headers: walkingHeaders() });
  });
