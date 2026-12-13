"use client";

import { GeoJSONSource, Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { SERVICE_AREA_BBOX as B } from "@/lib/routing/config";
import { BUILDING_OPACITY, buildingExtrusion, entranceLayers, haloLayer, networkLayers, overlayCollection, overlayLayers, prepareNetwork, type NetworkFC, type Overlay } from "@/lib/map/network-data";
import type { Dictionary } from "@/lib/i18n";
import { VIEW_3D_PITCH } from "@/lib/routing/config";
import { watchFrames } from "@/lib/three-d/fallback";
import type { PreviewPoint } from "@/lib/three-d/timeline";
import { blankStyle, mapStyleUrl, type Scheme } from "@/lib/map/style";
import { webglAvailable } from "@/lib/map/webgl";
import { useLanguage } from "./language-provider";
import { StateMessage } from "./ui-pieces";
import type { createThreeDLayer, ModelStation } from "./three-d/three-d-layer"; // types only: the code is imported on demand

// process.env.NEXT_PUBLIC_* must be written out in full for Next to inline it into the browser bundle.
const env = { NEXT_PUBLIC_MAP_STYLE_LIGHT_URL: process.env.NEXT_PUBLIC_MAP_STYLE_LIGHT_URL, NEXT_PUBLIC_MAP_STYLE_DARK_URL: process.env.NEXT_PUBLIC_MAP_STYLE_DARK_URL };
const currentScheme = (): Scheme => (typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

const STYLE_WAIT_MS = 5000; // no base style by then: draw the saved network on a plain background
const currentStyle = () => (navigator.onLine ? mapStyleUrl(currentScheme(), env) : blankStyle(currentScheme()));

// The worker files are copied to /public/maplibre by scripts/copy-maplibre-worker.mjs (runs before dev and build).
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

type Props = { overlay?: Overlay; data: NetworkFC; showPlanned: boolean; onSelectStation?: (id: string) => void; className?: string; interactive?: boolean; threeD?: boolean; on3dError?: () => void; autoCamera?: boolean; onSlow?: () => void;
  // 3D view only: the Line to highlight, the Station with a halo, and the Station to fly to (a new object flies again)
  highlightLine?: string | null; onSelectLine?: (id: string | null) => void; selectedStation?: string | null; focus?: { id: string } | null;
  // Journey Preview: the map fills `previewRef` with the way to move the train; `initialPreview` covers the time before that
  previewRef?: RefObject<((p: PreviewPoint | null) => void) | null>; initialPreview?: PreviewPoint | null };

const FOCUS_ZOOM = 16; // DESIGN §6
const LAYERS_3D = ["buildings-3d", "entrance-links", "entrance-ends", "station-halo", "three-d"];
const LINE_LAYERS = ["line-open", "line-notopen"];

/** MapLibre's own control names (screen readers read them), from our dictionary. */
const controlLabels = (t: Dictionary) => ({ "Map.Title": t.map.canvas, "NavigationControl.ZoomIn": t.map.zoomIn, "NavigationControl.ZoomOut": t.map.zoomOut });

/** MapLibre network map. Client-only; load it through network-map-lazy so the library stays out of other screens. */
export function NetworkMap({ overlay, data, showPlanned, onSelectStation, className = "h-80", interactive = true, threeD = false, on3dError, autoCamera = true, onSlow, highlightLine = null, onSelectLine, selectedStation = null, focus = null, previewRef, initialPreview = null }: Props) {
  const { t } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [supported] = useState(webglAvailable); // SSR is off for this component, so the browser check is safe
  const prepared = useMemo(() => prepareNetwork(data, showPlanned), [data, showPlanned]);
  const three = useRef<ReturnType<typeof createThreeDLayer> | null>(null);
  const tilted = useRef(false);
  const flown = useRef<object | null>(null); // the choice already acted on: add3d also runs after style reloads
  const latest = useRef({ prepared, onSelectStation, overlay, threeD, on3dError, autoCamera, onSlow, highlightLine, onSelectLine, selectedStation, focus, t });
  const hovered = useRef<string | null>(null);
  const preview = useRef<PreviewPoint | null>(initialPreview);
  const marker = useRef<{ pin: Marker; dot: HTMLElement } | null>(null);
  const stopWatching = useRef<() => void>(() => {});
  useEffect(() => {
    latest.current = { prepared, onSelectStation, overlay, threeD, on3dError, autoCamera, onSlow, highlightLine, onSelectLine, selectedStation, focus, t };
  });

  /** Loads the 3D code on first use, then adds the entrance connectors and Station Models. */
  async function add3d(m: MapLibreMap) {
    try {
      const { createThreeDLayer } = await import("./three-d/three-d-layer");
      // Meanwhile the user may have gone back to 2D, or the style may be reloading (style.load calls this again).
      if (map.current !== m || !latest.current.threeD || !m.getSource("net-lines") || m.getSource("entrances")) return;
      const p = latest.current.prepared;
      const stations: ModelStation[] = p.stations.features
        .filter((f) => f.properties.group === "open")
        .map((f) => {
          const { id, platform, interchange, bearingDeg, lineColors } = f.properties as Omit<ModelStation, "lon" | "lat"> & { platform: [number, number] };
          return { id, lon: platform[0], lat: platform[1], interchange, bearingDeg, lineColors };
        });
      const buildings = buildingExtrusion(m.getStyle().layers as never);
      if (buildings) m.addLayer(buildings, "line-casing"); // under our Lines
      m.addSource("entrances", { type: "geojson", data: p.entrances as never });
      m.addSource("halo", { type: "geojson", data: overlayCollection(undefined) as never });
      for (const layer of [...entranceLayers(currentScheme()), haloLayer(currentScheme())]) m.addLayer(layer);
      const layer = createThreeDLayer(m, currentScheme(), stations);
      three.current = layer;
      m.addLayer(layer.layer);
      stopWatching.current();
      stopWatching.current = watchFrames(
        { raf: (frame) => requestAnimationFrame(frame), caf: (id) => cancelAnimationFrame(id), idle: () => document.hidden || !layer.hasRendered() },
        () => latest.current.onSlow?.(),
      );
      applyHighlight(m);
      markSelected(m);
      flyTo(m);
      drawPreview(m);
    } catch {
      latest.current.on3dError?.(); // chunk not cached offline, or three could not start
    }
  }

  /** The hovered Line, else the chosen one, at full opacity and wider; the others fade. Nothing is highlighted in 2D. */
  function applyHighlight(m: MapLibreMap) {
    if (!m.getSource("net-lines")) return;
    const id = latest.current.threeD ? (hovered.current ?? latest.current.highlightLine) : null;
    for (const line of latest.current.prepared.lines) m.setFeatureState({ source: "net-lines", id: line.id }, { highlight: id === line.id, dim: id !== null && id !== line.id });
  }

  const platformOf = (id: string) => latest.current.prepared.stations.features.find((f) => f.properties.id === id)?.properties.platform as [number, number] | undefined;

  function markSelected(m: MapLibreMap) {
    const source = m.getSource("halo") as GeoJSONSource | undefined;
    if (!source) return;
    const at = latest.current.selectedStation ? platformOf(latest.current.selectedStation) : undefined;
    source.setData({ type: "FeatureCollection", features: at ? [{ type: "Feature", geometry: { type: "Point", coordinates: at }, properties: {} }] : [] });
  }

  function flyTo(m: MapLibreMap) {
    const { threeD: tilted3d, focus: to, autoCamera: fly } = latest.current;
    if (to === flown.current || !m.getSource("net-lines")) return; // not drawn yet: draw() would refit over the flight
    if (!tilted3d) {
      flown.current = to; // chosen on the 2D map: no flight later
      return;
    }
    const center = tilted3d && to ? platformOf(to.id) : undefined;
    if (!center) return;
    flown.current = to;
    // The Station sheet covers the lower part of the screen: bring the map to the top and aim at its upper quarter.
    m.getContainer().scrollIntoView?.({ block: "start", behavior: fly ? "smooth" : "auto" });
    const camera = { center, zoom: FOCUS_ZOOM, offset: [0, -m.getContainer().clientHeight / 4] as [number, number] };
    if (fly) m.flyTo(camera);
    else m.easeTo({ ...camera, duration: 0 });
  }

  /** The preview position: a walking pin on a walk; on a ride the Preview Train in 3D, else a dot in the Line colour. */
  function drawPreview(m: MapLibreMap) {
    const p = preview.current;
    const layer = latest.current.threeD ? three.current : null;
    const walking = p?.kind === "walk";
    layer?.setTrain(p && !walking ? { lon: p.position[0], lat: p.position[1], bearingDeg: p.bearingDeg, colorHex: p.colorHex ?? "#162019" } : null);
    if (!p || (layer && !walking)) {
      marker.current?.pin.remove();
      return;
    }
    if (!marker.current) {
      const dot = document.createElement("div");
      dot.setAttribute("aria-hidden", "true"); // the step text says where the preview is
      dot.style.cssText = "border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px #162019";
      marker.current = { dot, pin: new Marker({ element: dot }) };
    }
    // The walking pin looks like the Pin Fallback (DESIGN §6); the Avatar Walker takes its place in M11.
    const { style } = marker.current.dot;
    style.width = style.height = walking ? "24px" : "20px";
    style.backgroundColor = walking ? "var(--accent)" : (p.colorHex ?? "#162019");
    marker.current.pin.setLngLat(p.position).addTo(m);
  }

  function remove3d(m: MapLibreMap) {
    stopWatching.current();
    if (!m.getSource("entrances")) return;
    for (const id of LAYERS_3D) if (m.getLayer(id)) m.removeLayer(id);
    m.removeSource("entrances");
    m.removeSource("halo");
    three.current = null;
  }

  useEffect(() => {
    if (!box.current || !supported) return;
    const m = new MapLibreMap({
        container: box.current,
        style: currentStyle(),
        bounds: [[B.minLon, B.minLat], [B.maxLon, B.maxLat]],
        interactive,
        locale: controlLabels(latest.current.t),
        attributionControl: { compact: false, customAttribution: "© OpenStreetMap contributors" },
      });
    map.current = m;
    const draw = () => {
      const { prepared: p } = latest.current;
      const scheme = currentScheme();
      m.addSource("net-lines", { type: "geojson", data: p.connections as never, promoteId: "lineId" }); // one feature-state per Line
      m.addSource("net-stations", { type: "geojson", data: p.stations as never });
      m.addSource("overlay", { type: "geojson", data: overlayCollection(latest.current.overlay) as never });
      for (const layer of [...networkLayers(scheme), ...overlayLayers(scheme)]) m.addLayer(layer);
      // Again after every style reload: the style brings its own opacity back.
      for (const l of m.getStyle().layers) if (l.type === "fill-extrusion") m.setPaintProperty(l.id, "fill-extrusion-opacity", BUILDING_OPACITY);
      // With a route, frame the route; otherwise the whole network.
      const overlayCoords = overlayCollection(latest.current.overlay).features.flatMap((f) => (f.geometry.type === "Point" ? [f.geometry.coordinates] : f.geometry.coordinates));
      const coords = overlayCoords.length ? overlayCoords : p.stations.features.flatMap((f) => (f.geometry.type === "Point" ? [f.geometry.coordinates] : []));
      if (coords.length) {
        const [lons, lats] = [coords.map((c) => c[0]), coords.map((c) => c[1])];
        m.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding: 32, duration: 0, ...(latest.current.threeD && { pitch: VIEW_3D_PITCH.default }) });
      }
      if (latest.current.threeD) void add3d(m); // a style reload dropped the 3D layer
    };
    let styled = false;
    let fellBack = !navigator.onLine; // already on the plain background
    let styleTimer = 0;
    const fallBack = () => {
      if (styled || fellBack) return;
      fellBack = true;
      m.setStyle(blankStyle(currentScheme()), { diff: false });
    };
    const awaitStyle = () => {
      styled = false;
      fellBack = !navigator.onLine;
      window.clearTimeout(styleTimer);
      styleTimer = window.setTimeout(fallBack, STYLE_WAIT_MS);
    };
    awaitStyle();
    m.on("style.load", () => {
      styled = true;
      window.clearTimeout(styleTimer);
      draw();
    });
    // A phone whose map stays blank gives no clue why. If the map has not finished loading after 10 s, say so and keep the last error text.
    let lastError = "";
    m.on("error", (e: { error?: { message?: string } }) => {
      lastError = String(e.error?.message ?? "").slice(0, 120);
      fallBack(); // only before the style arrives: tile errors later keep the base map
    });
    const watchdog = window.setTimeout(() => {
      // Lines on screen are enough, even while base tiles hang.
      if (!m.loaded() && !(m.getSource("net-lines") && m.isSourceLoaded("net-lines"))) setProblem(lastError || "timeout");
    }, 10_000);
    m.on("load", () => {
      window.clearTimeout(watchdog);
      setProblem(null);
    });
    if (interactive) {
      m.addControl(new NavigationControl({ showCompass: false }));
      m.on("click", "stations", (e: { point: unknown }) => {
        const id = m.queryRenderedFeatures(e.point as never, { layers: ["stations"] })[0]?.properties?.id;
        if (typeof id === "string") latest.current.onSelectStation?.(id);
      });
      // Registered after the circle handler, so a tapped model wins over a circle behind it.
      m.on("click", (e) => {
        if (!latest.current.threeD) return;
        const id = three.current?.pick(e.point);
        if (id) return latest.current.onSelectStation?.(id);
        if (m.queryRenderedFeatures(e.point, { layers: ["stations"] }).length) return; // the circle handler has it
        const { x, y } = e.point;
        const line = m.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: LINE_LAYERS })[0]?.properties?.lineId; // finger-sized
        latest.current.onSelectLine?.(typeof line === "string" && line !== latest.current.highlightLine ? line : null);
      });
      for (const layer of LINE_LAYERS) {
        m.on("mousemove", layer, (e: { features?: { properties?: Record<string, unknown> }[] }) => {
          const line = e.features?.[0]?.properties?.lineId;
          hovered.current = typeof line === "string" ? line : null;
          applyHighlight(m);
        });
        m.on("mouseleave", layer, () => {
          hovered.current = null;
          applyHighlight(m);
        });
      }
    }
    const dark = matchMedia("(prefers-color-scheme: dark)");
    // diff:false forces a full reload, so style.load fires again and draw() re-adds our layers (a diffed update would silently drop them)
    const restyle = () => {
      awaitStyle();
      m.setStyle(currentStyle(), { diff: false });
    };
    dark.addEventListener("change", restyle);
    window.addEventListener("online", restyle); // brings the basemap back
    return () => {
      window.clearTimeout(watchdog);
      window.clearTimeout(styleTimer);
      dark.removeEventListener("change", restyle);
      window.removeEventListener("online", restyle);
      stopWatching.current();
      marker.current?.pin.remove();
      marker.current = null;
      m.remove();
      map.current = null;
      flown.current = null;
      tilted.current = false; // the next map has not been tilted
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the helpers read refs only
  }, [interactive, supported]);

  useEffect(() => {
    const m = map.current;
    if (!m || threeD === tilted.current) return; // a map that was never tilted is left alone
    tilted.current = threeD;
    const duration = latest.current.autoCamera ? 500 : 0;
    if (threeD) {
      // The limit is set after the move: setting it first would jump there.
      m.once("moveend", () => tilted.current && m.setMinPitch(VIEW_3D_PITCH.min));
      m.easeTo({ pitch: VIEW_3D_PITCH.default, duration });
      void add3d(m);
    } else {
      m.setMinPitch(0);
      m.easeTo({ pitch: 0, duration });
      remove3d(m);
      applyHighlight(m);
      drawPreview(m);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the helpers read refs only
  }, [threeD]);

  useEffect(() => {
    if (!previewRef) return;
    previewRef.current = (p) => {
      preview.current = p;
      if (map.current) drawPreview(map.current);
    };
    if (map.current) drawPreview(map.current);
    return () => {
      previewRef.current = null;
    };
  }, [previewRef]);

  // `locale` only reaches new maps; after a language switch rename the controls in place, keeping the camera.
  useEffect(() => {
    const labels = controlLabels(t);
    for (const [selector, label] of [[".maplibregl-canvas", labels["Map.Title"]], [".maplibregl-ctrl-zoom-in", labels["NavigationControl.ZoomIn"]], [".maplibregl-ctrl-zoom-out", labels["NavigationControl.ZoomOut"]]]) {
      const el = box.current?.querySelector(selector);
      el?.setAttribute("aria-label", label);
      if (el?.tagName === "BUTTON") el.setAttribute("title", label);
    }
  }, [t]);

  // One effect each, so choosing a Line never moves the camera.
  useEffect(() => {
    if (map.current) applyHighlight(map.current);
  }, [highlightLine]);
  useEffect(() => {
    if (map.current) markSelected(map.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the helpers read refs only
  }, [selectedStation]);
  useEffect(() => {
    if (map.current) flyTo(map.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the helpers read refs only
  }, [focus]);

  useEffect(() => {
    const m = map.current;
    if (!m || !m.getSource("net-lines")) return;
    (m.getSource("net-lines") as GeoJSONSource).setData(prepared.connections as never);
    (m.getSource("net-stations") as GeoJSONSource).setData(prepared.stations as never);
  }, [prepared]);

  useEffect(() => {
    (map.current?.getSource("overlay") as GeoJSONSource | undefined)?.setData(overlayCollection(overlay) as never);
  }, [overlay]);

  if (!supported) return <StateMessage kind="empty" text={t.map.unavailable} />;
  return (
    <>
      <div ref={box} role="region" aria-label={t.map.regionLabel} className={`w-full overflow-hidden rounded-lg ${className}`} />
      {problem && (
        <p role="status" className="mt-1 text-sm text-muted">
          {t.map.unavailable} <span className="numeric">({problem})</span>
        </p>
      )}
    </>
  );
}
