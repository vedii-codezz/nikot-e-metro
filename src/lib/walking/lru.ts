// Small per-instance LRU with a TTL (docs/ARCHITECTURE.md §4). `now` is injected so tests need no real clock.
export class LruCache<K, V> {
  private readonly map = new Map<K, { value: V; expires: number }>(); // Map keeps insertion order: first key = least recently used

  constructor(private readonly opts: { max: number; ttlMs: number; now: () => number }) {
    if (opts.max < 1) throw new RangeError("max must be at least 1");
  }

  get size() {
    return this.map.size;
  }

  get(key: K): V | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    if (this.opts.now() >= e.expires) {
      this.map.delete(key);
      return undefined;
    }
    this.map.delete(key); // re-insert: now the most recently used
    this.map.set(key, e);
    return e.value;
  }

  set(key: K, value: V): void {
    this.map.delete(key);
    const entry = { value, expires: this.opts.now() + this.opts.ttlMs };
    this.map.set(key, entry);
    // The privacy note promises "up to 1 hour": drop it then, not only when it is next read. unref: never keeps the process alive.
    setTimeout(() => this.map.get(key) === entry && this.map.delete(key), this.opts.ttlMs).unref?.();
    if (this.map.size > this.opts.max) this.map.delete(this.map.keys().next().value as K);
  }
}
