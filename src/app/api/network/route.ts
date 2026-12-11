// Network Map data (docs/API.md). Changes only on seed or deploy, so it is cached hard at the edge.
import { withErrors } from "@/lib/api/errors";
import { networkGeoJson } from "@/lib/api/network-geojson";
import { loadGraph } from "@/lib/db/snapshot";
import { networkQuery } from "@/lib/validation";

export const GET = (request: Request) =>
  withErrors(async () => {
    const { include } = networkQuery.parse(Object.fromEntries(new URL(request.url).searchParams));
    const body = networkGeoJson(await loadGraph(), include);
    return Response.json(body, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  });
