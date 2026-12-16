import { describe, expect, it } from "vitest";
import { buildingExtrusion, networkLayers, overlayCollection, overlayLayers, prepareNetwork, statusGroup, type NetworkFC } from "./network-data";

// Fictional fixture. x: a-b-c (open, Yellow-like colour). y: b-d, d is under construction. z: planned.
const st = (id: string, lineIds: string[], status = "operational", verified = true) => ({
  type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [88.3, 22.5] as [number, number] },
  properties: { kind: "station" as const, id, nameEn: id.toUpperCase(), nameBn: `${id}-bn`, lineIds, status, verified },
});
const cn = (lineId: string, colorHex: string, status = "operational", verified = true) => ({
  type: "Feature" as const, geometry: { type: "LineString" as const, coordinates: [[88.3, 22.5], [88.31, 22.51]] as [number, number][] },
  properties: { kind: "connection" as const, lineId, colorHex, status, verified, geometrySource: "straight" },
});
const fc: NetworkFC = {
  type: "FeatureCollection",
  features: [st("a", ["x"]), st("b", ["x", "y"]), st("d", ["y"], "under_construction"), st("p", ["z"], "planned"), st("u", ["x"], "operational", false), cn("x", "#FACC15"), cn("y", "#1D4ED8", "under_construction"), cn("z", "#7E22CE", "planned")],
  lines: [
    { id: "x", nameEn: "X Line", nameBn: "এক্স", colorHex: "#FACC15", status: "operational", verified: true, stationIds: ["a", "b"] },
    { id: "y", nameEn: "Y Line", nameBn: "ওয়াই", colorHex: "#1D4ED8", status: "operational", verified: true, stationIds: ["b", "d"] },
    { id: "z", nameEn: "Z Line", nameBn: "জেড", colorHex: "#7E22CE", status: "planned", verified: true, stationIds: ["p"] },
  ],
};

describe("statusGroup", () => {
  it("separates open, under construction, planned, closed and not-yet-verified", () => {
    expect(statusGroup("operational", true)).toBe("open");
    expect(statusGroup("under_construction", true)).toBe("under_construction");
    expect(statusGroup("planned", true)).toBe("planned");
    expect(statusGroup("closed", true)).toBe("closed");
    expect(statusGroup("operational", false)).toBe("unverified");
    expect(statusGroup("planned", false)).toBe("planned"); // the status says more than the flag
  });
});

describe("prepareNetwork", () => {
  it("hides everything that is not open by default", () => {
    const n = prepareNetwork(fc, false);
    expect(n.stations.features.map((f) => f.properties.id)).toEqual(["a", "b"]);
    expect(n.connections.features.map((f) => f.properties.lineId)).toEqual(["x"]);
    expect(n.groupsPresent).toEqual([]);
  });

  it("with Show planned adds the rest, each marked with its group, and reports which groups exist for the legend", () => {
    const n = prepareNetwork(fc, true);
    expect(n.stations.features.map((f) => [f.properties.id, f.properties.group])).toEqual([["a", "open"], ["b", "open"], ["d", "under_construction"], ["p", "planned"], ["u", "unverified"]]);
    expect(n.groupsPresent.sort()).toEqual(["planned", "under_construction", "unverified"]);
  });

  it("flags Interchange Stations (more than one Line) and colours each Station ring from its first Line", () => {
    const [a, b] = prepareNetwork(fc, false).stations.features;
    expect(a.properties).toMatchObject({ interchange: false, ringColor: "#FACC15" });
    expect(b.properties).toMatchObject({ interchange: true });
  });

  it("keeps zoom at the top of each width, with the highlight inside each stop", () => {
    for (const layer of networkLayers("light").filter((l) => l.type === "line")) {
      const width = (layer.paint as { "line-width": unknown[] })["line-width"];
      expect(width.slice(0, 3)).toEqual(["interpolate", ["linear"], ["zoom"]]);
      expect(JSON.stringify(width[4])).toContain("highlight");
    }
  });

  it("flags light-mode casing only for colours that fail 3:1 on the page (Yellow)", () => {
    const n = prepareNetwork(fc, true);
    const by = (id: string) => n.connections.features.find((f) => f.properties.lineId === id)!.properties;
    expect(by("x").lightCasing).toBe(true);
    expect(by("y").lightCasing).toBe(false);
  });

  it("passes each Station's platform point, bearing and open Line colours to the 3D view", () => {
    const n = prepareNetwork({ ...fc, features: fc.features.map((f) => (f.properties.id === "b" ? { ...f, properties: { ...f.properties, lineIds: ["x", "z"], platform: [88.301, 22.501], bearingDeg: 45 } } : f)) }, false);
    const [a, b] = n.stations.features;
    expect(b.properties).toMatchObject({ platform: [88.301, 22.501], bearingDeg: 45, lineColors: ["#FACC15"] }); // z is not open
    expect(a.properties).toMatchObject({ platform: [88.3, 22.5], bearingDeg: 0 }); // a network saved before M10 has neither
  });

  it("keeps entrance connectors for open Stations only, and copes with a saved network that has none", () => {
    const link = (stationId: string) => ({ stationId, coordinates: [[88.3, 22.5], [88.301, 22.501]] as [number, number][] });
    const n = prepareNetwork({ ...fc, entranceLinks: [link("a"), link("p")] }, true);
    expect(n.entrances.features).toHaveLength(1);
    expect(prepareNetwork(fc, true).entrances.features).toEqual([]);
  });

  it("lists legend Lines: open ones always, others only with Show planned", () => {
    expect(prepareNetwork(fc, false).lines.map((l) => l.id)).toEqual(["x", "y"]);
    expect(prepareNetwork(fc, true).lines.map((l) => [l.id, l.group])).toEqual([["x", "open"], ["y", "open"], ["z", "planned"]]);
  });
});

describe("networkLayers", () => {
  const ids = (s: "light" | "dark") => networkLayers(s).map((l) => l.id);
  it("draws casing under the Lines, and Stations on top", () => {
    const order = ids("light");
    expect(order.indexOf("line-casing")).toBeLessThan(order.indexOf("line-open"));
    expect(order.indexOf("line-open")).toBeLessThan(order.indexOf("stations"));
  });
  it("draws not-open Lines dashed at 50% opacity unless highlighted or dimmed", () => {
    const l = networkLayers("light").find((x) => x.id === "line-notopen")!;
    expect(l.paint).toMatchObject({ "line-dasharray": [2, 2] });
    expect((l.paint as { "line-opacity": unknown[] })["line-opacity"].at(-1)).toBe(0.5);
  });
  it("casing: Yellow-like only in light mode, every Line in dark mode (DESIGN §2)", () => {
    const light = networkLayers("light").find((x) => x.id === "line-casing")!;
    const dark = networkLayers("dark").find((x) => x.id === "line-casing")!;
    expect(JSON.stringify(light.paint)).toContain("lightCasing");
    expect(JSON.stringify(dark.paint)).not.toContain("lightCasing");
    expect((dark.paint as Record<string, unknown>)["line-color"]).toBe("#e6ece8");
  });
});

describe("overlay", () => {
  it("turns route lines and the user's pin into one collection (lon, lat order)", () => {
    const c = overlayCollection({ lines: [{ coordinates: [[88.3, 22.5], [88.31, 22.51]], dashed: true }], you: { lat: 22.5, lon: 88.3 } });
    expect(c.features.map((f) => f.properties)).toEqual([{ role: "route", dashed: true }, { role: "you", dashed: false }]);
    expect(c.features[1].geometry).toEqual({ type: "Point", coordinates: [88.3, 22.5] });
  });
  it("sizes the accuracy circle in pixels at zoom 0, so it doubles with each zoom like the ground does", () => {
    const [you] = overlayCollection({ lines: [], you: { lat: 0, lon: 88.3, accuracyM: 78271.517 } }).features;
    expect((you.properties as { r0?: number }).r0).toBeCloseTo(1, 6);
    expect(overlayCollection({ lines: [], you: { lat: 22.5, lon: 88.3 } }).features[0].properties).not.toHaveProperty("r0");
  });
  it("is empty without an overlay", () => {
    expect(overlayCollection(undefined).features).toEqual([]);
  });
  it("draws estimated paths dashed, routed solid, and the pin as a 24 px accent circle", () => {
    const l = overlayLayers("light");
    expect(l.findIndex((x) => x.id === "overlay-accuracy")).toBeLessThan(l.findIndex((x) => x.id === "overlay-you")); // under the pin
    expect(l.find((x) => x.id === "overlay-accuracy")!.paint).toMatchObject({ "circle-color": "#dd6c4e", "circle-opacity": 0.15, "circle-pitch-alignment": "map" });
    expect(l.find((x) => x.id === "overlay-dashed")!.paint).toMatchObject({ "line-dasharray": [2, 2] });
    expect(l.find((x) => x.id === "overlay-you")!.paint).toMatchObject({ "circle-radius": 12, "circle-color": "#dd6c4e", "circle-stroke-width": 3 });
    expect(overlayLayers("dark").find((x) => x.id === "overlay-you")!.paint).toMatchObject({ "circle-color": "#f0957d" });
  });
});

describe("buildingExtrusion", () => {
  const flat = { id: "building", type: "fill", source: "tiles", "source-layer": "building" } as const;

  it("extrudes the tiles' buildings by their own heights when the style only draws them flat (OpenFreeMap dark)", () => {
    expect(buildingExtrusion([flat])).toMatchObject({ type: "fill-extrusion", source: "tiles", "source-layer": "building", minzoom: 14, paint: { "fill-extrusion-height": ["get", "render_height"], "fill-extrusion-opacity": 0.6 } });
  });
  it("adds nothing when the style already extrudes (liberty), or has no buildings (offline background)", () => {
    expect(buildingExtrusion([flat, { ...flat, id: "building-3d", type: "fill-extrusion" }])).toBeNull();
    expect(buildingExtrusion([{ id: "background", type: "background" }])).toBeNull();
  });
});
