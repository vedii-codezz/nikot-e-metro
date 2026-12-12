// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "./language-provider";
import { OfflineScreen } from "./offline-screen";

const setup = () => render(<LanguageProvider initialLang="en"><OfflineScreen /></LanguageProvider>);
afterEach(() => {
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});

describe("OfflineScreen", () => {
  it("says the page needs a connection and links to the map", () => {
    history.replaceState(null, "", "/journey?from=me");
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "You're offline" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Map" }).getAttribute("href")).toBe("/map");
  });

  it("shows the saved Station when it stands in for a Station page", async () => {
    const net = { type: "FeatureCollection", lines: [], features: [{ type: "Feature", geometry: { type: "Point", coordinates: [88.3, 22.5] }, properties: { kind: "station", id: "stn-a", nameEn: "Station A", nameBn: "", lineIds: [], status: "operational", verified: true } }] };
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url === "/api/network?include=all") return new Response(JSON.stringify(net));
      throw new TypeError("offline");
    }));
    history.replaceState(null, "", "/stations/stn-a");
    setup();
    expect(await screen.findByRole("heading", { level: 1, name: "Station A" })).toBeTruthy();
  });
});
