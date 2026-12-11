// Nearest Station Finder (docs/API.md). Estimated walking only until M5.
import { withErrors } from "@/lib/api/errors";
import { loadGraph } from "@/lib/db/snapshot";
import { nearestStations } from "@/lib/routing/nearest";
import { nearestQuery } from "@/lib/validation";
import { estimatedWalk } from "@/lib/walking/estimated";

export const GET = (request: Request) =>
  withErrors(async () => {
    const q = nearestQuery.parse(Object.fromEntries(new URL(request.url).searchParams));
    const net = await loadGraph();
    // shortcut: walk=routed is treated as estimated and walkingFallback stays false; M5 adds the FOSSGIS router and the real fallback flag.
    const candidates = [...net.routableStationIds].map((id) => net.stations.get(id)!);
    const stations = nearestStations(q, candidates, q.limit).map(({ station, distanceM }) => ({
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
      walk: estimatedWalk(q, station),
    }));
    return Response.json({ origin: { lat: q.lat, lon: q.lon }, walkingFallback: false, stations });
  });
