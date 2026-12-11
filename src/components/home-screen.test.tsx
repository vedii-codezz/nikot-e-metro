// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decodePlace, encodePlace } from "@/lib/places";
import { HomeScreen } from "./home-screen";
import { LanguageProvider } from "./language-provider";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
beforeEach(() => {
  push.mockReset();
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ results: [{ type: "station", id: "stn-a", nameEn: "Station A", nameBn: "স্টেশন এ", lat: 22.5, lon: 88.3, score: 1 }] }) }) as Response));
});
afterEach(() => vi.unstubAllGlobals());
const setup = (lang: "en" | "bn" = "en", initialFrom?: string) => render(<LanguageProvider initialLang={lang}><HomeScreen initialFrom={initialFrom} /></LanguageProvider>);
const startA = encodePlace({ kind: "station", id: "stn-z", nameEn: "Preset Z", nameBn: "প্রিসেট", lat: 22.5, lon: 88.3 });

describe("HomeScreen", () => {
  it("starts from My location and offers Nearest right away", async () => {
    setup();
    expect(screen.getByText("My location")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Find nearest station" }));
    expect(push).toHaveBeenCalledWith("/nearest?from=me");
  });

  it("will not plan a journey until a destination is chosen", async () => {
    setup();
    const plan = screen.getByRole("button", { name: "Plan journey" });
    expect(plan.getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(plan);
    expect(push).not.toHaveBeenCalled();
  });

  it("plans from My location to the chosen place; the URL carries 'me', never coordinates of the user", async () => {
    setup();
    await userEvent.type(screen.getByRole("combobox", { name: "To" }), "stat");
    await userEvent.click(await screen.findByRole("option"));
    await userEvent.click(screen.getByRole("button", { name: "Plan journey" }));
    const [href] = push.mock.calls[0] as [string];
    const q = new URL(href, "http://x").searchParams;
    expect(new URL(href, "http://x").pathname).toBe("/journey");
    expect(q.get("from")).toBe("me");
    expect(decodePlace(q.get("to"))).toMatchObject({ kind: "station", id: "stn-a" });
  });

  it("lets the user pick a different start, and go back to My location", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Change start" }));
    await userEvent.type(screen.getByRole("combobox", { name: "From" }), "stat");
    await userEvent.click(await screen.findByRole("option"));
    expect(screen.getByText("Station A")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Find nearest station" }));
    expect(decodePlace(new URL(push.mock.calls[0][0] as string, "http://x").searchParams.get("from"))).toMatchObject({ id: "stn-a" });
    await userEvent.click(screen.getByRole("button", { name: "Use my location" }));
    await waitFor(() => expect(screen.getByText("My location")).toBeTruthy());
  });

  it("starts from a preset place when ?from is valid, and ignores a bad one", () => {
    const { unmount } = setup("en", startA);
    expect(screen.getByText("Preset Z")).toBeTruthy();
    unmount();
    setup("en", "garbage");
    expect(screen.getByText("My location")).toBeTruthy();
  });

  it("shows Swap only when both ends are places, and swaps them", async () => {
    setup("en", startA);
    expect(screen.queryByRole("button", { name: "Swap start and destination" })).toBeNull(); // no destination yet
    await userEvent.type(screen.getByRole("combobox", { name: "To" }), "stat");
    await userEvent.click(await screen.findByRole("option"));
    await userEvent.click(screen.getByRole("button", { name: "Swap start and destination" }));
    expect(screen.getByText("Preset Z").closest("p")!.textContent).toContain("To");
    expect(screen.getByText("Station A").closest("p")!.textContent).toContain("From");
  });

  it("never shows Swap while the start is My location", async () => {
    setup();
    await userEvent.type(screen.getByRole("combobox", { name: "To" }), "stat");
    await userEvent.click(await screen.findByRole("option"));
    expect(screen.queryByRole("button", { name: "Swap start and destination" })).toBeNull();
  });

  it("is in Bengali when the language is bn", () => {
    setup("bn");
    expect(screen.getByRole("button", { name: "নিকটতম স্টেশন খুঁজুন" })).toBeTruthy();
    expect(screen.getByText("আমার অবস্থান")).toBeTruthy();
  });
});
