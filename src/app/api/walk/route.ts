// One Walking Leg, routed when possible (docs/API.md). The screens show estimates at once, then call this once per leg, one after another,
// to upgrade them: the shared walking service keeps FOSSGIS at one request per second. POST so the user's location is never in a URL.
import { createHash, randomBytes } from "node:crypto";
import { ApiError, apiError, withErrors } from "@/lib/api/errors";
import { createRateLimiter } from "@/lib/api/rate-limit";
import { walkBody } from "@/lib/validation";
import { walkLegs, walkingHeaders } from "@/lib/walking/instance";

// Each call can cost one FOSSGIS request, so a caller gets 10 a minute (a Nearest or Journey screen needs at most 3 per view).
const limiter = createRateLimiter({ limit: 10, windowMs: 60_000, maxKeys: 5000 });
const salt = randomBytes(16); // per process: the hash cannot be reversed to an IP or matched across restarts

// Vercel sets x-forwarded-for; the first entry is the client. The IP is hashed at once and never stored, logged or returned.
function callerKey(request: Request): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(salt).update(ip).digest("hex");
}

export const POST = (request: Request) =>
  withErrors(async () => {
    // Before parsing, so invalid calls count too.
    const verdict = limiter.check(callerKey(request));
    if (!verdict.ok) return withRetryAfter(apiError("RATE_LIMITED", "Too many walking route requests; try again shortly"), verdict.retryAfterS);
    const raw: unknown = await request.json().catch(() => {
      throw new ApiError("INVALID_INPUT", "Body must be valid JSON");
    });
    const pair = walkBody.parse(raw);
    const [{ leg, fellBack }] = await walkLegs([pair], "routed");
    return Response.json({ leg, fellBack }, { headers: walkingHeaders() });
  });

const withRetryAfter = (r: Response, seconds: number) => {
  r.headers.set("retry-after", String(seconds));
  return r;
};
