// One Walking Leg, routed when possible (docs/API.md). The screens show estimates at once, then call this once per leg, one after another,
// to upgrade them: the shared walking service keeps FOSSGIS at one request per second. POST so the user's location is never in a URL.
import { ApiError, withErrors } from "@/lib/api/errors";
import { walkBody } from "@/lib/validation";
import { walkLegs, walkingHeaders } from "@/lib/walking/instance";

export const POST = (request: Request) =>
  withErrors(async () => {
    const raw: unknown = await request.json().catch(() => {
      throw new ApiError("INVALID_INPUT", "Body must be valid JSON");
    });
    const pair = walkBody.parse(raw);
    const [{ leg, fellBack }] = await walkLegs([pair], "routed");
    return Response.json({ leg, fellBack }, { headers: walkingHeaders() });
  });
