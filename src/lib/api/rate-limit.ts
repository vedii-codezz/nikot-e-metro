// In-memory sliding-window limiter. Keys are opaque strings (callers pass a hash, never a raw IP); nothing here logs or exposes them.
// shortcut: per server instance (Vercel may run several, and a cold start resets it), so it only blunts abuse; upgrade to a shared store if the router budget is ever hit anyway.
export type RateLimiter = ReturnType<typeof createRateLimiter>;

export function createRateLimiter({ limit, windowMs, maxKeys, now = Date.now }: { limit: number; windowMs: number; maxKeys: number; now?: () => number }) {
  const hits = new Map<string, number[]>(); // key -> timestamps of accepted calls, oldest first; Map keeps insertion order

  const prune = (t: number) => {
    for (const [k, ts] of hits) {
      if (ts[ts.length - 1] > t - windowMs) continue; // newest call still inside the window
      hits.delete(k);
    }
  };

  return {
    check(key: string): { ok: true } | { ok: false; retryAfterS: number } {
      const t = now();
      let ts = hits.get(key);
      if (ts) ts = ts.filter((x) => x > t - windowMs);
      else {
        if (hits.size >= maxKeys) {
          prune(t);
          while (hits.size >= maxKeys) hits.delete(hits.keys().next().value!); // still full: drop the longest-idle caller
        }
        ts = [];
      }
      if (ts.length >= limit) {
        hits.delete(key); // re-insert below so recently active callers are evicted last
        hits.set(key, ts);
        return { ok: false, retryAfterS: Math.ceil((ts[0] + windowMs - t) / 1000) };
      }
      ts.push(t);
      hits.delete(key);
      hits.set(key, ts);
      return { ok: true };
    },
    size: () => hits.size,
  };
}
