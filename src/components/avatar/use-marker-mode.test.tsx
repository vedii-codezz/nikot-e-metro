// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG } from "@/lib/avatar/config";
import { useMarkerMode } from "./use-marker-mode";

vi.mock("@/lib/map/webgl", () => ({ webglAvailable: () => true }));
afterEach(() => vi.unstubAllGlobals());

it("steps down 3D → sprite → Pin Fallback, with the frame rate each step needs", () => {
  const { result } = renderHook(() => useMarkerMode(DEFAULT_CONFIG));
  expect([result.current.mode, result.current.minFps]).toEqual(["3d", 30]);
  act(() => result.current.onSlow());
  expect([result.current.mode, result.current.minFps]).toEqual(["sprite", 20]);
  act(() => result.current.onSlow());
  expect(result.current.mode).toBe("pin");
});

it("is the Pin Fallback under reduced motion", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  expect(renderHook(() => useMarkerMode(DEFAULT_CONFIG)).result.current.mode).toBe("pin");
});
