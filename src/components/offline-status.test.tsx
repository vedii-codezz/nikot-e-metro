// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "./language-provider";
import { OfflineStatus } from "./offline-status";

const online = (value: boolean) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);
const setup = (lang: "en" | "bn" = "en") => render(<LanguageProvider initialLang={lang}><OfflineStatus /></LanguageProvider>);
afterEach(() => {
  vi.restoreAllMocks();
  document.cookie = "lang=; Max-Age=0";
});

describe("OfflineStatus", () => {
  it("says nothing online, then announces going offline and coming back", () => {
    const spy = online(true);
    setup();
    const region = screen.getByRole("status");
    expect(region.textContent).toBe("");
    spy.mockReturnValue(false);
    act(() => void window.dispatchEvent(new Event("offline")));
    expect(region.textContent).toContain("You're offline");
    spy.mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event("online")));
    expect(region.textContent).toBe("");
  });

  it("is in Bengali", () => {
    online(false);
    setup("bn");
    expect(screen.getByRole("status").textContent).toContain("আপনি অফলাইনে আছেন");
  });

  it("follows the language cookie when the page was saved in the other language", async () => {
    online(false);
    document.cookie = "lang=bn";
    setup("en");
    expect(await screen.findByText(/আপনি অফলাইনে আছেন/)).toBeTruthy();
  });
});
