// The per-server-instance walking service the Route Handlers share (limiter, cache and breaker live here), from env.
import type { Point } from "../routing/types";
import { estimatedWalk } from "./estimated";
import { providerFromEnv } from "./provider-config";
import { createWalkingService, type WalkResult } from "./walking-service";

const service = createWalkingService({
  provider: providerFromEnv(process.env),
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
});

/** `walk=estimated` never touches the router and is never a fallback (API.md "Walking fallback" step 1). */
export function walkLegs(pairs: { from: Point; to: Point }[], mode: "routed" | "estimated"): Promise<WalkResult[]> {
  return mode === "estimated" ? Promise.resolve(pairs.map((p) => ({ leg: estimatedWalk(p.from, p.to), fellBack: false }))) : service.walkMany(pairs);
}
