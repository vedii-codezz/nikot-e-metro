// The per-server-instance walking service the Route Handlers share (limiter, cache and breaker live here), from env.
import type { Point } from "../routing/types";
import { estimatedWalk } from "./estimated";
import { getDefaultResultOrder } from "node:dns";
import { describeProvider } from "./provider-config";
import { createWalkingService, type WalkResult } from "./walking-service";

const status = describeProvider(process.env);
// One line per server instance, so the function log says whether routed walking is on and which DNS order Node uses. No request data.
console.info(`walking provider ${status.reason}; dns order ${getDefaultResultOrder()}`);

/** Response header for Nearest and Journey: shows from outside whether routed walking is enabled on this deployment, and if not, why.
 *  The reason names the setting, never its value, so it holds no secret. */
export const walkingHeaders = (): Record<string, string> => ({ "x-walking": status.provider ? "routed-enabled" : `estimated-only; ${status.reason}` });

const service = createWalkingService({
  provider: status.provider,
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
});

/** `walk=estimated` never touches the router and is never a fallback (API.md "Walking fallback" step 1). */
export function walkLegs(pairs: { from: Point; to: Point }[], mode: "routed" | "estimated"): Promise<WalkResult[]> {
  return mode === "estimated" ? Promise.resolve(pairs.map((p) => ({ leg: estimatedWalk(p.from, p.to), fellBack: false }))) : service.walkMany(pairs);
}
