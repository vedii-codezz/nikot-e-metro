// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encodePlace } from "@/lib/places";
import { LanguageProvider } from "./language-provider";
import { NearestScreen } from "./nearest-screen";

const line = { id: "x", nameEn: "X Line", nameBn: "এক্স লাইন", colorHex: "#1D4ED8" };
const station = (id: string, walk: "routed" | "estimated", distanceM = 190) => ({
  id, nameEn: `Station ${id}`, nameBn: `স্টেশন ${id}`, lat: 22.5, lon: 88.3, lines: [line], straightLineM: 140,
  walk: { mode: walk, distanceM, durationS: 152, geometry: { type: "LineString", coordinates: [[88.3, 22.5], [88.301, 22.501]] } },
});
const body = (stations: unknown[], walkingFallback = false) => ({ origin: { lat: 22.5, lon: 88.3 }, walkingFallback, stations });

vi.mock("./mini-map", () => ({ MiniMap: (p: { overlay: unknown }) => <div data-testid="mini" data-overlay={JSON.stringify(p.overlay)} /> }));
const fetchMock = vi.fn();
const geolocate = (result: "ok" | 1 | 2 | 3, at = { latitude: 22.5, longitude: 88.3 }) =>
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: (s: PositionCallback, e: PositionErrorCallback) => (result === "ok" ? s({ coords: at } as GeolocationPosition) : e({ code: result } as GeolocationPositionError)) } });
// /api/stations/nearest answers `reply`; /api/walk answers from `walkReplies` in order (default: routing off, so the upgrade loop stops at once).
const routedLeg = (distanceM: number) => ({ leg: { mode: "routed", distanceM, durationS: 240, geometry: { coordinates: [[88.3, 22.5], [88.3005, 22.5005]] } }, fellBack: false });
let walkReplies: unknown[] = [];
const reply = (status: number, json: unknown) =>
  fetchMock.mockImplementation(async (url: string) =>
    url === "/api/walk"
      ? new Response(JSON.stringify(walkReplies.shift() ?? { leg: { mode: "estimated", distanceM: 1, durationS: 1, geometry: { coordinates: [] } }, fellBack: false }))
      : new Response(JSON.stringify(json), { status }),
  );
const setup = (from: string | undefined, lang: "en" | "bn" = "en") => render(<LanguageProvider initialLang={lang}><NearestScreen from={from} /></LanguageProvider>);

beforeEach(() => { walkReplies = []; fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => vi.unstubAllGlobals());

describe("NearestScreen from My location", () => {
  it("locates, POSTs the point in the body (never the URL), and lists Stations with Line chips, distance, time and mode", async () => {
    geolocate("ok");
    reply(200, body([station("a", "routed"), station("b", "estimated", 420)]));
    setup("me");
    expect(await screen.findByRole("heading", { name: "Station a" })).toBeTruthy();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/stations/nearest");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ lat: 22.5, lon: 88.3, walk: "estimated" }); // estimates first; no router wait
    expect(screen.getAllByText("X Line")).toHaveLength(2);
    expect(screen.getByText("190 m · 3 min walk")).toBeTruthy();
    expect(screen.getByText("Routed")).toBeTruthy();
    expect(screen.getByText("Estimated (straight line)")).toBeTruthy();
  });

  it("draws the walks on a mini map with the user's pin (estimated walks dashed)", async () => {
    geolocate("ok");
    reply(200, body([station("a", "estimated")]));
    setup("me");
    const overlay = JSON.parse((await screen.findByTestId("mini")).getAttribute("data-overlay")!);
    expect(overlay.lines).toEqual([{ coordinates: [[88.3, 22.5], [88.301, 22.501]], dashed: true }]);
    expect(overlay.you).toEqual({ lat: 22.5, lon: 88.3 });
  });

  it("shows estimates at once, then swaps each routed walk in as it arrives, announcing it politely", async () => {
    geolocate("ok");
    walkReplies = [routedLeg(300), routedLeg(500)];
    reply(200, body([station("a", "estimated", 190), station("b", "estimated", 420)]));
    setup("me");
    await screen.findByRole("heading", { name: "Station a" });
    expect(await screen.findByText("300 m · 4 min walk")).toBeTruthy(); // station a upgraded
    expect(await screen.findByText("500 m · 4 min walk")).toBeTruthy(); // then b
    expect(screen.getAllByText("Routed")).toHaveLength(2);
    expect(screen.queryByText("Estimated (straight line)")).toBeNull();
    const live = screen.getByText("Walking route to Station b found");
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(live.className).toMatch(/sr-only/); // nothing visible is added, so nothing shifts
    const walkCalls = fetchMock.mock.calls.filter((c) => c[0] === "/api/walk");
    expect(walkCalls).toHaveLength(2);
    expect(JSON.parse((walkCalls[0][1] as RequestInit).body as string)).toEqual({ from: { lat: 22.5, lon: 88.3 }, to: { lat: 22.5, lon: 88.3 } });
  });

  it("leaves a leg estimated, with the fallback notice, when its upgrade falls back", async () => {
    geolocate("ok");
    walkReplies = [{ leg: { mode: "estimated", distanceM: 190, durationS: 152, geometry: { coordinates: [] } }, fellBack: true }];
    reply(200, body([station("a", "estimated")]));
    setup("me");
    expect(await screen.findByText(/Walking routes are unavailable/)).toBeTruthy();
    expect(screen.getByText("Estimated (straight line)")).toBeTruthy();
  });

  it("shows the fallback notice only when the API says walking fell back", async () => {
    geolocate("ok");
    reply(200, body([station("a", "estimated")], true));
    const { unmount } = setup("me");
    expect(await screen.findByText(/Walking routes are unavailable/)).toBeTruthy();
    unmount();
    reply(200, body([station("a", "estimated")], false));
    setup("me");
    await screen.findByRole("heading", { name: "Station a" });
    expect(screen.queryByText(/Walking routes are unavailable/)).toBeNull();
  });

  it("links each Station to Directions (journey from me) and Details", async () => {
    geolocate("ok");
    reply(200, body([station("a", "routed")]));
    setup("me");
    await screen.findByRole("heading", { name: "Station a" });
    const dir = screen.getByRole("link", { name: /Directions/ }).getAttribute("href")!;
    const q = new URL(dir, "http://x").searchParams;
    expect(new URL(dir, "http://x").pathname).toBe("/journey");
    expect(q.get("from")).toBe("me");
    expect(q.get("to")).toMatch(/^station:a\|/);
    expect(screen.getByRole("link", { name: /Details/ }).getAttribute("href")).toBe("/stations/a");
    expect(dir).not.toContain("22.5|88.3|"); // no user coordinates in links
  });

  it.each([[1, "Location permission is off"], [2, "Your location is not available"], [3, "took too long"]] as const)(
    "geolocation error %s shows a clear message with a way to search, and never calls the API",
    async (code, text) => {
      geolocate(code);
      setup("me");
      expect((await screen.findByRole("alert")).textContent).toContain(text);
      expect(screen.getByRole("link", { name: "Search for a place" }).getAttribute("href")).toBe("/");
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("outside Kolkata is its own message and does not call the API", async () => {
    geolocate("ok", { latitude: 28.6, longitude: 77.2 });
    setup("me");
    expect((await screen.findByRole("alert")).textContent).toContain("outside the Kolkata service area");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps API errors to messages with Try again", async () => {
    geolocate("ok");
    reply(500, { error: { code: "INTERNAL" } });
    setup("me");
    expect((await screen.findByRole("alert")).textContent).toContain("Something went wrong");
    reply(200, body([station("a", "routed")]));
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Station a" })).toBeTruthy();
  });

  it("is in Bengali, with Bengali digits", async () => {
    geolocate("ok");
    reply(200, body([station("a", "routed")]));
    setup("me", "bn");
    expect(await screen.findByRole("heading", { name: "স্টেশন a" })).toBeTruthy();
    expect(screen.getByText("১৯০ মি · হাঁটা ৩ মিনিট")).toBeTruthy();
  });

  it("says so when no Station is returned", async () => {
    geolocate("ok");
    reply(200, body([]));
    setup("me");
    expect(await screen.findByText("No stations found near this place.")).toBeTruthy();
  });
});

describe("NearestScreen from a chosen place", () => {
  it("a chosen place gets no 'you are here' pin", async () => {
    reply(200, body([station("a", "routed")]));
    setup(encodePlace({ kind: "landmark", id: "l", nameEn: "L", nameBn: "এল", lat: 22.51, lon: 88.31 }));
    expect(JSON.parse((await screen.findByTestId("mini")).getAttribute("data-overlay")!).you).toBeUndefined();
  });

  it("uses the place's own coordinates and does not ask for the user's location", async () => {
    const asked = vi.fn();
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: asked } });
    reply(200, body([station("a", "routed")]));
    setup(encodePlace({ kind: "landmark", id: "l", nameEn: "Landmark L", nameBn: "ল্যান্ডমার্ক", lat: 22.51, lon: 88.31 }));
    await screen.findByRole("heading", { name: "Station a" });
    expect(JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string)).toEqual({ lat: 22.51, lon: 88.31, walk: "estimated" });
    expect(asked).not.toHaveBeenCalled();
    expect(screen.getByText("Near Landmark L")).toBeTruthy();
  });

  it("treats a missing or malformed from as invalid input", async () => {
    setup("garbage");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("not valid"));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
