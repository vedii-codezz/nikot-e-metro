// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encodePlace, type PlaceRef } from "@/lib/places";
import { JourneyScreen } from "./journey-screen";
import { LanguageProvider } from "./language-provider";

vi.mock("@/lib/map/webgl", () => ({ webglAvailable: () => true }));
vi.mock("./three-d/journey-preview", () => ({ JourneyPreview: (p: { legs: unknown[] }) => <div data-testid="preview" data-legs={JSON.stringify(p.legs)} /> }));
// Fictional fixture: walk to A, ride X (A→C via B), change at C to Y, ride to E, walk to the destination.
vi.mock("./mini-map", () => ({ MiniMap: (p: { overlay: unknown; approximatePath: boolean }) => <div data-testid="mini" data-approx={String(p.approximatePath)} data-overlay={JSON.stringify(p.overlay)} /> }));
const names = {
  stations: { a: { nameEn: "Station A", nameBn: "স্টেশন এ" }, b: { nameEn: "Station B", nameBn: "স্টেশন বি" }, c: { nameEn: "Station C", nameBn: "স্টেশন সি" }, e: { nameEn: "Station E", nameBn: "স্টেশন ই" } },
  lines: { x: { nameEn: "X Line", nameBn: "এক্স লাইন", colorHex: "#1D4ED8" }, y: { nameEn: "Y Line", nameBn: "ওয়াই লাইন", colorHex: "#15803D" } },
};
const stationEnd = (id: string) => ({ type: "station", id });
const journey = (over: { walkMode?: "routed" | "estimated"; rideQuality?: "verified" | "approximate"; walkQuality?: "verified" | "approximate"; walkDistanceM?: number | null } = {}) => ({
  best: [] as string[],
  summary: { stops: 6, interchanges: 1, walkingM: 520, walkingMode: over.walkMode ?? "estimated", rideTimeS: 720, rideTimeQuality: over.rideQuality ?? "approximate" },
  legs: [
    { kind: "walk", from: { type: "point", lat: 22.5, lon: 88.3 }, to: stationEnd("a"), mode: over.walkMode ?? "estimated", distanceM: 210, durationS: 168, geometry: { coordinates: [[88.3, 22.5], [88.31, 22.51]] } },
    { kind: "metro", lineId: "x", colorHex: "#1D4ED8", fromStationId: "a", toStationId: "c", stops: 2, stationIds: ["a", "b", "c"], directionEn: "towards Station C", directionBn: "স্টেশন সি অভিমুখে", rideTimeS: 240, rideTimeQuality: over.rideQuality ?? "approximate", geometrySource: "straight", geometry: { coordinates: [[88.3, 22.5], [88.31, 22.51]] } },
    { kind: "interchange", atStationId: "c", fromLineId: "x", toLineId: "y", walkDistanceM: over.walkDistanceM === undefined ? null : over.walkDistanceM, walkQuality: over.walkQuality ?? "approximate" },
    { kind: "metro", lineId: "y", colorHex: "#15803D", fromStationId: "c", toStationId: "e", stops: 4, stationIds: ["c", "d", "e"], directionEn: "towards Station E", directionBn: "স্টেশন ই অভিমুখে", rideTimeS: 480, rideTimeQuality: over.rideQuality ?? "approximate", geometrySource: "straight", geometry: { coordinates: [[88.3, 22.5], [88.31, 22.51]] } },
    { kind: "walk", from: stationEnd("e"), to: { type: "landmark", id: "l" }, mode: over.walkMode ?? "estimated", distanceM: 310, durationS: 248, geometry: { coordinates: [[88.3, 22.5], [88.31, 22.51]] } },
  ],
});
// Option 2: one Line, no change, a longer ride. Its Walking Legs have their own end points.
const altJourney = () => ({
  summary: { stops: 9, interchanges: 0, walkingM: 400, walkingMode: "estimated", rideTimeS: 1080, rideTimeQuality: "approximate" },
  legs: [
    { kind: "walk", from: { type: "point", lat: 22.5, lon: 88.3 }, to: stationEnd("a"), mode: "estimated", distanceM: 190, durationS: 152, geometry: { coordinates: [[88.4, 22.6], [88.41, 22.61]] } },
    { kind: "metro", lineId: "x", colorHex: "#1D4ED8", fromStationId: "a", toStationId: "e", stops: 9, stationIds: ["a", "b", "c", "d", "e"], directionEn: "towards Station E", directionBn: "স্টেশন ই অভিমুখে", rideTimeS: 1080, rideTimeQuality: "approximate", geometrySource: "straight", geometry: { coordinates: [[88.31, 22.51], [88.32, 22.52]] } },
    { kind: "walk", from: stationEnd("e"), to: { type: "landmark", id: "l" }, mode: "estimated", distanceM: 210, durationS: 168, geometry: { coordinates: [[88.5, 22.7], [88.51, 22.71]] } },
  ],
});
const withOptions = (secondBest = ["fewest_interchanges", "least_walking"]) => ({ ...ok(), journeys: [{ ...journey(), best: ["fewest_stops"] }, { ...altJourney(), best: secondBest }] });
const ok = (extra: Record<string, unknown> = {}, over = {}) => ({ walkingFallback: false, suggestWalkOnly: false, names, journeys: [journey(over)], ...extra });

const dest: PlaceRef = { kind: "landmark", id: "l", nameEn: "Landmark L", nameBn: "ল্যান্ডমার্ক এল", lat: 22.52, lon: 88.35 };
const fetchMock = vi.fn();
// /api/journey answers `reply`; /api/walk answers from `walkReplies` in order (default: routing off, so the upgrade loop stops at once).
let walkReplies: unknown[] = [];
let walkGate: Promise<void> = Promise.resolve(); // hold /api/walk answers until a test lets them through
const routedLeg = (distanceM: number) => ({ leg: { mode: "routed", distanceM, durationS: 100, geometry: { coordinates: [[88.3, 22.5], [88.305, 22.505], [88.31, 22.51]] } }, fellBack: false });
const reply = (status: number, json: unknown) =>
  fetchMock.mockImplementation(async (url: string) =>
    url === "/api/walk"
      ? (await walkGate, new Response(JSON.stringify(walkReplies.shift() ?? { leg: { mode: "estimated", distanceM: 1, durationS: 1, geometry: { coordinates: [] } }, fellBack: false })))
      : new Response(JSON.stringify(json), { status }),
  );
const geolocate = (at: { latitude: number; longitude: number } | 1) =>
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: (s: PositionCallback, e: PositionErrorCallback) => (at === 1 ? e({ code: 1 } as GeolocationPositionError) : s({ coords: at } as GeolocationPosition)) } });
const setup = (from = "me", to: string | undefined = encodePlace(dest), lang: "en" | "bn" = "en") => render(<LanguageProvider initialLang={lang}><JourneyScreen from={from} to={to} /></LanguageProvider>);

beforeEach(() => { walkGate = Promise.resolve(); walkReplies = []; fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); geolocate({ latitude: 22.5, longitude: 88.3 }); });
afterEach(() => vi.unstubAllGlobals());

describe("JourneyScreen", () => {
  it("POSTs places in the body: the user's point for 'me', ids for chosen places", async () => {
    reply(200, ok());
    setup();
    await screen.findByRole("heading", { name: /My location/ });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/journey");
    expect(JSON.parse(init.body as string)).toEqual({ origin: { type: "point", lat: 22.5, lon: 88.3 }, destination: { type: "landmark", id: "l" }, alternatives: true, walk: "estimated" });
  });

  it("shows the heading, summary, and an approximate label on ride time built from default hops", async () => {
    reply(200, ok());
    setup();
    expect(await screen.findByRole("heading", { name: "My location → Landmark L" })).toBeTruthy();
    const summary = screen.getByTestId("summary");
    expect(summary.textContent).toContain("12 min ride · 6 stops · 1 change");
    expect(summary.textContent).toContain("520 m walking");
    expect(within(summary).getAllByText("Approximate").length).toBeGreaterThan(0);
    expect(screen.getByText(/standard 2 minutes per stop/)).toBeTruthy();
  });

  it("omits the approximate ride label when every time is verified", async () => {
    reply(200, ok({}, { rideQuality: "verified", walkQuality: "verified", walkDistanceM: 90 }));
    setup();
    await screen.findByTestId("summary");
    expect(screen.queryByText("Approximate")).toBeNull() ;
  });

  it("walks every leg through in order, each Walking Leg with its mode label", async () => {
    reply(200, ok({}, { walkMode: "routed" }));
    setup();
    await screen.findByTestId("summary");
    const items = screen.getAllByRole("listitem").filter((li) => li.getAttribute("data-leg"));
    expect(items.map((li) => li.getAttribute("data-leg"))).toEqual(["walk", "metro", "interchange", "metro", "walk"]);
    expect(items[0].textContent).toContain("Walk 210 m to Station A");
    expect(within(items[0]).getByText("Routed")).toBeTruthy();
    expect(items[4].textContent).toContain("Walk 310 m to Landmark L");
  });

  it("shows Line chips with names, the direction and a stop count with the ride time", async () => {
    reply(200, ok());
    setup();
    await screen.findByTestId("summary");
    const [first, , second] = screen.getAllByRole("listitem").filter((li) => li.getAttribute("data-leg") === "metro" || li.getAttribute("data-leg") === "interchange");
    expect(within(first).getByText("X Line")).toBeTruthy();
    expect(first.textContent).toContain("towards Station C");
    expect(first.textContent).toContain("Station A → Station C");
    expect(first.textContent).toContain("2 stops · 4 min");
    expect(within(second).getByText("Y Line")).toBeTruthy();
  });

  it("expands to show the stops (a real details element, keyboard operable)", async () => {
    reply(200, ok());
    setup();
    await screen.findByTestId("summary");
    const toggle = screen.getAllByText("Show stops")[0];
    expect(toggle.tagName).toBe("SUMMARY");
    const details = toggle.closest("details")!;
    expect(details.open).toBe(false);
    await userEvent.click(toggle);
    expect(details.open).toBe(true);
    expect(within(details).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Station A", "Station B", "Station C"]);
  });

  it("labels an Interchange walk without a verified distance as approximate, and shows a verified one", async () => {
    reply(200, ok());
    const { unmount } = setup();
    const change = (await screen.findByText(/Change at Station C/)).closest("li")!;
    expect(within(change).getByText("Approximate")).toBeTruthy();
    expect(change.textContent).not.toMatch(/Walk about/);
    unmount();
    reply(200, ok({}, { walkQuality: "verified", walkDistanceM: 90 }));
    setup();
    const verified = (await screen.findByText(/Change at Station C/)).closest("li")!;
    expect(verified.textContent).toContain("Walk about 90 m between platforms");
    expect(within(verified).queryByText("Approximate")).toBeNull();
  });

  it("shows the fallback notice and the walk-only suggestion only when the API says so", async () => {
    reply(200, ok({ walkingFallback: true, suggestWalkOnly: true }));
    const { unmount } = setup();
    expect(await screen.findByText(/Walking routes are unavailable/)).toBeTruthy();
    expect(screen.getByText(/less than 1 km apart/)).toBeTruthy();
    unmount();
    reply(200, ok());
    setup();
    await screen.findByTestId("summary");
    expect(screen.queryByText(/Walking routes are unavailable/)).toBeNull();
    expect(screen.queryByText(/less than 1 km apart/)).toBeNull();
  });

  it("draws the route on a mini map: walks dashed when estimated, the user's pin only for 'me', and flags an approximate path", async () => {
    reply(200, ok());
    setup();
    const mini = await screen.findByTestId("mini");
    const overlay = JSON.parse(mini.getAttribute("data-overlay")!);
    expect(overlay.lines).toHaveLength(4); // 2 walks + 2 metro legs; Interchange legs have no path
    expect(overlay.lines.every((l: { dashed: boolean }) => l.dashed)).toBe(true);
    expect(overlay.you).toEqual({ lat: 22.5, lon: 88.3 });
    expect(mini.getAttribute("data-approx")).toBe("true");
  });

  it("shows estimates at once, then swaps each routed walk in with the total and label, announcing it politely", async () => {
    walkReplies = [routedLeg(400), routedLeg(250)];
    let release!: () => void;
    walkGate = new Promise((r) => (release = r));
    reply(200, ok());
    setup();
    await screen.findByTestId("summary");
    expect(screen.getAllByText("Estimated (straight line)").length).toBeGreaterThan(0);
    release();
    expect(await screen.findByText("Walk 400 m to Station A")).toBeTruthy();
    expect(await screen.findByText("Walk 250 m to Landmark L")).toBeTruthy();
    expect(screen.queryByText("Estimated (straight line)")).toBeNull();
    expect(screen.getByTestId("summary").textContent).toContain("650 m walking");
    expect(within(screen.getByTestId("summary")).getByText("Routed")).toBeTruthy();
    const live = screen.getByText("Walking route to Landmark L found");
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(live.className).toMatch(/sr-only/);
    const calls = fetchMock.mock.calls.filter((c) => c[0] === "/api/walk");
    expect(calls).toHaveLength(2);
    expect(JSON.parse((calls[0][1] as RequestInit).body as string)).toEqual({ from: { lat: 22.5, lon: 88.3 }, to: { lat: 22.51, lon: 88.31 } });
  });

  it("keeps a walk estimated and shows the fallback notice when its upgrade falls back", async () => {
    walkReplies = [{ leg: { mode: "estimated", distanceM: 210, durationS: 168, geometry: { coordinates: [] } }, fellBack: true }, routedLeg(250)];
    reply(200, ok());
    setup();
    expect(await screen.findByText(/Walking routes are unavailable/)).toBeTruthy();
    expect(await screen.findByText("Walk 250 m to Landmark L")).toBeTruthy();
    expect(screen.getByText("Walk 210 m to Station A")).toBeTruthy();
  });

  describe("other options", () => {
    it("is not shown when there is only one Journey", async () => {
      reply(200, ok());
      setup();
      await screen.findByTestId("summary");
      expect(screen.queryByRole("group", { name: "Other options" })).toBeNull();
    });

    it("lists the options as radios labelled by what each is best at, the first selected and shown", async () => {
      reply(200, withOptions());
      setup();
      const group = await screen.findByRole("group", { name: "Other options" });
      const radios = within(group).getAllByRole("radio");
      expect(radios.map((r) => (r as HTMLInputElement).checked)).toEqual([true, false]);
      expect(within(group).getByText("Fewest stops")).toBeTruthy();
      expect(within(group).getByText("Fewest changes · Least walking")).toBeTruthy();
      expect(within(group).getByText(/no changes/)).toBeTruthy();
      expect(screen.getByTestId("summary").textContent).toContain("6 stops");
    });

    it("choosing another option swaps in its legs and summary, and upgrades only that option's walks", async () => {
      reply(200, withOptions());
      setup();
      await screen.findByRole("group", { name: "Other options" });
      await userEvent.click(screen.getByRole("radio", { name: /Fewest changes/ }));
      expect(screen.getByTestId("summary").textContent).toContain("9 stops");
      expect(screen.getByText("Walk 190 m to Station A")).toBeTruthy();
      const walks = fetchMock.mock.calls.filter((c) => c[0] === "/api/walk").map((c) => JSON.parse((c[1] as RequestInit).body as string));
      expect(walks.at(-1)).toEqual({ from: { lat: 22.6, lon: 88.4 }, to: { lat: 22.61, lon: 88.41 } }); // the second option's first walk, nothing batched
    });

    it("fades the legs in after a switch, not on first show, and only when motion is allowed", async () => {
      reply(200, withOptions());
      setup();
      await screen.findByRole("group", { name: "Other options" });
      const legs = () => screen.getAllByText("Show stops")[0].closest("li")!.parentElement!;
      expect(legs().className).not.toContain("starting:opacity-0");
      await userEvent.click(screen.getByRole("radio", { name: /Fewest changes/ }));
      expect(legs().className).toContain("starting:opacity-0");
      expect(legs().className).toContain("motion-safe:transition-opacity");
    });

    it("marks a Fastest option as approximate while its ride time is not measured", async () => {
      reply(200, withOptions(["fewest_interchanges", "least_walking", "fastest"]));
      setup();
      const group = await screen.findByRole("group", { name: "Other options" });
      expect(within(group).getByText("Fewest changes · Least walking · Fastest")).toBeTruthy();
      expect(within(group).getAllByText("Approximate")).toHaveLength(1); // only the Fastest card
    });

    it.each([
      ["en", "Other options", "Fewer changes · Less walking", "Balanced"],
      ["bn", "অন্যান্য বিকল্প", "কম লাইন বদল · কম হাঁটা", "ভারসাম্যপূর্ণ"],
    ] as const)("names an option that wins nothing by how it differs, never by number (%s)", async (lang, heading, differs, balanced) => {
      reply(200, { ...ok(), journeys: [{ ...journey(), best: [] }, { ...altJourney(), best: [] }] });
      setup("me", encodePlace(dest), lang);
      const group = await screen.findByRole("group", { name: heading });
      expect(within(group).getByText(balanced)).toBeTruthy();
      expect(within(group).getByText(differs)).toBeTruthy();
      expect(group.textContent).not.toMatch(/Option [0-9]|বিকল্প [০-৯]/);
    });

    it.each([
      ["en", "Other options", "Balanced", "More stops · More walking"],
      ["bn", "অন্যান্য বিকল্প", "ভারসাম্যপূর্ণ", "বেশি স্টেশন · বেশি লাইন বদল"],
    ] as const)("never calls two options Balanced: the second is named by its difference (%s)", async (lang, heading, balanced, second) => {
      const first = { ...altJourney(), best: [] };
      const summary = lang === "en" ? { ...first.summary, stops: 10, walkingM: 500 } : { ...first.summary, stops: 10, interchanges: 1 };
      reply(200, { ...ok(), journeys: [first, { ...altJourney(), summary, best: [] }] });
      setup("me", encodePlace(dest), lang);
      const group = await screen.findByRole("group", { name: heading });
      expect(within(group).getAllByText(balanced)).toHaveLength(1);
      expect(within(group).getByText(second)).toBeTruthy();
    });

    it("is in Bengali", async () => {
      reply(200, withOptions());
      setup("me", encodePlace(dest), "bn");
      const group = await screen.findByRole("group", { name: "অন্যান্য বিকল্প" });
      expect(within(group).getByText("সবচেয়ে কম স্টেশন")).toBeTruthy();
      expect(within(group).getByText("সবচেয়ে কম লাইন বদল · সবচেয়ে কম হাঁটা")).toBeTruthy();
    });
  });

  describe("share", () => {
    const at = { latitude: 22.5, longitude: 88.3 };
    const geolocation = { getCurrentPosition: (s: PositionCallback) => s({ coords: at } as GeolocationPosition) };
    const link = `${location.origin}/journey?${new URLSearchParams({ from: "me", to: encodePlace(dest) })}`;
    const press = async (extra: object, name = "Share this journey") => {
      const user = userEvent.setup(); // installs its own clipboard, so stub navigator after it
      vi.stubGlobal("navigator", { geolocation, ...extra });
      reply(200, ok());
      const view = setup("me", encodePlace(dest), name === "Share this journey" ? "en" : "bn");
      await user.click(await screen.findByRole("button", { name }));
      return view;
    };

    it("copies a link made of the query params only, never the user's location, and says so", async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      await press({ clipboard: { writeText } });
      expect(writeText).toHaveBeenCalledWith(link);
      expect(link).not.toMatch(/22\.5&|22\.5$|88\.3$/);
      expect(screen.getByText("Link copied").getAttribute("role")).toBe("status");
      expect(screen.getByText(/does not include your location/)).toBeTruthy();
    });

    it("uses the share sheet when the device has one", async () => {
      const share = vi.fn().mockResolvedValue(undefined);
      const writeText = vi.fn();
      await press({ share, clipboard: { writeText } });
      expect(share).toHaveBeenCalledWith({ url: link });
      expect(writeText).not.toHaveBeenCalled();
    });

    it("says so when the link cannot be copied", async () => {
      await press({});
      expect(screen.getByRole("status").textContent).toContain("Could not copy");
    });

    it("is in Bengali", async () => {
      await press({ clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } }, "এই যাত্রা শেয়ার করুন");
      expect(screen.getByText("লিংক কপি হয়েছে")).toBeTruthy();
    });
  });

  it("maps NO_ROUTE and other API errors to a message, with Try again", async () => {
    reply(404, { error: { code: "NO_ROUTE" } });
    setup();
    expect((await screen.findByRole("alert")).textContent).toContain("No metro route");
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("explains a denied location and links to search, without calling the API", async () => {
    geolocate(1);
    setup();
    expect((await screen.findByRole("alert")).textContent).toContain("Location permission is off");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks the user to choose places when the link is incomplete or invalid", async () => {
    setup("me", "garbage");
    expect((await screen.findByRole("alert")).textContent).toContain("Choose where");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is fully Bengali with Bengali digits", async () => {
    reply(200, ok());
    setup("me", encodePlace(dest), "bn");
    expect(await screen.findByRole("heading", { name: "আমার অবস্থান → ল্যান্ডমার্ক এল" })).toBeTruthy();
    const summary = screen.getByTestId("summary");
    expect(summary.textContent).toContain("১২ মিনিট যাত্রা");
    expect(summary.textContent).toContain("৬টি স্টেশন");
    expect(screen.getAllByText("এক্স লাইন").length).toBeGreaterThan(0);
    expect(screen.getByText(/স্টেশন সি অভিমুখে/)).toBeTruthy();
  });
});

describe("JourneyScreen preview", () => {
  it("opens the preview from the result, with a step for each moving leg, and closes it", async () => {
    reply(200, ok());
    setup();
    await screen.findByRole("heading", { name: /My location/ });
    expect(screen.queryByTestId("preview")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Preview in 3D" }));
    const legs = JSON.parse((await screen.findByTestId("preview")).getAttribute("data-legs")!);
    expect(legs.map((l: { kind: string; step?: string }) => [l.kind, l.step])).toEqual([
      ["walk", "Walk to Station A"],
      ["metro", "X Line: Station A → Station C"],
      ["interchange", undefined],
      ["metro", "Y Line: Station C → Station E"],
      ["walk", "Walk to Landmark L"],
    ]);
    expect(legs[1].colorHex).toBe("#1D4ED8");
    expect(screen.queryByTestId("mini")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Close preview" }));
    expect(screen.queryByTestId("preview")).toBeNull();
  });
});
