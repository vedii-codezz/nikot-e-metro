// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "./language-provider";

vi.mock("./network-map-lazy", () => ({
  NetworkMapLazy: (p: { overlay: unknown; interactive: boolean; showPlanned: boolean }) => <div data-testid="map" data-overlay={JSON.stringify(p.overlay)} data-interactive={String(p.interactive)} data-planned={String(p.showPlanned)} />,
}));
const { MiniMap } = await import("./mini-map");
const net = { type: "FeatureCollection", features: [], lines: [] };
const fetchMock = vi.fn();
beforeEach(() => { fetchMock.mockReset().mockResolvedValue(new Response(JSON.stringify(net))); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => vi.unstubAllGlobals());
const overlay = { lines: [{ coordinates: [[88.3, 22.5], [88.31, 22.51]] as [number, number][], dashed: true }], you: { lat: 22.5, lon: 88.3 } };
const settle = () => new Promise((r) => setTimeout(r, 900)); // the map waits ~0.8 s so the list paints first
const setup = (props: { note?: boolean } = {}) => render(<LanguageProvider initialLang="en"><MiniMap overlay={overlay} approximatePath={props.note} /></LanguageProvider>);

describe("MiniMap", () => {
  it("shows the operational network with the route on top, as a non-interactive map", async () => {
    setup();
    expect(screen.queryByTestId("map")).toBeNull(); // not before the idle wait
    const map = await screen.findByTestId("map", {}, { timeout: 3000 });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/network");
    expect(JSON.parse(map.getAttribute("data-overlay")!)).toEqual(overlay);
    expect(map.getAttribute("data-interactive")).toBe("false");
    expect(map.getAttribute("data-planned")).toBe("false");
  });
  it("says when the path is approximate", async () => {
    setup({ note: true });
    await screen.findByTestId("map", {}, { timeout: 3000 });
    expect(screen.getByText("Approximate path")).toBeTruthy();
  });
  it("renders nothing if the network cannot be loaded (the written list is the real content)", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 500 }));
    const { container } = setup();
    await settle();
    expect(container.querySelector("[data-testid=map]")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
