// Landmark Search (docs/API.md): Stations and Landmarks ranked together by trigram similarity.
import { withErrors } from "@/lib/api/errors";
import { mergeResults, type Hit } from "@/lib/api/search-results";
import { searchLandmarks, searchStations } from "@/lib/db/search";
import { loadGraph } from "@/lib/db/snapshot";
import { searchQuery } from "@/lib/validation";

type Row = { id: string; name_en: string; name_bn: string; lat: number; lon: number; score: number; category?: string };
const hit = (type: Hit["type"], r: Row): Hit => ({
  type, id: r.id, nameEn: r.name_en, nameBn: r.name_bn, lat: r.lat, lon: r.lon, ...(r.category && { category: r.category }), score: Number(r.score),
});

export const GET = (request: Request) =>
  withErrors(async () => {
    const q = searchQuery.parse(Object.fromEntries(new URL(request.url).searchParams));
    const net = await loadGraph();
    // Only routable Stations: a hit must be usable as a Journey end.
    const [stations, landmarks] = await Promise.all([
      searchStations(q.q, q.lang, q.limit, [...net.routableStationIds]),
      searchLandmarks(q.q, q.lang, q.limit),
    ]);
    return Response.json({ results: mergeResults(stations.map((r) => hit("station", r)), landmarks.map((r) => hit("landmark", r)), q.limit) });
  });
