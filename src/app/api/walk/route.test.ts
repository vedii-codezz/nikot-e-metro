import { beforeEach, describe, expect, it, vi } from "vitest";

const walkLegs = vi.fn();
vi.mock("@/lib/walking/instance", () => ({ walkLegs: (...a: unknown[]) => walkLegs(...a), walkingHeaders: () => ({ "x-walking": "routed-enabled" }) }));
const routeModule = await import("./route");
const { POST } = routeModule;
const post = (body: unknown) => POST(new Request("http://t/api/walk", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
const leg = { mode: "routed", distanceM: 77, durationS: 62, geometry: { type: "LineString", coordinates: [[88.3, 22.5], [88.31, 22.51]] } };
const ok = { from: { lat: 22.5, lon: 88.3 }, to: { lat: 22.51, lon: 88.31 } };

beforeEach(() => walkLegs.mockReset().mockResolvedValue([{ leg, fellBack: false }]));

describe("POST /api/walk", () => {
  it("routes one Walking Leg (routed mode) and returns it with the fallback flag and the x-walking header", async () => {
    const r = await post(ok);
    expect(r.status).toBe(200);
    expect(r.headers.get("x-walking")).toBe("routed-enabled");
    expect(await r.json()).toEqual({ leg, fellBack: false });
    expect(walkLegs).toHaveBeenCalledWith([ok], "routed");
  });

  it("reports fellBack when the router failed and the leg is an estimate", async () => {
    walkLegs.mockResolvedValue([{ leg: { ...leg, mode: "estimated" }, fellBack: true }]);
    const j = await (await post(ok)).json();
    expect(j).toMatchObject({ fellBack: true, leg: { mode: "estimated" } });
  });

  it("rejects non-JSON and invalid points with INVALID_INPUT", async () => {
    for (const body of ["nope", { from: ok.from }, { ...ok, to: { lat: "x", lon: 88.3 } }]) {
      const r = await post(body);
      expect(r.status).toBe(400);
      expect((await r.json()).error.code).toBe("INVALID_INPUT");
    }
    expect(walkLegs).not.toHaveBeenCalled();
  });

  it("rejects points outside the service area with 422, so the router is never asked about them", async () => {
    const r = await post({ ...ok, to: { lat: 10, lon: 10 } });
    expect(r.status).toBe(422);
    expect((await r.json()).error.code).toBe("OUT_OF_SERVICE_AREA");
    expect(walkLegs).not.toHaveBeenCalled();
  });

  it("is POST only, so coordinates never sit in a URL", () => {
    expect((routeModule as Record<string, unknown>).GET).toBeUndefined();
  });
});
