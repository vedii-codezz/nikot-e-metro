// One Walking Leg: routed via the FOSSGIS OSRM foot router, else the Haversine × 1.3 estimate (docs/ARCHITECTURE.md §4).
// Rate limits, caching and the outage breaker are layered on top of this in walking-service.ts.
import { z } from "zod";
import type { Point } from "../routing/types";
import { estimatedWalk, walkDurationS, type LineString } from "./estimated";

export const WALK_TIMEOUT_MS = 2500;
// Identifies the app to FOSSGIS (their terms reject library user agents). Generic: app name + repo URL, no personal data.
export const REPO_URL = "https://github.com/vedii-codezz/nikot-e-metro";
export const USER_AGENT = `nikot-e-metro (${REPO_URL})`;
export const REFERER = REPO_URL;

export type WalkingLeg = { mode: "estimated" | "routed"; distanceM: number; durationS: number; geometry: LineString };
export type Provider = { baseUrl: string; fetch?: (url: string, init: RequestInit) => Promise<Response> };

const osrmRoute = z.object({
  code: z.literal("Ok"),
  routes: z.array(z.object({ distance: z.number().nonnegative(), geometry: z.object({ type: z.literal("LineString"), coordinates: z.array(z.array(z.number()).min(2)).min(2) }) })).min(1),
});

async function routed(from: Point, to: Point, provider: Provider): Promise<WalkingLeg> {
  const url = `${provider.baseUrl.replace(/\/+$/, "")}/route/v1/foot/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WALK_TIMEOUT_MS); // setTimeout, not AbortSignal.timeout: testable with fake timers
  try {
    const res = await (provider.fetch ?? fetch)(url, { headers: { "User-Agent": USER_AGENT, Referer: REFERER }, signal: controller.signal });
    if (!res.ok) throw new Error(`walking router HTTP ${res.status}`);
    const route = osrmRoute.parse(await res.json()).routes[0];
    const distanceM = Math.round(route.distance);
    return {
      mode: "routed",
      distanceM,
      durationS: walkDurationS(distanceM),
      geometry: { type: "LineString", coordinates: route.geometry.coordinates.map(([lon, lat]) => [lon, lat] as [number, number]) },
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * `fellBack` is true only when a router was configured and failed (timeout, non-2xx, 429, no route, bad body):
 * the Walking Leg is then the estimate. Never throws for router problems (API.md: never a 5xx because of walking).
 */
export async function getWalkingLeg(from: Point, to: Point, provider: Provider | null): Promise<{ leg: WalkingLeg; fellBack: boolean }> {
  if (!provider) return { leg: estimatedWalk(from, to), fellBack: false };
  try {
    return { leg: await routed(from, to, provider), fellBack: false };
  } catch {
    return { leg: estimatedWalk(from, to), fellBack: true };
  }
}
