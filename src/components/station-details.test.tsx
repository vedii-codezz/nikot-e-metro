// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "./language-provider";
import { StationDetails } from "./station-details";

const base = {
  id: "stn-a", nameEn: "Station A", nameBn: "স্টেশন এ", aliases: [], lat: 22.5, lon: 88.3, status: "operational", verified: true, structure: null,
  lines: [{ id: "x", nameEn: "X Line", nameBn: "এক্স লাইন", colorHex: "#1D4ED8" }, { id: "y", nameEn: "Y Line", nameBn: "ওয়াই লাইন", colorHex: "#15803D" }],
  interchanges: [{ toStationId: "stn-a", toStationNameEn: "Station A", toStationNameBn: "স্টেশন এ", toLineId: "y", walkDistanceM: 90, notesEn: null, notesBn: null }],
  nearbyLandmarks: [{ id: "l1", nameEn: "Landmark One", nameBn: "ল্যান্ডমার্ক ১", category: "hospital", lat: 22.5, lon: 88.3, straightLineM: 350 }],
  entrances: [{ id: 7, label: "1", nameEn: "North gate", nameBn: "উত্তর গেট", lat: 22.5, lon: 88.3 }],
};
const fetchMock = vi.fn();
const reply = (status: number, json: unknown) => fetchMock.mockResolvedValue(new Response(JSON.stringify(json), { status }));
const setup = (lang: "en" | "bn" = "en") => render(<LanguageProvider initialLang={lang}><StationDetails id="stn-a" /></LanguageProvider>);
beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => vi.unstubAllGlobals());

describe("StationDetails offline", () => {
  const net = {
    type: "FeatureCollection",
    features: [{ type: "Feature", geometry: { type: "Point", coordinates: [88.3, 22.5] }, properties: { kind: "station", id: "stn-a", nameEn: "Station A", nameBn: "স্টেশন এ", lineIds: ["x"], status: "planned", verified: true } }],
    lines: [{ id: "x", nameEn: "X Line", nameBn: "এক্স লাইন", colorHex: "#1D4ED8" }],
  };
  const offline = (cached: unknown) =>
    fetchMock.mockImplementation(async (url: string) => {
      if (url === "/api/network?include=all" && cached) return new Response(JSON.stringify(cached));
      throw new TypeError("offline");
    });

  it("shows the names, Lines and status from the saved network and says what is missing", async () => {
    offline(net);
    setup();
    expect(await screen.findByRole("heading", { level: 1, name: "Station A" })).toBeTruthy();
    expect(screen.getByText("X Line")).toBeTruthy();
    expect(screen.getByText(/not open for journeys/)).toBeTruthy();
    expect(screen.getByText(/need a connection/)).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull(); // no journey planning without a connection
  });

  it("gives up on a request that never answers, so the saved Station can show", async () => {
    reply(200, base);
    const timeout = vi.spyOn(AbortSignal, "timeout");
    setup();
    await screen.findByRole("heading", { level: 1 });
    expect(timeout).toHaveBeenCalledWith(5000);
    expect((fetchMock.mock.calls[0][1] as RequestInit).signal).toBeInstanceOf(AbortSignal);
    timeout.mockRestore();
  });

  it("shows the connection error when nothing was saved", async () => {
    offline(null);
    setup();
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});

describe("StationDetails", () => {
  it("shows names in both languages, Line chips, Interchange, Entrances and nearby Landmarks", async () => {
    reply(200, base);
    setup();
    expect(await screen.findByRole("heading", { level: 1, name: "Station A" })).toBeTruthy();
    expect(screen.getByText("স্টেশন এ").getAttribute("lang")).toBe("bn");
    expect(screen.getAllByText("X Line").length).toBeGreaterThan(0);
    const inter = screen.getByRole("heading", { name: "Interchange" }).parentElement!;
    expect(within(inter).getByText("Y Line")).toBeTruthy();
    expect(inter.textContent).toContain("Walk about 90 m between platforms");
    expect(screen.getByText("1 · North gate")).toBeTruthy();
    const nearby = screen.getByRole("heading", { name: "Nearby" }).parentElement!;
    expect(nearby.textContent).toContain("Landmark One");
    expect(nearby.textContent).toContain("350 m in a straight line");
  });

  it("calls the Station Details endpoint with the id encoded", async () => {
    reply(200, base);
    setup();
    await screen.findByRole("heading", { level: 1 });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/stations/stn-a");
  });

  it("hides empty sections instead of saying 'unknown'", async () => {
    reply(200, { ...base, interchanges: [], entrances: [], nearbyLandmarks: [] });
    setup();
    await screen.findByRole("heading", { level: 1 });
    for (const h of ["Interchange", "Entrances", "Nearby"]) expect(screen.queryByRole("heading", { name: h })).toBeNull();
  });

  it("names the other Station only when the Interchange is between different Stations", async () => {
    reply(200, { ...base, interchanges: [{ ...base.interchanges[0], toStationId: "stn-b", toStationNameEn: "Station B", toStationNameBn: "স্টেশন বি" }] });
    setup();
    const inter = (await screen.findByRole("heading", { name: "Interchange" })).parentElement!;
    expect(inter.textContent).toContain("at Station B");
  });

  it("does not repeat the Station's own name for a same-Station Interchange", async () => {
    reply(200, base);
    setup();
    const inter = (await screen.findByRole("heading", { name: "Interchange" })).parentElement!;
    expect(inter.textContent).not.toContain(" at ");
  });

  it("an Interchange with no verified walk distance is labelled approximate, not given a number", async () => {
    reply(200, { ...base, interchanges: [{ ...base.interchanges[0], walkDistanceM: null }] });
    setup();
    const inter = (await screen.findByRole("heading", { name: "Interchange" })).parentElement!;
    expect(within(inter).getByText("Approximate")).toBeTruthy();
    expect(inter.textContent).not.toContain("Walk about");
  });

  it("links to Plan to here, with no user coordinates", async () => {
    reply(200, base);
    setup();
    const href = (await screen.findByRole("link", { name: "Plan to here" })).getAttribute("href")!;
    const q = new URL(href, "http://x").searchParams;
    expect(new URL(href, "http://x").pathname).toBe("/journey");
    expect(q.get("from")).toBe("me");
    expect(q.get("to")).toMatch(/^station:stn-a\|Station A\|/);
  });

  it("links Plan from here to Home with this Station as the start", async () => {
    reply(200, base);
    setup();
    const href = (await screen.findByRole("link", { name: "Plan from here" })).getAttribute("href")!;
    expect(new URL(href, "http://x").pathname).toBe("/");
    expect(new URL(href, "http://x").searchParams.get("from")).toMatch(/^station:stn-a\|Station A\|/);
  });

  it("warns when the Station is not operational or not verified", async () => {
    reply(200, { ...base, status: "planned" });
    setup();
    expect(await screen.findByText("This station is not open for journeys yet.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Plan to here" })).toBeNull();
  });

  it("maps NOT_FOUND to a message", async () => {
    reply(404, { error: { code: "NOT_FOUND" } });
    setup();
    expect((await screen.findByRole("alert")).textContent).toContain("could not find");
  });

  it("is in Bengali with Bengali digits", async () => {
    reply(200, base);
    setup("bn");
    expect(await screen.findByRole("heading", { level: 1, name: "স্টেশন এ" })).toBeTruthy();
    expect(screen.getByText(/সরলরেখায় ৩৫০ মি/)).toBeTruthy();
  });
});
