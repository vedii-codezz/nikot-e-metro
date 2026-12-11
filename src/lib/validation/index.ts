// Request schemas from docs/API.md, shared by Route Handlers and the client. Pure Zod: no I/O.
import { z } from "zod";
import { SERVICE_AREA_BBOX as B } from "../routing/config";

/** Marker on the Zod issue; the error helper turns it into the 422 OUT_OF_SERVICE_AREA response. */
export const OUT_OF_SERVICE_AREA = "OUT_OF_SERVICE_AREA";

const lat = z.coerce.number().min(-90).max(90);
const lon = z.coerce.number().min(-180).max(180);
const insideServiceArea = (p: { lat: number; lon: number }) =>
  p.lat >= B.minLat && p.lat <= B.maxLat && p.lon >= B.minLon && p.lon <= B.maxLon;
// Zod still runs refinements after a continuable field error (e.g. lat 91), so check validity again: malformed input
// must stay INVALID_INPUT, never OUT_OF_SERVICE_AREA.
const inArea = <T extends { lat: number; lon: number }>(p: T, ctx: z.RefinementCtx) => {
  const valid = Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;
  if (valid && !insideServiceArea(p)) ctx.addIssue({ code: "custom", message: "point is outside the service area", params: { code: OUT_OF_SERVICE_AREA } });
};

const walk = z.enum(["routed", "estimated"]).default("routed");
const id = z.string().min(1).max(64);

export const nearestQuery = z
  .object({ lat, lon, limit: z.coerce.number().int().min(1).max(5).default(3), walk })
  .superRefine(inArea);

export const searchQuery = z.object({
  q: z.string().trim().min(1).max(80),
  lang: z.enum(["en", "bn"]).default("en"),
  limit: z.coerce.number().int().min(1).max(10).default(8),
});

export const placeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("point"), lat, lon }).superRefine(inArea),
  z.object({ type: z.literal("station"), id }),
  z.object({ type: z.literal("landmark"), id }),
]);

export const journeyBody = z
  .object({
    origin: placeSchema,
    destination: placeSchema,
    // TODO(M8): fewest_interchanges and least_walking need matching weights in src/lib/routing; until then they are rejected.
    optimize: z.enum(["fewest_stops", "fewest_interchanges", "least_walking"]).default("fewest_stops")
      .refine((v) => v === "fewest_stops", "optimize value not supported yet"),
    alternatives: z.boolean().default(false), // before M8 the response holds one Journey either way
    walk,
  })
  .refine((b) => JSON.stringify(b.origin) !== JSON.stringify(b.destination), "origin equals destination");

const areaPoint = z.object({ lat, lon }).superRefine(inArea);
/** One Walking Leg to route: both ends are checked against the service area. */
export const walkBody = z.object({ from: areaPoint, to: areaPoint });

export const stationParams = z.object({ id });
export const networkQuery = z.object({ include: z.enum(["operational", "all"]).default("operational") });

export type Place = z.infer<typeof placeSchema>;
export type JourneyBody = z.infer<typeof journeyBody>;
