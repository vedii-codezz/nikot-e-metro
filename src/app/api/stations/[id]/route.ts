// Station Details (docs/API.md). Also feeds the Station Card.
import { ApiError, withErrors } from "@/lib/api/errors";
import { loadGraph } from "@/lib/db/snapshot";
import { getEntrances, getLandmarks } from "@/lib/db/station-extras";
import { nearestStations } from "@/lib/routing/nearest";
import { stationParams } from "@/lib/validation";

export const GET = (_request: Request, ctx: { params: Promise<{ id: string }> }) =>
  withErrors(async () => {
    const { id } = stationParams.parse(await ctx.params);
    const net = await loadGraph();
    const station = net.stations.get(id);
    if (!station) throw new ApiError("NOT_FOUND", "Unknown station", { id });

    const [entrances, landmarks] = await Promise.all([getEntrances(id), getLandmarks()]);
    // Only routable Interchange rows: an unverified one would claim a link nobody confirmed. Listed once per Line you can change to.
    const interchanges = net.data.interchanges
      .filter((x) => x.status === "operational" && x.verified && (x.fromStationId === id || x.toStationId === id))
      .flatMap((x) => {
        const common = { walkDistanceM: x.walkDistanceM, notesEn: x.notesEn, notesBn: x.notesBn };
        const other = (stationId: string, lineId: string) => {
          const o = net.stations.get(stationId);
          return { toStationId: stationId, toStationNameEn: o?.nameEn ?? "", toStationNameBn: o?.nameBn ?? "", toLineId: lineId, ...common };
        };
        return [
          ...(x.fromStationId === id ? [other(x.toStationId, x.toLineId)] : []),
          ...(x.toStationId === id ? [other(x.fromStationId, x.fromLineId)] : []),
        ];
      });

    return Response.json({
      id: station.id,
      nameEn: station.nameEn,
      nameBn: station.nameBn,
      aliases: station.aliases,
      lat: station.lat,
      lon: station.lon,
      lines: net.lineIdsOf(id).map((lineId) => {
        const l = net.lines.get(lineId)!;
        return { id: l.id, nameEn: l.nameEn, nameBn: l.nameBn, colorHex: l.colorHex };
      }),
      interchanges,
      nearbyLandmarks: nearestStations(station, landmarks, 5).map(({ station: l, distanceM }) => ({ ...l, straightLineM: Math.round(distanceM) })),
      entrances,
      structure: null, // later: not collected before it is verified (DATA_MODEL)
      status: station.status,
      verified: station.verified,
    });
  });
