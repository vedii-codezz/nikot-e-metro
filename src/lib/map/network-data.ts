// Pure: the /api/network FeatureCollection -> what the map draws (DESIGN §2 and §6). No maplibre import at runtime.
import type { LayerSpecification } from "maplibre-gl";
import { VIEW_3D_MIN_ZOOM } from "../routing/config";
import { needsLightCasing } from "../ui/line-color";
import type { Scheme } from "./style";

export type StatusGroup = "open" | "under_construction" | "planned" | "closed" | "unverified";
export type NetLine = { id: string; nameEn: string; nameBn: string; colorHex: string; status: string; verified: boolean; stationIds: string[] };
type Geometry = { type: "Point"; coordinates: [number, number] } | { type: "LineString"; coordinates: [number, number][] };
type Raw = { type: "Feature"; geometry: Geometry; properties: Record<string, unknown> & { kind: "station" | "connection"; status: string; verified: boolean } };
export type EntranceLink = { stationId: string; coordinates: [number, number][] };
// entranceLinks is optional: a network saved for offline use before M10 has none.
export type NetworkFC = { type: "FeatureCollection"; features: Raw[]; lines: NetLine[]; entranceLinks?: EntranceLink[] };

export const statusGroup = (status: string, verified: boolean): StatusGroup =>
  status === "under_construction" || status === "planned" || status === "closed" ? status : verified ? "open" : "unverified";

type Out = { type: "Feature"; geometry: Geometry; properties: Record<string, unknown> };
const fc = (features: Out[]) => ({ type: "FeatureCollection" as const, features });

export function prepareNetwork(data: NetworkFC, showPlanned: boolean) {
  const groupOf = (f: Raw) => statusGroup(f.properties.status, f.properties.verified);
  const keep = (f: Raw) => showPlanned || groupOf(f) === "open";
  const colorOf = new Map(data.lines.map((l) => [l.id, l.colorHex]));
  const openLines = new Set(data.lines.filter((l) => statusGroup(l.status, l.verified) === "open").map((l) => l.id));
  const present = new Set<StatusGroup>();
  const stations: Out[] = [];
  const connections: Out[] = [];
  for (const f of data.features.filter(keep)) {
    const group = groupOf(f);
    if (group !== "open") present.add(group);
    if (f.properties.kind === "station") {
      const lineIds = f.properties.lineIds as string[];
      stations.push({ ...f, properties: { id: f.properties.id, nameEn: f.properties.nameEn, nameBn: f.properties.nameBn, group, interchange: lineIds.length > 1, ringColor: colorOf.get(lineIds[0]) ?? "#162019",
        // For the 3D view. A network saved for offline use before M10 has no platform or bearing.
        platform: f.properties.platform ?? f.geometry.coordinates, bearingDeg: f.properties.bearingDeg ?? 0,
        lineColors: lineIds.filter((id) => openLines.has(id)).map((id) => colorOf.get(id)!),
      } });
    } else {
      const colorHex = String(f.properties.colorHex);
      connections.push({ ...f, properties: { lineId: f.properties.lineId, colorHex, group, lightCasing: needsLightCasing(colorHex) } });
    }
  }
  const lines = data.lines.map((l) => ({ ...l, group: statusGroup(l.status, l.verified) })).filter((l) => showPlanned || l.group === "open");
  const open = new Set(stations.filter((s) => s.properties.group === "open").map((s) => s.properties.id));
  const entrances = (data.entranceLinks ?? [])
    .filter((e) => open.has(e.stationId))
    .map((e): Out => ({ type: "Feature", geometry: { type: "LineString", coordinates: e.coordinates }, properties: {} }));
  return { stations: fc(stations), connections: fc(connections), entrances: fc(entrances), lines, groupsPresent: [...present] };
}

const OPEN = ["==", ["get", "group"], "open"] as const;
// Line highlight (3D view, DESIGN §6): the map sets `highlight` on the chosen Line and `dim` on the others.
const on = (key: "highlight" | "dim") => ["boolean", ["feature-state", key], false];
const at = (px: number) => ["case", on("highlight"), px + 2, px];
const width = (extra: number) => ["interpolate", ["linear"], ["zoom"], 10, at(4 + extra), 14, at(6 + extra)] as never; // 4 px, 6 px from zoom 14
const dimmed = ["case", on("dim"), 0.3, 1] as never;

/** Layers over sources "net-lines" and "net-stations". Casing: Yellow-like only in light mode, every Line in dark mode. */
export function networkLayers(scheme: Scheme): LayerSpecification[] {
  const casingColor = scheme === "dark" ? "#e6ece8" : (["case", ["get", "lightCasing"], "#162019", "rgba(0,0,0,0)"] as never);
  const round = { "line-cap": "round", "line-join": "round" } as const;
  return [
    { id: "line-casing", type: "line", source: "net-lines", filter: OPEN as never, layout: round, paint: { "line-color": casingColor, "line-width": width(2), "line-opacity": dimmed } },
    { id: "line-open", type: "line", source: "net-lines", filter: OPEN as never, layout: round, paint: { "line-color": ["get", "colorHex"], "line-width": width(0), "line-opacity": dimmed } },
    { id: "line-notopen", type: "line", source: "net-lines", filter: ["!=", ["get", "group"], "open"], layout: { "line-join": "round" }, paint: { "line-color": ["get", "colorHex"], "line-width": width(0), "line-dasharray": [2, 2], "line-opacity": ["case", on("highlight"), 1, on("dim"), 0.3, 0.5] as never } },
    {
      id: "stations", type: "circle", source: "net-stations",
      paint: {
        "circle-radius": ["case", ["get", "interchange"], 8, 5],
        "circle-color": "#ffffff",
        "circle-stroke-width": 2,
        "circle-stroke-color": ["case", ["get", "interchange"], scheme === "dark" ? "#e6ece8" : "#162019", ["get", "ringColor"]],
        "circle-opacity": ["case", OPEN as never, 1, 0.5],
        "circle-stroke-opacity": ["case", OPEN as never, 1, 0.5],
      },
    },
  ];
}

/** StationEntrance to platform, over source "entrances": 3D Metro View only. Thin, neutral and dashed, so it never reads as a Line or a walking route. */
export function entranceLayers(scheme: Scheme): LayerSpecification[] {
  const color = scheme === "dark" ? "#a8b5ae" : "#5b6b62";
  return [
    { id: "entrance-links", type: "line", source: "entrances", minzoom: VIEW_3D_MIN_ZOOM, paint: { "line-color": color, "line-width": 1.5, "line-dasharray": [2, 2] } },
    // circles on a line source sit on both ends: the entrance and the platform point
    { id: "entrance-ends", type: "circle", source: "entrances", minzoom: VIEW_3D_MIN_ZOOM, paint: { "circle-radius": 3, "circle-color": color, "circle-stroke-width": 1, "circle-stroke-color": "#ffffff" } },
  ];
}

/** White halo under the selected Station's model (3D view), over source "halo". The dark rim keeps it visible on a light map. */
export const haloLayer = (scheme: Scheme): LayerSpecification => ({
  id: "station-halo", type: "circle", source: "halo",
  paint: { "circle-radius": 18, "circle-color": "#ffffff", "circle-opacity": 0.85, "circle-stroke-width": 2, "circle-stroke-color": scheme === "dark" ? "#6fb3a0" : "#162019" },
});

/** DESIGN §6 buildings for a style that has them only flat (OpenFreeMap `dark`); `liberty` extrudes them itself. 3D view only. */
/** DESIGN §6: both styles. */
export const BUILDING_OPACITY = 0.6;
export function buildingExtrusion(styleLayers: { id: string; type: string; source?: unknown; "source-layer"?: string }[]): LayerSpecification | null {
  const buildings = styleLayers.filter((l) => l["source-layer"] === "building");
  if (!buildings.length || buildings.some((l) => l.type === "fill-extrusion")) return null;
  return {
    id: "buildings-3d", type: "fill-extrusion", source: buildings[0].source as string, "source-layer": "building", minzoom: 14,
    paint: { "fill-extrusion-color": "#5b6b62", "fill-extrusion-height": ["get", "render_height"], "fill-extrusion-base": ["get", "render_min_height"], "fill-extrusion-opacity": BUILDING_OPACITY },
  };
}

/** Route and "you are here" drawn over the network (mini maps). `dashed` marks estimated or approximate paths. */
export type Overlay = {
  lines: { coordinates: [number, number][]; dashed: boolean }[];
  you?: { lat: number; lon: number; accuracyM?: number };
};
// Metres in one pixel at zoom 0 on the equator (512 px tiles).
const M_PER_PX_Z0 = 78271.517;
export const overlayCollection = (o: Overlay | undefined) => ({
  type: "FeatureCollection" as const,
  features: [
    ...(o?.lines ?? []).map((l) => ({ type: "Feature" as const, geometry: { type: "LineString" as const, coordinates: l.coordinates }, properties: { role: "route", dashed: l.dashed } })),
    ...(o?.you ? [{ type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [o.you.lon, o.you.lat] as [number, number] }, properties: { role: "you", dashed: false, ...(o.you.accuracyM ? { r0: o.you.accuracyM / (M_PER_PX_Z0 * Math.cos((o.you.lat * Math.PI) / 180)) } : {}) } }] : []),
  ],
});

export function overlayLayers(scheme: Scheme): LayerSpecification[] {
  const primary = scheme === "dark" ? "#6fb3a0" : "#2f5d50";
  const accent = scheme === "dark" ? "#f0957d" : "#dd6c4e";
  return [
    { id: "overlay-solid", type: "line", source: "overlay", filter: ["all", ["==", ["get", "role"], "route"], ["==", ["get", "dashed"], false]], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": primary, "line-width": 5 } },
    { id: "overlay-dashed", type: "line", source: "overlay", filter: ["all", ["==", ["get", "role"], "route"], ["==", ["get", "dashed"], true]], layout: { "line-join": "round" }, paint: { "line-color": primary, "line-width": 4, "line-dasharray": [2, 2] } },
    // Pin Fallback (DESIGN §6): accuracy circle, then a 24 px accent circle with a 3 px white ring
    { id: "overlay-accuracy", type: "circle", source: "overlay", filter: ["has", "r0"], paint: { "circle-radius": ["interpolate", ["exponential", 2], ["zoom"], 0, ["get", "r0"], 24, ["*", ["get", "r0"], 2 ** 24]], "circle-color": accent, "circle-opacity": 0.15, "circle-pitch-alignment": "map" } },
    { id: "overlay-you", type: "circle", source: "overlay", filter: ["==", ["get", "role"], "you"], paint: { "circle-radius": 12, "circle-color": accent, "circle-stroke-width": 3, "circle-stroke-color": "#ffffff" } },
  ];
}
