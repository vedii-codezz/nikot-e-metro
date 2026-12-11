import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rate-limit";

const make = (limit = 3, windowMs = 60_000, maxKeys = 1000) => {
  let t = 0;
  const rl = createRateLimiter({ limit, windowMs, maxKeys, now: () => t });
  return { rl, at: (ms: number) => void (t = ms) };
};

describe("createRateLimiter", () => {
  it("allows `limit` calls per window, then refuses with seconds to wait", () => {
    const { rl, at } = make(3);
    at(0);
    expect([rl.check("a").ok, rl.check("a").ok, rl.check("a").ok]).toEqual([true, true, true]);
    at(20_000);
    expect(rl.check("a")).toEqual({ ok: false, retryAfterS: 40 });
  });

  it("counts each caller separately", () => {
    const { rl } = make(1);
    expect(rl.check("a").ok).toBe(true);
    expect(rl.check("b").ok).toBe(true);
    expect(rl.check("a").ok).toBe(false);
  });

  it("lets calls through again once the window has passed (sliding, not a hard reset)", () => {
    const { rl, at } = make(2);
    at(0);
    rl.check("a");
    at(30_000);
    rl.check("a");
    at(60_000); // the call from t=0 has expired, the one from 30 s has not
    expect(rl.check("a").ok).toBe(true);
    expect(rl.check("a")).toMatchObject({ ok: false, retryAfterS: 30 });
  });

  it("does not count refused calls, so waiting is enough", () => {
    const { rl, at } = make(1);
    at(0);
    rl.check("a");
    for (let i = 0; i < 50; i++) rl.check("a");
    at(60_000);
    expect(rl.check("a").ok).toBe(true);
  });

  it("keeps memory bounded: expired callers are dropped, and past maxKeys the oldest go", () => {
    const { rl, at } = make(1, 60_000, 3);
    at(0);
    ["a", "b", "c"].forEach((k) => rl.check(k));
    at(1);
    rl.check("d"); // over the cap: "a" is evicted
    expect(rl.size()).toBeLessThanOrEqual(3);
    at(120_000);
    rl.check("e");
    expect(rl.size()).toBe(1); // everything else expired
  });
});
