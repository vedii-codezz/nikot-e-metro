// Nearest Station Finder (docs/API.md). Walking is routed via FOSSGIS when enabled, else estimated (ARCHITECTURE §4).
import { withErrors } from "@/lib/api/errors";
import { loadGraph } from "@/lib/db/snapshot";
import { nearestStations } from "@/lib/routing/nearest";
import { nearestQuery } from "@/lib/validation";
import { walkLegs } from "@/lib/walking/instance";

export const GET = (request: Request) =>
  withErrors(async () => {
    const q = nearestQuery.parse(Object.fromEntries(new URL(request.url).searchParams));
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
    return Response.json({ origin: { lat: q.lat, lon: q.lon }, walkingFallback: walks.some((w) => w.fellBack), stations });
  });
