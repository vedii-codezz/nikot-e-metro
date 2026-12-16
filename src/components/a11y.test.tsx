// @vitest-environment jsdom
// axe-core on the rendered screens, EN and BN. jsdom has no layout, so colour contrast is covered by the token table in DESIGN §2
// and by the Lighthouse run (`npm run a11y`); this catches names, roles, labels, landmarks, lists and ARIA misuse.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encodePlace } from "@/lib/places";
import { AppShell } from "./app-shell";
import { HomeScreen } from "./home-screen";
import { LanguageProvider } from "./language-provider";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/" }));
vi.mock("./network-map-lazy", () => ({ NetworkMapLazy: () => <div role="region" aria-label="Network map" /> }));
vi.mock("./mini-map", () => ({ MiniMap: () => null }));
vi.mock("./avatar/avatar-preview", () => ({ AvatarPreview: () => <div aria-hidden="true" /> }));
vi.mock("@/lib/map/webgl", () => ({ webglAvailable: () => true })); // so the 3D controls are on the page

const { MapScreen } = await import("./map-screen");
const { PrivacyScreen } = await import("./privacy-screen");
const { NearestScreen } = await import("./nearest-screen");
const { StationDetails } = await import("./station-details");
const { JourneyPreview } = await import("./three-d/journey-preview");
const { AvatarBuilder } = await import("./avatar/avatar-builder");

const line = { id: "x", nameEn: "X Line", nameBn: "এক্স লাইন", colorHex: "#1D4ED8" };
const station = { id: "a", nameEn: "Station A", nameBn: "স্টেশন এ", lat: 22.5, lon: 88.3, lines: [line], straightLineM: 100, walk: { mode: "estimated", distanceM: 190, durationS: 152, geometry: { coordinates: [] } } };
const found = { results: [{ type: "station", id: "a", nameEn: "Station A", nameBn: "স্টেশন এ", lat: 22.5, lon: 88.3, score: 1 }] };
const responses: Record<string, unknown> = {
  "/api/search?q=st&lang=en&limit=5": found,
  "/api/search?q=st&lang=bn&limit=5": found,
  "/api/stations/nearest": { origin: { lat: 22.5, lon: 88.3 }, walkingFallback: true, stations: [station] },
  "/api/stations/a": { ...station, aliases: [], status: "operational", verified: true, interchanges: [{ toStationId: "b", toStationNameEn: "B", toStationNameBn: "বি", toLineId: "x", walkDistanceM: null }], nearbyLandmarks: [{ id: "l", nameEn: "L", nameBn: "এল", category: "hospital", straightLineM: 50 }], entrances: [] },
  "/api/network": { type: "FeatureCollection", features: [], lines: [] },
  "/api/network?include=all": { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: [88.3, 22.5] }, properties: { kind: "station", id: "a", nameEn: "Station A", nameBn: "স্টেশন এ", lineIds: ["x"], status: "operational", verified: true } }], lines: [{ ...line, status: "operational", verified: true, stationIds: ["a"] }] },
};
beforeEach(() => vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify(responses[url] ?? {})))));
afterEach(() => vi.unstubAllGlobals());

async function violations() {
  const r = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(" | ")}`);
}
const shell = (lang: "en" | "bn", ui: React.ReactNode) => render(<LanguageProvider initialLang={lang}><AppShell>{ui}</AppShell></LanguageProvider>);

describe.each(["en", "bn"] as const)("axe: %s", (lang) => {
  it("home, with search results open", async () => {
    shell(lang, <HomeScreen />);
    await userEvent.type(screen.getAllByRole("combobox")[0], "st");
    await screen.findAllByRole("option");
    expect(await violations()).toEqual([]);
  });

  it("privacy note", async () => {
    shell(lang, <PrivacyScreen />);
    expect(await violations()).toEqual([]);
  });

  it("nearest stations", async () => {
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: (s: PositionCallback) => s({ coords: { latitude: 22.5, longitude: 88.3 } } as GeolocationPosition) } });
    shell(lang, <NearestScreen from="me" />);
    await screen.findAllByRole("heading", { level: 2 });
    expect(await violations()).toEqual([]);
  });

  it("nearest stations, geolocation denied", async () => {
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: (_s: unknown, e: PositionErrorCallback) => e({ code: 1 } as GeolocationPositionError) } });
    shell(lang, <NearestScreen from="me" />);
    await screen.findByRole("alert");
    expect(await violations()).toEqual([]);
  });

  it("station details", async () => {
    shell(lang, <StationDetails id="a" />);
    await screen.findByRole("heading", { level: 1 });
    expect(await violations()).toEqual([]);
  });

  it("map screen in list view", async () => {
    shell(lang, <MapScreen />);
    await userEvent.click(await screen.findByRole("button", { name: lang === "en" ? "List view" : "তালিকা" }));
    expect(await violations()).toEqual([]);
  });

  it("map screen in 3D, with the legend as buttons", async () => {
    shell(lang, <MapScreen />);
    await userEvent.click(await screen.findByRole("button", { name: "3D" }));
    expect(screen.getAllByRole("button", { pressed: false }).length).toBeGreaterThan(1);
    expect(await violations()).toEqual([]);
  });

  it("avatar builder", async () => {
    shell(lang, <AvatarBuilder />);
    expect(await violations()).toEqual([]);
  });

  it("journey preview", async () => {
    const coordinates: [number, number][] = [[88.3, 22.5], [88.3, 22.51]];
    shell(lang, <JourneyPreview legs={[{ kind: "metro", lineId: "x", colorHex: "#1D4ED8", coordinates, step: "Ride" }]} overlay={{ lines: [] }} />);
    await screen.findByRole("region", { name: "Network map" });
    expect(await violations()).toEqual([]);
  });

  it("nearest from a chosen place", async () => {
    shell(lang, <NearestScreen from={encodePlace({ kind: "station", id: "a", nameEn: "Station A", nameBn: "স্টেশন এ", lat: 22.5, lon: 88.3 })} />);
    await screen.findAllByRole("heading", { level: 2 });
    expect(await violations()).toEqual([]);
  });
});
