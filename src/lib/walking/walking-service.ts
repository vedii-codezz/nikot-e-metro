// Walking Legs for one API request, within the FOSSGIS terms (docs/ARCHITECTURE.md §4): one router call at a time, starts at
// least 1 s apart, a 2500 ms budget per request, a 60 s breaker after a failure, an LRU for routed results. The clock and
// sleep are injected so tests are deterministic. `shortcut:` state is per server instance; several instances can together
// exceed 1 request/s, so self-host the router before traffic grows.
import type { Point } from "../routing/types";
import { LruCache } from "./lru";
import { getWalkingLeg, type Provider, type WalkingLeg } from "./get-walking-leg";
import { estimatedWalk } from "./estimated";

export const MIN_GAP_MS = 1000; // FOSSGIS: maximum one request per second
export const REQUEST_BUDGET_MS = 2500;
export const BREAKER_MS = 60_000;
const CACHE = { max: 500, ttlMs: 3_600_000 };

export type WalkResult = { leg: WalkingLeg; fellBack: boolean };
type Opts = { provider: Provider | null; now: () => number; sleep: (ms: number) => Promise<void> };

const r4 = (n: number) => n.toFixed(4); // ~11 m: also the only place a user coordinate is kept (memory only, never logged)
const keyOf = (a: Point, b: Point) => `${r4(a.lat)},${r4(a.lon)}>${r4(b.lat)},${r4(b.lon)}`;

export function createWalkingService({ provider, now, sleep }: Opts) {
  const cache = new LruCache<string, WalkingLeg>({ ...CACHE, now });
  let tail: Promise<unknown> = Promise.resolve(); // serialises router calls across requests (one connection)
  let lastStart = -Infinity;
  let breakerUntil = 0;

  /** Runs `job` alone, no earlier than MIN_GAP_MS after the previous start; null when that would pass the deadline. */
  const turn = <T>(deadline: number, job: () => Promise<T>): Promise<T | null> => {
    const run = tail.then(async () => {
      const startAt = Math.max(now(), lastStart + MIN_GAP_MS);
      if (startAt > deadline) return null;
      await sleep(startAt - now());
      lastStart = now();
      return job();
    });
    tail = run.catch(() => undefined);
    return run;
  };

  async function walkOne(from: Point, to: Point, deadline: number): Promise<WalkResult> {
    if (!provider) return { leg: estimatedWalk(from, to), fellBack: false };
    const key = keyOf(from, to);
    const hit = cache.get(key);
    if (hit) return { leg: hit, fellBack: false };
    if (now() < breakerUntil) return { leg: estimatedWalk(from, to), fellBack: true };
    const res = await turn(deadline, async () => {
      if (now() < breakerUntil) return null; // another request tripped it while we queued
      const r = await getWalkingLeg(from, to, provider);
      if (r.fellBack) breakerUntil = now() + BREAKER_MS;
      else cache.set(key, r.leg);
      return r;
    });
    return res ?? { leg: estimatedWalk(from, to), fellBack: true }; // out of budget (or breaker): estimate, not a router failure
  }

  return {
    /** Walks in the given order; the budget starts now. Results line up with `pairs`. */
    async walkMany(pairs: { from: Point; to: Point }[]): Promise<WalkResult[]> {
      const deadline = now() + REQUEST_BUDGET_MS;
      const out: WalkResult[] = [];
      for (const p of pairs) out.push(await walkOne(p.from, p.to, deadline));
      return out;
    },
  };
}
