import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG } from "./config";
import { AVATAR_KEY, deleteAvatar, discardCorruptAvatar, isSkipped, loadAvatar, saveAvatar, SKIPPED_KEY, skipAvatar } from "./storage";

const fake = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const refusing = () => {
  const no = () => { throw new DOMException("no", "QuotaExceededError"); };
  return { getItem: no, setItem: no, removeItem: no };
};
afterEach(() => vi.unstubAllGlobals());

describe("avatar storage", () => {
  it("saves and loads", () => {
    const s = fake();
    expect(saveAvatar(DEFAULT_CONFIG, s)).toBe(true);
    expect([...s.m.keys()]).toEqual(["nem.avatar.v1"]);
    expect(loadAvatar(s)).toEqual({ config: DEFAULT_CONFIG, corrupt: false });
  });

  it("has no avatar when nothing is saved", () => {
    expect(loadAvatar(fake())).toEqual({ config: null, corrupt: false });
  });

  it.each(["", "{not json", "null", '"text"', JSON.stringify({ ...DEFAULT_CONFIG, skinTone: "tone-9" })])("ignores saved data that is not an avatar (%s), and says so", (raw) => {
    const s = fake();
    s.m.set(AVATAR_KEY, raw);
    expect(loadAvatar(s)).toEqual({ config: null, corrupt: true });
  });

  it("discards only the bad value, so a Skip still holds (Q46)", () => {
    const s = fake();
    s.m.set(AVATAR_KEY, "{not json");
    skipAvatar(s);
    discardCorruptAvatar(s);
    expect([loadAvatar(s), isSkipped(s)]).toEqual([{ config: null, corrupt: false }, true]);
  });

  it("deletes the avatar and the skip flag", () => {
    const s = fake();
    saveAvatar(DEFAULT_CONFIG, s);
    skipAvatar(s);
    expect([isSkipped(s), s.m.get(SKIPPED_KEY)]).toEqual([true, "1"]);
    deleteAvatar(s);
    expect([s.m.size, isSkipped(s)]).toEqual([0, false]);
  });

  it.each([["storage refuses", refusing()], ["there is no storage", null]])("never throws when %s", (_, s) => {
    expect(loadAvatar(s)).toEqual({ config: null, corrupt: false });
    expect(saveAvatar(DEFAULT_CONFIG, s)).toBe(false);
    expect(() => { skipAvatar(s); discardCorruptAvatar(s); deleteAvatar(s); }).not.toThrow();
    expect(isSkipped(s)).toBe(false);
  });

  it("uses the browser's localStorage by default, even when reading that property throws", () => {
    const s = fake();
    vi.stubGlobal("localStorage", s);
    saveAvatar(DEFAULT_CONFIG);
    expect(s.m.has(AVATAR_KEY)).toBe(true);
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get: () => { throw new DOMException("blocked", "SecurityError"); } });
    expect(loadAvatar()).toEqual({ config: null, corrupt: false });
  });
});
