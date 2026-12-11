import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { estimatedWalk } from "./estimated";
import { getWalkingLeg, REFERER, USER_AGENT, WALK_TIMEOUT_MS, type Provider } from "./get-walking-leg";

const from = { lat: 22.5636, lon: 88.3512 };
const to = { lat: 22.567, lon: 88.3541 };
const ok = { code: "Ok", routes: [{ distance: 604.5, duration: 483.4, geometry: { type: "LineString", coordinates: [[88.3512, 22.5636], [88.3523, 22.565], [88.3541, 22.567]] } }] };
const reply = (body: unknown, status = 200) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
const provider = (fetch: Provider["fetch"]): Provider => ({ baseUrl: "https://router.test/routed-foot/", fetch });

describe("getWalkingLeg", () => {
  it("returns a routed leg: distance and geometry from OSRM, duration from 75 m/min", async () => {
    const fetch = vi.fn(async () => reply(ok));
    const { leg, fellBack } = await getWalkingLeg(from, to, provider(fetch));
    expect(fellBack).toBe(false);
    expect(leg).toEqual({
      mode: "routed", distanceM: 605, durationS: 484, // 605 m ÷ 75 m/min, not OSRM's 483.4 s
      geometry: { type: "LineString", coordinates: [[88.3512, 22.5636], [88.3523, 22.565], [88.3541, 22.567]] },
    });
  });

  it("calls the foot route path with lon,lat order, an identifying User-Agent and a Referer", async () => {
    const fetch = vi.fn(async () => reply(ok));
    await getWalkingLeg(from, to, provider(fetch));
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://router.test/routed-foot/route/v1/foot/88.3512,22.5636;88.3541,22.567?overview=full&geometries=geojson");
    expect(init.headers).toMatchObject({ "User-Agent": USER_AGENT, Referer: REFERER });
    expect(USER_AGENT).toMatch(/^nikot-e-metro \(https:\/\/github\.com\/[^ )]+\)$/);
  });

  describe("falls back to the estimate, flagged, when routing fails", () => {
    const expected = estimatedWalk(from, to);
    const fallsBack = async (fetch: Provider["fetch"]) => {
      const r = await getWalkingLeg(from, to, provider(fetch));
      expect(r.leg).toEqual(expected);
      expect(r.leg.mode).toBe("estimated");
      expect(r.fellBack).toBe(true);
    };
    it("on HTTP 429", () => fallsBack(async () => reply("slow down", 429)));
    it("on HTTP 500 and 503", async () => {
      await fallsBack(async () => reply("", 500));
      await fallsBack(async () => reply("", 503));
    });
    it("when OSRM finds no route", () => fallsBack(async () => reply({ code: "NoRoute", message: "no" })));
    it("on a body that is not JSON or has the wrong shape", async () => {
      await fallsBack(async () => reply("<html>busy</html>"));
      await fallsBack(async () => reply({ code: "Ok", routes: [] }));
      await fallsBack(async () => reply({ code: "Ok", routes: [{ distance: "far", geometry: {} }] }));
    });
    it("on a network error", () => fallsBack(async () => Promise.reject(new TypeError("fetch failed"))));
  });

  describe("timeout", () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it("aborts after exactly 2500 ms and falls back", async () => {
      expect(WALK_TIMEOUT_MS).toBe(2500);
      let signal: AbortSignal | undefined;
      const hang = vi.fn((_url: string, init: RequestInit) => {
        signal = init.signal as AbortSignal;
        return new Promise<Response>((_, reject) => signal!.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));
      });
      let done = false;
      const p = getWalkingLeg(from, to, provider(hang)).then((r) => ((done = true), r));
      await vi.advanceTimersByTimeAsync(2499);
      expect(done).toBe(false);
      expect(signal?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const r = await p;
      expect(signal?.aborted).toBe(true);
      expect(r).toEqual({ leg: estimatedWalk(from, to), fellBack: true });
    });
  });

  it("returns the estimate without calling anything when no provider is configured", async () => {
    const r = await getWalkingLeg(from, to, null);
    expect(r).toEqual({ leg: estimatedWalk(from, to), fellBack: false });
  });
});
