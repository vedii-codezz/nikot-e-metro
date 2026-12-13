// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PreviewPoint } from "@/lib/three-d/timeline";
import { LanguageProvider } from "../language-provider";

// The map is replaced by a recorder of what the preview tells it to show.
const shown = vi.hoisted(() => [] as (PreviewPoint | null)[]);
const map = vi.hoisted(() => ({ onSlow: undefined as (() => void) | undefined }));
vi.mock("@/lib/map/webgl", () => ({ webglAvailable: () => true }));
vi.mock("../network-map-lazy", async () => {
  const { useEffect } = await import("react");
  return {
    NetworkMapLazy: ({ previewRef, threeD, onSlow }: { previewRef: { current: ((p: PreviewPoint | null) => void) | null }; threeD: boolean; onSlow?: () => void }) => {
      map.onSlow = onSlow;
      useEffect(() => {
        previewRef.current = (p) => shown.push(p);
      });
      return <div data-testid="map" data-3d={String(threeD)} />;
    },
  };
});
const { JourneyPreview } = await import("./journey-preview");

// Fictional: a routed walk, then a ride twice as long on Line X.
const legs = [
  { kind: "walk" as const, mode: "routed" as const, coordinates: [[88.3, 22.5], [88.3, 22.51]] as [number, number][], step: "Walk to Station A" },
  { kind: "metro" as const, lineId: "x", colorHex: "#1D4ED8", coordinates: [[88.3, 22.51], [88.3, 22.53]] as [number, number][], step: "X Line: Station A → Station C" },
];
const overlay = { lines: [] };

let frame: ((ms: number) => void) | null = null;
const tick = (ms: number) => act(() => { const cb = frame; frame = null; cb?.(ms); });
beforeEach(() => {
  shown.length = 0;
  frame = null;
  vi.stubGlobal("requestAnimationFrame", (cb: (ms: number) => void) => ((frame = cb), 1));
  vi.stubGlobal("cancelAnimationFrame", () => (frame = null));
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ type: "FeatureCollection", features: [], lines: [] }))));
});
afterEach(() => vi.unstubAllGlobals());

const setup = async (list = legs, lang: "en" | "bn" = "en") => {
  render(<LanguageProvider initialLang={lang}><JourneyPreview legs={list} overlay={overlay} /></LanguageProvider>);
  await screen.findByTestId("map");
};
const slider = () => screen.getByRole("slider") as HTMLInputElement;

describe("JourneyPreview", () => {
  it.each([["en", "Journey preview – not live"], ["bn", "যাত্রার প্রিভিউ – লাইভ নয়"]] as const)("always says it is not live (%s)", async (lang, text) => {
    await setup(legs, lang);
    expect(screen.getByTestId("not-live").textContent).toBe(text);
    expect(screen.getAllByRole("status").filter((e) => e.textContent === text)).toHaveLength(1); // announced once
  });

  it("announces a fallback from a region that was already there", async () => {
    await setup();
    const regions = screen.getAllByRole("status");
    expect(regions.map((e) => e.textContent)).toEqual(["Journey preview – not live", ""]);
    act(() => map.onSlow!());
    expect(regions[1].textContent).toContain("running slowly");
  });

  it("steps the slider by 1 % from the keyboard", async () => {
    await setup();
    expect(slider().step).toBe("10");
  });

  it("opens in 3D and never plays by itself", async () => {
    await setup();
    expect(screen.getByTestId("map").getAttribute("data-3d")).toBe("true");
    expect(frame).toBeNull();
    expect(slider().value).toBe("0");
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
  });

  it("plays, pauses and restarts; a walking pin on the routed walk, then the train in the Line colour", async () => {
    await setup();
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    tick(1000); // first frame: the clock starts
    tick(2000); // 1 s in: still walking
    expect(shown.at(-1)).toMatchObject({ kind: "walk", bearingDeg: 0 });
    expect(shown.at(-1)!.position[1]).toBeCloseTo(22.505, 3); // half way along the walk
    expect(screen.getByTestId("step").textContent).toBe("Walk to Station A");
    tick(4500); // past a third of 5 s (3.3 km at 1.5 s per km is under the 6 s floor)
    expect(shown.at(-1)).toMatchObject({ kind: "metro", colorHex: "#1D4ED8", bearingDeg: 0 });
    expect(screen.getByTestId("step").textContent).toBe("X Line: Station A → Station C");
    expect(slider().getAttribute("aria-valuetext")).toBe("X Line: Station A → Station C");
    await userEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(frame).toBeNull();
    expect(Number(slider().value)).toBeGreaterThan(300);
    await userEvent.click(screen.getByRole("button", { name: "Restart" }));
    expect(slider().value).toBe("0");
  });

  it("never moves anything along an estimated walk", async () => {
    await setup([{ ...legs[0], mode: "estimated" as never }, legs[1]]);
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    for (let ms = 1000; ms <= 8000; ms += 500) tick(ms);
    expect(shown.filter((p) => p?.kind === "walk")).toEqual([]);
  });

  it("stops at the end, and Play starts over", async () => {
    await setup();
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    tick(1000);
    tick(60_000);
    expect(slider().value).toBe("1000");
    expect(frame).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(slider().value).toBe("0");
  });

  it("shows no clock time or duration", async () => {
    await setup();
    expect(document.body.textContent).not.toMatch(/\d+\s*(s|sec|min|minutes?)\b|\d{1,2}:\d{2}/);
  });

  it("says so when there is nothing to animate", async () => {
    await setup([{ ...legs[0], mode: "estimated" as never }]);
    expect((screen.getByRole("button", { name: "Play" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/nothing to animate/)).toBeTruthy();
  });

  it("opens on the 2D map under reduced motion, with a notice, and can be switched to 3D", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduced-motion"), addEventListener: () => {}, removeEventListener: () => {} }));
    await setup();
    expect(screen.getByTestId("map").getAttribute("data-3d")).toBe("false");
    expect(screen.getByText(/Motion is reduced/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "3D" }));
    expect(screen.getByTestId("map").getAttribute("data-3d")).toBe("true");
  });
});
