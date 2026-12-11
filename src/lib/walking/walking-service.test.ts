import { describe, expect, it, vi } from "vitest";
import { estimatedWalk } from "./estimated";
import type { Provider } from "./get-walking-leg";
import { createWalkingService } from "./walking-service";

const ok = { code: "Ok", routes: [{ distance: 500, geometry: { type: "LineString", coordinates: [[88.3, 22.5], [88.31, 22.51]] } }] };
const A = { lat: 22.5, lon: 88.3 };
const pt = (i: number) => ({ lat: 22.5 + i * 0.01, lon: 88.3 });

/** Fake clock: sleeping just advances time. `calls` records the clock at each router call. */
function setup(over: { fetch?: Provider["fetch"]; provider?: boolean } = {}) {
  let t = 0;
  const calls: number[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  const fetch = vi.fn(async () => {
    calls.push(t);
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await Promise.resolve();
    inFlight--;
    return over.fetch ? over.fetch("", {}) : new Response(JSON.stringify(ok));
  });
  const service = createWalkingService({
    provider: over.provider === false ? null : { baseUrl: "https://router.test", fetch },
    now: () => t,
    sleep: async (ms) => void (t += ms),
  });
  return { service, fetch, calls, advance: (ms: number) => void (t += ms), maxInFlight: () => maxInFlight };
}

describe("walking service", () => {
  it("routes, then serves the same walk (and one within ~11 m) from the cache without calling the router", async () => {
    const s = setup();
    const [first] = await s.service.walkMany([{ from: A, to: pt(1) }]);
    expect(first).toMatchObject({ leg: { mode: "routed" }, fellBack: false });
    const [again] = await s.service.walkMany([{ from: { lat: 22.50003, lon: 88.30003 }, to: pt(1) }]);
    expect(again.leg).toEqual(first.leg);
    expect(s.fetch).toHaveBeenCalledTimes(1);
    await s.service.walkMany([{ from: { lat: 22.5003, lon: 88.3 }, to: pt(1) }]); // ~33 m away: a different key
    expect(s.fetch).toHaveBeenCalledTimes(2);
  });

  it("starts router calls at least 1 s apart, in order, and estimates what does not fit in the 2500 ms budget", async () => {
    const s = setup();
    const out = await s.service.walkMany([1, 2, 3, 4, 5].map((i) => ({ from: A, to: pt(i) })));
    expect(s.calls).toEqual([0, 1000, 2000]); // a 4th call would start at 3000 > 2500
    expect(out.map((r) => r.leg.mode)).toEqual(["routed", "routed", "routed", "estimated", "estimated"]);
    expect(out.map((r) => r.fellBack)).toEqual([false, false, false, true, true]);
    expect(out[3].leg).toEqual(estimatedWalk(A, pt(4)));
  });

  it("never has two router calls in flight, even for concurrent requests", async () => {
    const s = setup();
    await Promise.all([1, 2, 3].map((i) => s.service.walkMany([{ from: A, to: pt(i) }])));
    expect(s.maxInFlight()).toBe(1);
    expect(s.calls.every((c, i) => i === 0 || c - s.calls[i - 1] >= 1000)).toBe(true);
  });

  it("shares the one router slot between concurrent requests: each leg is routed or estimated-and-flagged, never lost", async () => {
    const s = setup();
    const all = (await Promise.all([1, 2, 3].map((i) => s.service.walkMany([{ from: A, to: pt(i) }, { from: A, to: pt(i + 10) }])))).flat();
    const routed = all.filter((r) => r.leg.mode === "routed");
    expect(all).toHaveLength(6);
    expect(routed).toHaveLength(s.fetch.mock.calls.length);
    expect(s.calls).toEqual([0, 1000, 2000]); // all three requests began at t = 0, so none may start a call after 2500
    expect(all.filter((r) => r.leg.mode === "estimated").every((r) => r.fellBack)).toBe(true);
  });

  it("after a router failure skips the router for 60 s, then tries again", async () => {
    const bad = setup({ fetch: async () => new Response("", { status: 503 }) });
    const [a] = await bad.service.walkMany([{ from: A, to: pt(1) }]);
    expect(a).toMatchObject({ leg: { mode: "estimated" }, fellBack: true });
    await bad.service.walkMany([{ from: A, to: pt(2) }]);
    expect(bad.fetch).toHaveBeenCalledTimes(1); // breaker open
    bad.advance(59_000);
    await bad.service.walkMany([{ from: A, to: pt(3) }]);
    expect(bad.fetch).toHaveBeenCalledTimes(1);
    bad.advance(1_000);
    await bad.service.walkMany([{ from: A, to: pt(4) }]);
    expect(bad.fetch).toHaveBeenCalledTimes(2);
  });

  it("does not cache estimates, and skipping for the budget does not trip the breaker", async () => {
    const s = setup();
    await s.service.walkMany([1, 2, 3, 4].map((i) => ({ from: A, to: pt(i) }))); // 4th skipped for the budget
    s.advance(5000);
    const [r] = await s.service.walkMany([{ from: A, to: pt(4) }]); // not cached, router still allowed
    expect(r).toMatchObject({ leg: { mode: "routed" }, fellBack: false });
  });

  it("without a provider returns estimates, never calls anything, and is not a fallback", async () => {
    const s = setup({ provider: false });
    const [r] = await s.service.walkMany([{ from: A, to: pt(1) }]);
    expect(r).toEqual({ leg: estimatedWalk(A, pt(1)), fellBack: false });
    expect(s.fetch).not.toHaveBeenCalled();
  });
});
