// Nearest Station Finder (docs/API.md). POST with a JSON body, not GET: the user's location must never appear in a URL, which hosts log. Walking is routed via FOSSGIS when enabled, else estimated (ARCHITECTURE §4).
import { ApiError, withErrors } from "@/lib/api/errors";
import { loadGraph } from "@/lib/db/snapshot";
import { nearestStations } from "@/lib/routing/nearest";
import { nearestQuery } from "@/lib/validation";
import { walkLegs, walkingHeaders } from "@/lib/walking/instance";

export const POST = (request: Request) =>
  withErrors(async () => {
    const raw: unknown = await request.json().catch(() => {
      throw new ApiError("INVALID_INPUT", "Body must be valid JSON");
    });
    const q = nearestQuery.parse(raw);
    const net = await loadGraph();
    const candidates = [...net.routableStationIds].map((id) => net.stations.get(id)!);
    const nearest = nearestStations(q, candidates, q.limit);
    const walks = await walkLegs(nearest.map(({ station }) => ({ from: q, to: station })), q.walk);
    const stations = nearest.map(({ station, distanceM }, i) => ({
      id: station.id,
      nameEn: station.nameEn,
      nameBn: station.nameBn,
      lat: station.lat,
      lon: station.lon,
      lines: net.lineIdsOf(station.id).map((id) => {
        const l = net.lines.get(id)!;
        return { id: l.id, nameEn: l.nameEn, nameBn: l.nameBn, colorHex: l.colorHex };
      }),
      straightLineM: Math.round(distanceM),
      walk: walks[i].leg,
    }));
    return Response.json({ origin: { lat: q.lat, lon: q.lon }, walkingFallback: walks.some((w) => w.fellBack), stations }, { headers: walkingHeaders() });
  });
