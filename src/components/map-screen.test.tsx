// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NetworkFC } from "@/lib/map/network-data";
import { LanguageProvider } from "./language-provider";

vi.mock("@/lib/map/webgl", () => ({ webglAvailable: vi.fn(() => true) }));
// The real map needs WebGL; this stand-in shows what it was given and lets a test "tap" a Station.
vi.mock("./network-map-lazy", () => ({
  NetworkMapLazy: ({ data, showPlanned, onSelectStation, threeD, on3dError, onSlow, autoCamera, highlightLine, selectedStation, focus }: { highlightLine: string | null; selectedStation: string | null; focus: { id: string } | null; data: NetworkFC; showPlanned: boolean; onSelectStation: (id: string) => void; threeD: boolean; on3dError: () => void; onSlow?: () => void; autoCamera: boolean }) => (
    <div data-testid="map" data-3d={String(threeD)} data-camera={String(autoCamera)} data-watched={String(Boolean(onSlow))} data-line={highlightLine ?? ""} data-selected={selectedStation ?? ""} data-focus={focus?.id ?? ""} data-planned={String(showPlanned)} data-features={data.features.length}>
      <button onClick={() => onSelectStation("a")}>tap Station A</button>
      <button onClick={on3dError}>break 3D</button>
      <button onClick={onSlow}>be slow</button>
    </div>
  ),
}));
vi.mock("./station-sheet", () => ({ StationSheet: ({ id, onClose }: { id: string; onClose: () => void }) => <div role="dialog">sheet {id}<button onClick={onClose}>Close</button></div> }));

const { MapScreen } = await import("./map-screen");
const { webglAvailable } = await import("@/lib/map/webgl");

const st = (id: string, nameEn: string, lineIds: string[], status = "operational") => ({
  type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [88.3, 22.5] as [number, number] },
  properties: { kind: "station" as const, id, nameEn, nameBn: `${nameEn}-bn`, lineIds, status, verified: true },
});
const net: NetworkFC = {
  type: "FeatureCollection",
  features: [st("b", "Beta", ["x"]), st("a", "Alpha", ["x", "y"]), st("p", "Planned P", ["z"], "planned")],
  lines: [
    { id: "x", nameEn: "X Line", nameBn: "এক্স লাইন", colorHex: "#1D4ED8", status: "operational", verified: true, stationIds: ["b", "a"] },
    { id: "y", nameEn: "Y Line", nameBn: "ওয়াই লাইন", colorHex: "#15803D", status: "operational", verified: true, stationIds: ["a"] },
    { id: "z", nameEn: "Z Line", nameBn: "জেড লাইন", colorHex: "#7E22CE", status: "planned", verified: true, stationIds: ["p"] },
  ],
};
const fetchMock = vi.fn();
const setup = (lang: "en" | "bn" = "en") => render(<LanguageProvider initialLang={lang}><MapScreen /></LanguageProvider>);
beforeEach(() => { fetchMock.mockReset().mockResolvedValue(new Response(JSON.stringify(net))); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => vi.unstubAllGlobals());

describe("MapScreen", () => {
  it("loads the whole network once and hides planned items by default", async () => {
    setup();
    const map = await screen.findByTestId("map");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/network?include=all");
    expect(map.getAttribute("data-planned")).toBe("false");
  });

  it("'Show planned lines' is a labelled checkbox that updates the map and adds the Line to the legend with a text status", async () => {
    setup();
    await screen.findByTestId("map");
    const legend = screen.getByRole("region", { name: "Legend" });
    expect(within(legend).queryByText("Z Line")).toBeNull();
    await userEvent.click(screen.getByRole("checkbox", { name: "Show planned lines" }));
    expect(screen.getByTestId("map").getAttribute("data-planned")).toBe("true");
    expect(within(legend).getByText("Z Line")).toBeTruthy();
    expect(within(legend).getByText("Planned")).toBeTruthy();
  });

  it("legend shows every open Line with its name, never colour alone", async () => {
    setup();
    await screen.findByTestId("map");
    const legend = screen.getByRole("region", { name: "Legend" });
    expect(within(legend).getByText("X Line")).toBeTruthy();
    expect(within(legend).getByText("Y Line")).toBeTruthy();
  });

  it("tapping a Station opens its sheet; closing it removes it", async () => {
    setup();
    await userEvent.click(await screen.findByRole("button", { name: "tap Station A" }));
    expect(screen.getByRole("dialog").textContent).toContain("sheet a");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("list view: Stations per Line in the running order the API gives (not alphabetical), each a button that opens the sheet; planned ones only when shown", async () => {
    setup();
    await screen.findByTestId("map");
    await userEvent.click(screen.getByRole("button", { name: "List view" }));
    expect(screen.queryByTestId("map")).toBeNull();
    const x = screen.getByRole("heading", { name: "Stations on X Line" }).parentElement!;
    expect(within(x).getAllByRole("button").map((b) => b.textContent)).toEqual(["Beta", "Alpha"]);
    expect(screen.getByRole("heading", { name: "Stations on Y Line" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Stations on Z Line" })).toBeNull();
    await userEvent.click(within(x).getByRole("button", { name: "Alpha" }));
    expect(screen.getByRole("dialog").textContent).toContain("sheet a");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Show planned lines" }));
    expect(screen.getByRole("heading", { name: "Stations on Z Line" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Map view" }));
    expect(screen.getByTestId("map")).toBeTruthy();
  });

  it("shows an error with Try again when the network cannot be loaded", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { code: "INTERNAL" } }), { status: 500 }));
    setup();
    expect((await screen.findByRole("alert")).textContent).toContain("Something went wrong");
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("switches between 2D and 3D, probing WebGL once, and hides the toggle in list view", async () => {
    vi.mocked(webglAvailable).mockClear();
    setup();
    const map = await screen.findByTestId("map");
    const two = screen.getByRole("button", { name: "2D" });
    const three = screen.getByRole("button", { name: "3D" });
    expect([two.getAttribute("aria-pressed"), three.getAttribute("aria-pressed"), map.getAttribute("data-3d")]).toEqual(["true", "false", "false"]);
    await userEvent.click(three);
    expect([two.getAttribute("aria-pressed"), three.getAttribute("aria-pressed"), map.getAttribute("data-3d")]).toEqual(["false", "true", "true"]);
    expect(screen.getByText(/They are not walking routes/)).toBeTruthy();
    expect(webglAvailable).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "List view" }));
    expect(screen.queryByRole("button", { name: "3D" })).toBeNull();
  });

  it("goes back to 2D with a notice when the 3D view cannot load", async () => {
    setup();
    await screen.findByTestId("map");
    await userEvent.click(screen.getByRole("button", { name: "3D" }));
    await userEvent.click(screen.getByRole("button", { name: "break 3D" }));
    expect(screen.getByTestId("map").getAttribute("data-3d")).toBe("false");
    expect(screen.getByRole("status").textContent).toContain("3D view could not be loaded");
  });

  it("falls back to 2D with a notice when 3D is slow, and stays in 3D if switched back by hand", async () => {
    setup();
    const map = await screen.findByTestId("map");
    const three = screen.getByRole("button", { name: "3D" });
    await userEvent.click(three);
    const region = screen.getByRole("status");
    expect(region.textContent).toBe("");
    expect([map.getAttribute("data-camera"), map.getAttribute("data-watched")]).toEqual(["true", "true"]);
    await userEvent.click(screen.getByRole("button", { name: "be slow" }));
    expect([three.getAttribute("aria-pressed"), map.getAttribute("data-3d")]).toEqual(["false", "false"]);
    expect(screen.getByRole("status")).toBe(region); // the same element: a region that arrives with its text is often not read
    expect(region.textContent).toContain("running slowly");
    await userEvent.click(three);
    expect([map.getAttribute("data-3d"), map.getAttribute("data-camera"), map.getAttribute("data-watched")]).toEqual(["true", "false", "false"]);
    expect(region.textContent).toBe("");
  });

  it("opens 3D by hand under reduced motion, without camera motion", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduced-motion"), addEventListener: () => {}, removeEventListener: () => {} }));
    setup();
    const map = await screen.findByTestId("map");
    await userEvent.click(screen.getByRole("button", { name: "3D" }));
    expect([map.getAttribute("data-3d"), map.getAttribute("data-camera")]).toEqual(["true", "false"]);
  });

  it("in 3D, the legend Lines are toggle buttons that highlight, and a chosen Station is flown to", async () => {
    setup();
    const map = await screen.findByTestId("map");
    const legend = screen.getByRole("region", { name: "Legend" });
    expect(within(legend).queryByRole("button")).toBeNull(); // nothing to highlight in 2D
    await userEvent.click(screen.getByRole("button", { name: "3D" }));
    const x = within(legend).getByRole("button", { name: "X Line" });
    await userEvent.click(x);
    expect([x.getAttribute("aria-pressed"), map.getAttribute("data-line")]).toEqual(["true", "x"]);
    await userEvent.click(x);
    expect([x.getAttribute("aria-pressed"), map.getAttribute("data-line")]).toEqual(["false", ""]);
    await userEvent.click(screen.getByRole("button", { name: "tap Station A" }));
    expect([map.getAttribute("data-selected"), map.getAttribute("data-focus")]).toEqual(["a", "a"]);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect([map.getAttribute("data-selected"), map.getAttribute("data-focus")]).toEqual(["", "a"]);
  });

  it("is in Bengali", async () => {
    setup("bn");
    expect(await screen.findByRole("heading", { level: 1, name: "নেটওয়ার্ক মানচিত্র" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "পরিকল্পিত লাইন দেখান" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "তালিকা" })).toBeTruthy();
  });
});
