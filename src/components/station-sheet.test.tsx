// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "./language-provider";
import { StationSheet } from "./station-sheet";

const detail = { id: "stn-a", nameEn: "Station A", nameBn: "স্টেশন এ", aliases: [], lat: 22.5, lon: 88.3, status: "operational", verified: true, lines: [], interchanges: [], nearbyLandmarks: [], entrances: [] };
beforeEach(() => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(detail)))));
afterEach(() => vi.unstubAllGlobals());

const setup = (onClose = vi.fn()) => {
  const r = render(
    <LanguageProvider initialLang="en">
      <button>Opener</button>
      <StationSheet id="stn-a" onClose={onClose} />
    </LanguageProvider>,
  );
  return { onClose, ...r };
};

describe("StationSheet motion", () => {
  it("slides up only when motion is allowed", () => {
    render(<LanguageProvider initialLang="en"><StationSheet id="a" onClose={() => {}} /></LanguageProvider>);
    const sheet = screen.getByRole("dialog");
    expect(sheet.className).toContain("motion-safe:transition-transform");
    expect(sheet.className).toContain("starting:translate-y-full");
    expect(sheet.className).not.toMatch(/(^| )transition/);
  });
});

describe("StationSheet", () => {
  it("is a modal dialog with a name, showing the Station Details, and moves focus to Close", async () => {
    setup();
    const dialog = screen.getByRole("dialog", { name: "Station details" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(await screen.findByRole("heading", { name: "Station A" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
  });

  it("links to the full Station Details page", async () => {
    setup();
    expect((await screen.findByRole("link", { name: "Full details" })).getAttribute("href")).toBe("/stations/stn-a");
  });

  it("closes with Escape and with the Close button", async () => {
    const { onClose } = setup();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("keeps Tab inside the dialog (focus trap), both directions", async () => {
    setup();
    await screen.findByRole("heading", { name: "Station A" });
    const dialog = screen.getByRole("dialog");
    for (let i = 0; i < 6; i++) {
      await userEvent.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    for (let i = 0; i < 6; i++) {
      await userEvent.tab({ shift: true });
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
  });

  it("returns focus to the element that was focused before it opened", async () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const { unmount } = setup();
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });
});
