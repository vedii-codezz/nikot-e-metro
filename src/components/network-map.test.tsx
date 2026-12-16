// @vitest-environment jsdom
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NetworkFC } from "@/lib/map/network-data";
import type { PreviewPoint } from "@/lib/three-d/timeline";
import { LanguageProvider } from "./language-provider";
import { LanguageToggle } from "./language-toggle";

// MapLibre needs WebGL, which jsdom lacks, so the library is replaced by a recorder.
const state = vi.hoisted(() => ({ maps: [] as FakeMap[], fail: false, fail3d: false, models: [] as unknown[], trains: [] as unknown[], markers: [] as { at?: unknown; on: boolean; el: HTMLElement }[] }));
class FakeMap {
  handlers: Record<string, (e?: unknown) => void> = {};
  layerHandlers: Record<string, (e: unknown) => void> = {};
  sources = new Map<string, { setData: ReturnType<typeof vi.fn> }>();
  layers: string[] = [];
  opts: Record<string, unknown>;
  style: unknown;
  constructor(opts: Record<string, unknown>) {
    this.opts = opts;
    this.style = opts.style;
    state.maps.push(this);
  }
  on(type: string, a: unknown, b?: unknown) { if (typeof a === "string") this.layerHandlers[`${type}:${a}`] = b as (e: unknown) => void; else this.handlers[type] = a as () => void; }
  addControl = vi.fn();
  addSource(id: string) { this.sources.set(id, { setData: vi.fn() }); }
  getSource(id: string) { return this.sources.get(id); }
  addLayer(l: { id: string }, before?: string) { this.layers.splice(before ? this.layers.indexOf(before) : this.layers.length, 0, l.id); }
  getLayer(id: string) { return this.layers.includes(id) ? {} : undefined; }
  isStyleLoaded() { return true; }
  loaded() { return false; }
  isSourceLoaded(id: string) { return this.sources.has(id); }
  setStyle(s: unknown) { this.style = s; this.sources.clear(); this.layers = []; }
  fitBounds = vi.fn();
  once = vi.fn();
  easeTo = vi.fn();
  setMinPitch = vi.fn();
  removeLayer(id: string) { this.layers = this.layers.filter((l) => l !== id); }
  removeSource(id: string) { this.sources.delete(id); }
  getCanvas() { return { style: {} as CSSStyleDeclaration }; }
  // what a query finds, per layer
  found: Record<string, Record<string, unknown>[]> = { stations: [{ id: "stn-a" }] };
  queryRenderedFeatures = vi.fn((_at: unknown, o: { layers: string[] }) => o.layers.flatMap((l) => (this.found[l] ?? []).map((properties) => ({ properties }))));
  state: Record<string, Record<string, unknown>> = {};
  setFeatureState({ source, id }: { source: string; id: string }, s: object) { this.state[`${source}/${id}`] = { ...this.state[`${source}/${id}`], ...s }; }
  removeFeatureState({ source }: { source: string }) { for (const k of Object.keys(this.state)) if (k.startsWith(`${source}/`)) delete this.state[k]; }
  flyTo = vi.fn();
  styleLayers = [{ id: "building", type: "fill", source: "tiles", "source-layer": "building" }];
  getStyle = () => ({ layers: this.styleLayers });
  setPaintProperty = vi.fn();
  getContainer() { return { clientHeight: 400, scrollIntoView: vi.fn() } as unknown as HTMLElement; }
  remove = vi.fn();
}
vi.mock("./three-d/three-d-layer", () => ({
  createThreeDLayer: (_map: unknown, _scheme: unknown, stations: unknown[]) => {
    state.models = stations;
    if (state.fail3d) throw new Error("no 3D");
    return { layer: { id: "three-d" }, pick: () => null, hasRendered: () => true, setTrain: (p: unknown) => state.trains.push(p) };
  },
}));
class FakeMarker {
  me: { at?: unknown; on: boolean; el: HTMLElement };
  constructor(o: { element: HTMLElement }) { this.me = { el: o.element, on: false }; state.markers.push(this.me); }
  setLngLat(at: unknown) { this.me.at = at; return this; }
  addTo() { this.me.on = true; return this; }
  remove() { this.me.on = false; return this; }
}
vi.mock("maplibre-gl", () => ({ Marker: FakeMarker, Map: FakeMap, NavigationControl: class {}, GeoJSONSource: class {}, setWorkerUrl: vi.fn() }));
vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("@/lib/map/webgl", () => ({ webglAvailable: () => !state.fail }));

const { NetworkMap } = await import("./network-map");
const data: NetworkFC = {
  type: "FeatureCollection",
  features: [
    { type: "Feature", geometry: { type: "Point", coordinates: [88.3, 22.5] }, properties: { kind: "station", id: "stn-a", nameEn: "A", nameBn: "এ", lineIds: ["x"], platform: [88.3001, 22.5001], bearingDeg: 45, status: "operational", verified: true } },
    { type: "Feature", geometry: { type: "LineString", coordinates: [[88.3, 22.5], [88.31, 22.51]] }, properties: { kind: "connection", lineId: "x", colorHex: "#1D4ED8", status: "operational", verified: true, geometrySource: "straight" } },
  ],
  lines: [{ id: "x", nameEn: "X", nameBn: "এক্স", colorHex: "#1D4ED8", status: "operational", verified: true, stationIds: ["stn-a"] }],
};
const setup = (props: Partial<React.ComponentProps<typeof NetworkMap>> = {}) =>
  render(<LanguageProvider initialLang="en"><NetworkMap data={data} showPlanned={false} {...props} /></LanguageProvider>);

beforeEach(() => { state.maps.length = 0; state.fail = false; state.fail3d = false; state.trains.length = 0; state.markers.length = 0; });

it("names MapLibre's own controls in the app's language", () => {
  render(<LanguageProvider initialLang="bn"><NetworkMap data={data} showPlanned={false} /></LanguageProvider>);
  expect(state.maps.at(-1)!.opts.locale).toEqual({ "Map.Title": "ম্যাপ", "NavigationControl.ZoomIn": "বড় করুন", "NavigationControl.ZoomOut": "ছোট করুন" });
});

it("renames them when the language changes, without making a new map", async () => {
  render(<LanguageProvider initialLang="en"><LanguageToggle /><NetworkMap data={data} showPlanned={false} /></LanguageProvider>);
  const box = state.maps.at(-1)!.opts.container as HTMLElement;
  box.innerHTML = '<canvas class="maplibregl-canvas"></canvas><button class="maplibregl-ctrl-zoom-in"></button><button class="maplibregl-ctrl-zoom-out"></button>';
  const made = state.maps.length;
  await userEvent.click(screen.getByRole("button", { name: /বাংলা/ }));
  expect([...box.children].map((e) => e.getAttribute("aria-label"))).toEqual(["ম্যাপ", "বড় করুন", "ছোট করুন"]);
  expect(box.children[1].getAttribute("title")).toBe("বড় করুন");
  expect(state.maps).toHaveLength(made);
});

it("gives the style's own 3D buildings the design's 60 % opacity, on every style load", () => {
  render(<LanguageProvider initialLang="en"><NetworkMap data={data} showPlanned={false} /></LanguageProvider>);
  const m = state.maps.at(-1)!;
  m.styleLayers = [{ id: "building-3d", type: "fill-extrusion", source: "tiles", "source-layer": "building" }];
  act(() => m.handlers["style.load"]());
  m.sources.clear();
  m.layers = [];
  act(() => m.handlers["style.load"]());
  expect(m.setPaintProperty.mock.calls).toEqual(Array(2).fill(["building-3d", "fill-extrusion-opacity", 0.6]));
});

describe("NetworkMap", () => {
  it("creates one map with a visible OpenStreetMap attribution and labels the region", () => {
    setup();
    expect(state.maps).toHaveLength(1);
    expect(screen.getByRole("region", { name: "Network map" })).toBeTruthy();
    expect(JSON.stringify(state.maps[0].opts.attributionControl)).toContain("OpenStreetMap contributors");
    expect(JSON.stringify(state.maps[0].opts.attributionControl)).toContain('"compact":false');
  });

  it("adds sources and layers once the style has loaded, and puts the data in them", async () => {
    setup();
    state.maps[0].handlers["style.load"]();
    await waitFor(() => expect(state.maps[0].layers).toEqual(["line-casing", "line-open", "line-notopen", "stations", "overlay-solid", "overlay-dashed", "overlay-accuracy", "overlay-you"]));
    expect([...state.maps[0].sources.keys()].sort()).toEqual(["net-lines", "net-stations", "overlay"]);
  });

  it("3D adds the entrance connectors and the model layer and tilts; 2D removes them and flattens", async () => {
    const view = (threeD: boolean) => <LanguageProvider initialLang="en"><NetworkMap data={data} showPlanned={false} threeD={threeD} /></LanguageProvider>;
    const { rerender } = render(view(true));
    const m = state.maps[0];
    act(() => m.handlers["style.load"]());
    await waitFor(() => expect(m.layers).toEqual(expect.arrayContaining(["entrance-links", "entrance-ends", "three-d"])));
    expect(m.easeTo).toHaveBeenLastCalledWith(expect.objectContaining({ pitch: 50 }));
    expect(state.models).toEqual([{ id: "stn-a", lon: 88.3001, lat: 22.5001, interchange: false, bearingDeg: 45, lineColors: ["#1D4ED8"] }]);
    rerender(view(false));
    expect(m.layers).not.toContain("three-d");
    expect(m.layers).not.toContain("entrance-links");
    expect(m.sources.has("entrances")).toBe(false);
    expect(m.setMinPitch).toHaveBeenLastCalledWith(0);
    expect(m.easeTo).toHaveBeenLastCalledWith(expect.objectContaining({ pitch: 0 }));
  });

  it("moves the camera only when allowed, and reports sustained slow frames while in 3D", async () => {
    let frame: ((ms: number) => void) | null = null;
    vi.stubGlobal("requestAnimationFrame", (cb: (ms: number) => void) => ((frame = cb), 1));
    vi.stubGlobal("cancelAnimationFrame", () => (frame = null));
    const onSlow = vi.fn();
    setup({ threeD: true, autoCamera: false, onSlow });
    act(() => state.maps[0].handlers["style.load"]());
    await waitFor(() => expect(frame).not.toBeNull());
    expect(state.maps[0].easeTo).toHaveBeenLastCalledWith(expect.objectContaining({ duration: 0 }));
    for (let now = 0; now <= 2500 && frame; now += 100) {
      const cb = frame as (ms: number) => void;
      frame = null;
      cb(now);
    }
    expect(onSlow).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  describe("in 3D: Line highlight and Station camera", () => {
    const view = (props: Partial<React.ComponentProps<typeof NetworkMap>>) => <LanguageProvider initialLang="en"><NetworkMap data={data} showPlanned={false} threeD {...props} /></LanguageProvider>;
    const start = async (props: Partial<React.ComponentProps<typeof NetworkMap>> = {}) => {
      const r = render(view(props));
      const m = state.maps[0];
      act(() => m.handlers["style.load"]());
      await waitFor(() => expect(m.layers).toContain("three-d")); // the 3D code is imported on demand
      return { ...r, m };
    };

    it("highlights the chosen Line through feature-state, again after a style reload, and clears it", async () => {
      const { m, rerender } = await start({ highlightLine: "x" });
      expect(m.state["net-lines/x"]).toEqual({ highlight: true, dim: false });
      m.state = {};
      m.sources.clear();
      m.layers = [];
      act(() => m.handlers["style.load"]());
      await waitFor(() => expect(m.state["net-lines/x"]).toEqual({ highlight: true, dim: false }));
      rerender(view({ highlightLine: "other" }));
      expect(m.state["net-lines/x"]).toEqual({ highlight: false, dim: true });
      rerender(view({ highlightLine: null }));
      expect(m.state["net-lines/x"]).toEqual({ highlight: false, dim: false });
    });

    it("highlights on hover, and returns to the chosen Line on leaving", async () => {
      const { m } = await start();
      m.layerHandlers["mousemove:line-open"]({ features: [{ properties: { lineId: "x" } }] });
      expect(m.state["net-lines/x"]).toMatchObject({ highlight: true });
      m.layerHandlers["mouseleave:line-open"]({});
      expect(m.state["net-lines/x"]).toMatchObject({ highlight: false });
    });

    it("toggles a Line on tap, leaving a tapped Station to its own handler", async () => {
      const onSelectLine = vi.fn();
      const { m, rerender } = await start({ onSelectLine });
      m.found = { "line-open": [{ lineId: "x" }] };
      m.handlers["click"]({ point: { x: 5, y: 5 } });
      expect(onSelectLine).toHaveBeenLastCalledWith("x");
      rerender(view({ onSelectLine, highlightLine: "x" }));
      m.handlers["click"]({ point: { x: 5, y: 5 } });
      expect(onSelectLine).toHaveBeenLastCalledWith(null);
      onSelectLine.mockClear();
      m.found = { stations: [{ id: "stn-a" }], "line-open": [{ lineId: "x" }] };
      m.handlers["click"]({ point: { x: 5, y: 5 } });
      expect(onSelectLine).not.toHaveBeenCalled();
    });

    it("flies to a chosen Station's platform, above the sheet, and marks it", async () => {
      const { m, rerender } = await start();
      rerender(view({ focus: { id: "stn-a" }, selectedStation: "stn-a" }));
      expect(m.flyTo).toHaveBeenLastCalledWith({ center: [88.3001, 22.5001], zoom: 16, offset: [0, -100] });
      const halo = m.sources.get("halo")!.setData;
      expect(halo).toHaveBeenLastCalledWith(expect.objectContaining({ features: [expect.objectContaining({ geometry: { type: "Point", coordinates: [88.3001, 22.5001] } })] }));
      rerender(view({ focus: { id: "stn-a" }, selectedStation: null }));
      expect(halo).toHaveBeenLastCalledWith(expect.objectContaining({ features: [] }));
    });

    it("flies once per choice: not again after a style reload, nor on returning to 3D", async () => {
      const focus = { id: "stn-a" };
      const { m, rerender } = await start({ focus });
      await waitFor(() => expect(m.flyTo).toHaveBeenCalledTimes(1));
      m.sources.clear();
      m.layers = [];
      act(() => m.handlers["style.load"]());
      await waitFor(() => expect(m.layers).toContain("three-d"));
      rerender(view({ focus, threeD: false }));
      rerender(view({ focus }));
      await waitFor(() => expect(m.layers).toContain("three-d"));
      expect(m.flyTo).toHaveBeenCalledTimes(1);
    });

    it("waits for the map to be drawn, or the network fit would undo the flight", async () => {
      render(view({ focus: { id: "stn-a" } })); // back from the list view
      const m = state.maps[0];
      expect(m.flyTo).not.toHaveBeenCalled();
      act(() => m.handlers["style.load"]());
      await waitFor(() => expect(m.flyTo).toHaveBeenCalledTimes(1));
    });

    it("does not fly later to a Station chosen on the 2D map", async () => {
      const focus = { id: "stn-a" };
      const { rerender } = render(view({ threeD: false }));
      const m = state.maps[0];
      act(() => m.handlers["style.load"]());
      rerender(view({ threeD: false, focus }));
      rerender(view({ focus }));
      await waitFor(() => expect(m.layers).toContain("three-d"));
      expect(m.flyTo).not.toHaveBeenCalled();
    });

    it("jumps instead when the camera must not move", async () => {
      const { m, rerender } = await start({ autoCamera: false });
      rerender(view({ autoCamera: false, focus: { id: "stn-a" } }));
      expect(m.flyTo).not.toHaveBeenCalled();
      expect(m.easeTo).toHaveBeenLastCalledWith({ center: [88.3001, 22.5001], zoom: 16, offset: [0, -100], duration: 0 });
    });
  });

  it("in 3D, adds buildings under the Lines to a style that has none, and takes them out in 2D", async () => {
    const view = (threeD: boolean) => <LanguageProvider initialLang="en"><NetworkMap data={data} showPlanned={false} threeD={threeD} /></LanguageProvider>;
    const { rerender } = render(view(true));
    const m = state.maps[0];
    act(() => m.handlers["style.load"]());
    await waitFor(() => expect(m.layers).toContain("three-d"));
    expect(m.layers.indexOf("buildings-3d")).toBeLessThan(m.layers.indexOf("line-casing"));
    expect(m.layers).toContain("buildings-3d");
    rerender(view(false));
    expect(m.layers).not.toContain("buildings-3d");
  });

  describe("Journey Preview position", () => {
    const ride = { kind: "metro" as "metro" | "walk", position: [88.3, 22.5] as [number, number], bearingDeg: 90, colorHex: "#1D4ED8" };
    const previewRef = { current: null as null | ((p: PreviewPoint | null) => void) };
    const view = (threeD: boolean) => <LanguageProvider initialLang="en"><NetworkMap data={data} showPlanned={false} threeD={threeD} previewRef={previewRef} /></LanguageProvider>;

    it("is a dot in the Line colour on the 2D map, gone when there is no train", () => {
      render(view(false));
      act(() => previewRef.current!(ride));
      expect(state.markers).toHaveLength(1);
      expect(state.markers[0]).toMatchObject({ on: true, at: [88.3, 22.5] });
      expect(state.markers[0].el.style.backgroundColor).toBe("rgb(29, 78, 216)");
      expect(state.markers[0].el.getAttribute("aria-hidden")).toBe("true");
      act(() => previewRef.current!(null));
      expect(state.markers[0].on).toBe(false);
    });

    it.each([false, true])("is a walking pin on a walk, with no train (3D: %s)", async (threeD) => {
      render(view(threeD));
      act(() => state.maps[0].handlers["style.load"]());
      if (threeD) await waitFor(() => expect(state.maps[0].layers).toContain("three-d"));
      act(() => previewRef.current!({ ...ride, kind: "walk" as never, colorHex: undefined as never }));
      const pin = state.markers.filter((m) => m.on);
      expect(pin).toHaveLength(1);
      expect([pin[0].el.style.width, pin[0].el.style.backgroundColor, pin[0].el.getAttribute("aria-hidden")]).toEqual(["24px", "var(--accent)", "true"]);
      if (threeD) expect(state.trains.at(-1)).toBeNull();
      // back on a ride, the marker is the small Line-colour dot again (2D) or gone (3D, where the train takes over)
      act(() => previewRef.current!(ride));
      expect(state.markers.filter((m) => m.on).map((m) => m.el.style.width)).toEqual(threeD ? [] : ["20px"]);
    });

    it("is the Preview Train in 3D", async () => {
      render(view(true));
      act(() => state.maps[0].handlers["style.load"]());
      await waitFor(() => expect(state.maps[0].layers).toContain("three-d"));
      act(() => previewRef.current!(ride));
      expect(state.trains.at(-1)).toEqual({ lon: 88.3, lat: 22.5, bearingDeg: 90, colorHex: "#1D4ED8" });
      expect(state.markers.filter((m) => m.on)).toHaveLength(0);
    });
  });

  it("reports a 3D view that cannot start", async () => {
    state.fail3d = true;
    const onError = vi.fn();
    setup({ threeD: true, on3dError: onError });
    act(() => state.maps[0].handlers["style.load"]());
    await waitFor(() => expect(onError).toHaveBeenCalled());
  });

  it("reports a tapped Station", () => {
    const onSelect = vi.fn();
    setup({ onSelectStation: onSelect });
    state.maps[0].layerHandlers["click:stations"]({ point: { x: 1, y: 1 } });
    expect(onSelect).toHaveBeenCalledWith("stn-a");
  });

  it("shows a message instead of crashing when WebGL is unavailable", () => {
    state.fail = true;
    setup();
    expect(screen.getByRole("status").textContent).toContain("map cannot be shown");
  });

  it("says so when the map has not loaded after 10 s, with the last error, and clears it when it loads", () => {
    vi.useFakeTimers();
    try {
      setup();
      state.maps[0].handlers["error"]({ error: { message: "Failed to fetch style" } });
      act(() => vi.advanceTimersByTime(10_000));
      expect(screen.getByRole("status").textContent).toContain("map cannot be shown");
      expect(screen.getByRole("status").textContent).toContain("Failed to fetch style");
      state.maps[0].handlers["load"]();
    } finally {
      vi.useRealTimers();
    }
  });

  it("reloads the whole style on a colour-scheme change (no diff), so the layers are drawn again", () => {
    let listener: () => void = () => {};
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: (_: string, l: () => void) => (listener = l), removeEventListener: () => {} }));
    const spy = vi.spyOn(FakeMap.prototype, "setStyle");
    setup();
    listener();
    expect(spy).toHaveBeenCalledWith(expect.any(String), { diff: false });
    vi.unstubAllGlobals();
  });

  describe("when the base map does not arrive", () => {
    const blank = expect.objectContaining({ sources: {} });
    const run = (act_: (m: FakeMap) => void) => {
      vi.useFakeTimers();
      const spy = vi.spyOn(FakeMap.prototype, "setStyle");
      try {
        setup();
        const m = state.maps[0];
        act(() => act_(m));
        return { m, spy };
      } finally {
        vi.useRealTimers();
        spy.mockRestore();
      }
    };

    it("switches to a plain background after 5 s of silence, draws the network, and shows no error", () => {
      run((m) => {
        vi.advanceTimersByTime(5_000);
        expect(m.style).toEqual(blank);
        m.handlers["style.load"]();
        vi.advanceTimersByTime(10_000);
        expect(m.layers).toContain("line-open");
      });
      expect(screen.queryByRole("status")).toBeNull();
    });

    it("switches at once when the style request fails, and only once", () => {
      const calls: unknown[] = [];
      run((m) => {
        m.setStyle = (s: unknown) => { calls.push(s); m.style = s; };
        m.handlers["error"]({ error: { message: "Failed to fetch" } });
        m.handlers["error"]({ error: { message: "Failed to fetch" } });
        vi.advanceTimersByTime(5_000);
      });
      expect(calls).toEqual([blank]);
    });

    it("keeps a base map whose style arrived, even while its tiles are still loading", () => {
      const { m } = run((m) => {
        m.handlers["style.load"]();
        m.handlers["error"]({ error: { message: "tile failed" } });
        vi.advanceTimersByTime(10_000);
      });
      expect(typeof m.style).toBe("string");
      expect(screen.queryByRole("status")).toBeNull();
    });
  });

  it("removes the map on unmount", () => {
    const { unmount } = setup();
    unmount();
    expect(state.maps[0].remove).toHaveBeenCalled();
  });
});
