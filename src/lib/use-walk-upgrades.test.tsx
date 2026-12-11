// @vitest-environment jsdom
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useWalkUpgrades } from "./use-walk-upgrades";

const target = (key: string) => ({ key, from: { lat: 22.5, lon: 88.3 }, to: { lat: 22.51, lon: 88.31 } });
const routed = (d: number) => ({ leg: { mode: "routed", distanceM: d, durationS: 60, geometry: { type: "LineString", coordinates: [] } }, fellBack: false });
const est = (fellBack: boolean) => ({ leg: { mode: "estimated", distanceM: 9, durationS: 9, geometry: { type: "LineString", coordinates: [] } }, fellBack });
afterEach(() => vi.unstubAllGlobals());

function stubFetch(...replies: unknown[]) {
  const f = vi.fn();
  replies.forEach((r) => f.mockResolvedValueOnce(new Response(JSON.stringify(r))));
  vi.stubGlobal("fetch", f);
  return f;
}

describe("useWalkUpgrades", () => {
  it("asks for one leg at a time, in order, and reports each as it arrives", async () => {
    const f = stubFetch(routed(100), routed(200));
    const { result } = renderHook(() => useWalkUpgrades("k1", [target("a"), target("b")]));
    await waitFor(() => expect(Object.keys(result.current.done)).toEqual(["a", "b"]));
    expect(result.current.done.a.distanceM).toBe(100);
    expect(result.current.done.b.distanceM).toBe(200);
    expect(result.current.last).toBe("b");
    expect(result.current.fellBack).toBe(false);
    expect(f).toHaveBeenCalledTimes(2);
    expect(f.mock.calls[0][0]).toBe("/api/walk");
    expect(JSON.parse((f.mock.calls[0][1] as RequestInit).body as string)).toEqual({ from: target("a").from, to: target("a").to });
  });

  it("never fires two requests at once", async () => {
    let active = 0;
    let peak = 0;
    vi.stubGlobal("fetch", vi.fn(async () => {
      peak = Math.max(peak, ++active);
      await new Promise((r) => setTimeout(r, 20));
      active--;
      return new Response(JSON.stringify(routed(1)));
    }));
    const { result } = renderHook(() => useWalkUpgrades("k2", [target("a"), target("b"), target("c")]));
    await waitFor(() => expect(Object.keys(result.current.done)).toHaveLength(3));
    expect(peak).toBe(1);
  });

  it("stops after the first answer when routing is simply off (estimated, no fallback), so no pointless calls", async () => {
    const f = stubFetch(est(false), routed(5));
    const { result } = renderHook(() => useWalkUpgrades("k3", [target("a"), target("b")]));
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 50));
    expect(f).toHaveBeenCalledTimes(1);
    expect(result.current.fellBack).toBe(false);
  });

  it("keeps going when one leg fell back (that leg stays an estimate) and flags the fallback", async () => {
    stubFetch(est(true), routed(300));
    const { result } = renderHook(() => useWalkUpgrades("k4", [target("a"), target("b")]));
    await waitFor(() => expect(result.current.done.b?.distanceM).toBe(300));
    expect(result.current.fellBack).toBe(true);
  });

  it("stops quietly on a network or server error, leaving the estimates in place", async () => {
    const f = vi.fn().mockResolvedValue(new Response("{}", { status: 500 }));
    vi.stubGlobal("fetch", f);
    const { result } = renderHook(() => useWalkUpgrades("k5", [target("a"), target("b")]));
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 50));
    expect(f).toHaveBeenCalledTimes(1);
    expect(result.current.done).toEqual({});
  });

  it("does nothing while the id is null, and starts over for a new id", async () => {
    const f = stubFetch(routed(1), routed(2));
    const { result, rerender } = renderHook(({ id }: { id: string | null }) => useWalkUpgrades(id, [target("a")]), { initialProps: { id: null as string | null } });
    expect(f).not.toHaveBeenCalled();
    rerender({ id: "x" });
    await waitFor(() => expect(result.current.done.a?.distanceM).toBe(1));
    rerender({ id: "y" });
    expect(result.current.done).toEqual({}); // old results are not shown for the new place
    await waitFor(() => expect(result.current.done.a?.distanceM).toBe(2));
  });
});
