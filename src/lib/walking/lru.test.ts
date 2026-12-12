import { describe, expect, it, vi } from "vitest";
import { LruCache } from "./lru";

describe("LruCache", () => {
  it("stores and returns values", () => {
    const c = new LruCache<string, number>({ max: 2, ttlMs: 1000, now: () => 0 });
    c.set("a", 1);
    expect(c.get("a")).toBe(1);
    expect(c.get("zzz")).toBeUndefined();
  });

  it("evicts the least recently used entry beyond max; a read counts as use", () => {
    const c = new LruCache<string, number>({ max: 2, ttlMs: 1000, now: () => 0 });
    c.set("a", 1);
    c.set("b", 2);
    c.get("a"); // b is now the oldest
    c.set("c", 3);
    expect([c.get("a"), c.get("b"), c.get("c")]).toEqual([1, undefined, 3]);
    expect(c.size).toBe(2);
  });

  it("drops an entry when its TTL ends even if nobody asks for it again", () => {
    vi.useFakeTimers();
    try {
      const c = new LruCache<string, number>({ max: 5, ttlMs: 1000, now: Date.now });
      c.set("a", 1);
      vi.advanceTimersByTime(999);
      expect(c.size).toBe(1);
      vi.advanceTimersByTime(1);
      expect(c.size).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("expires entries after the TTL, exactly at the boundary", () => {
    let t = 0;
    const c = new LruCache<string, number>({ max: 5, ttlMs: 1000, now: () => t });
    c.set("a", 1);
    t = 999;
    expect(c.get("a")).toBe(1);
    t = 1000;
    expect(c.get("a")).toBeUndefined();
    expect(c.size).toBe(0);
  });

  it("overwriting a key refreshes its value and TTL", () => {
    let t = 0;
    const c = new LruCache<string, number>({ max: 5, ttlMs: 1000, now: () => t });
    c.set("a", 1);
    t = 900;
    c.set("a", 2);
    t = 1500;
    expect(c.get("a")).toBe(2);
  });

  it("rejects a max below 1", () => {
    expect(() => new LruCache({ max: 0, ttlMs: 1, now: () => 0 })).toThrow(RangeError);
  });
});
