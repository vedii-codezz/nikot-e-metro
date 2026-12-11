// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "./language-provider";
import { ApproximateLabel, LineChip, StateMessage, WalkModeLabel } from "./ui-pieces";

const wrap = (ui: React.ReactNode, lang: "en" | "bn" = "en") => render(<LanguageProvider initialLang={lang}>{ui}</LanguageProvider>);
const line = { nameEn: "X Line", nameBn: "এক্স লাইন", colorHex: "#1D4ED8" };

describe("LineChip", () => {
  it("shows the Line name as text, not colour alone, in the chosen language", () => {
    wrap(<LineChip line={line} />);
    expect(screen.getByText("X Line")).toBeTruthy();
  });
  it("uses the Bengali name with lang=bn", () => {
    wrap(<LineChip line={line} />, "bn");
    expect(screen.getByText("এক্স লাইন").getAttribute("lang")).toBe("bn");
  });
  it("sets the fill and a readable text colour, and flags light casing for Yellow only", () => {
    wrap(<><LineChip line={line} /><LineChip line={{ nameEn: "Y Line", nameBn: "ওয়াই লাইন", colorHex: "#FACC15" }} /></>);
    const blue = screen.getByText("X Line").closest("[data-line-chip]") as HTMLElement;
    const yellow = screen.getByText("Y Line").closest("[data-line-chip]") as HTMLElement;
    expect(blue.style.backgroundColor).toBe("rgb(29, 78, 216)");
    expect(blue.style.color).toBe("rgb(255, 255, 255)");
    expect(blue.dataset.lightCasing).toBe("false");
    expect(yellow.style.color).toBe("rgb(22, 32, 25)");
    expect(yellow.dataset.lightCasing).toBe("true");
  });
});

describe("WalkModeLabel", () => {
  it("says routed with text and an icon", () => {
    wrap(<WalkModeLabel mode="routed" />);
    expect(screen.getByText("Routed")).toBeTruthy();
    expect(document.querySelector("svg[aria-hidden='true']")).toBeTruthy();
  });
  it("says estimated (straight line) in warn colour, in both languages", () => {
    const { unmount } = wrap(<WalkModeLabel mode="estimated" />);
    expect(screen.getByText("Estimated (straight line)").closest("span")!.className).toMatch(/text-warn/);
    unmount();
    wrap(<WalkModeLabel mode="estimated" />, "bn");
    expect(screen.getByText(/আনুমানিক/)).toBeTruthy();
  });
});

describe("ApproximateLabel", () => {
  it("renders the approximate text", () => {
    wrap(<ApproximateLabel />);
    expect(screen.getByText("Approximate")).toBeTruthy();
  });
});

describe("StateMessage", () => {
  it("announces loading politely and errors assertively", () => {
    wrap(<><StateMessage kind="loading" text="Loading" /><StateMessage kind="error" text="Broke" /></>);
    expect(screen.getByRole("status").textContent).toContain("Loading");
    expect(screen.getByRole("alert").textContent).toContain("Broke");
  });
  it("shows an action button when given, e.g. retry", () => {
    wrap(<StateMessage kind="error" text="Broke" action={{ label: "Try again", onClick: () => {} }} />);
    expect(screen.getByRole("button", { name: "Try again" }).className).toMatch(/min-h-11/);
  });
  it("empty is a plain status message", () => {
    wrap(<StateMessage kind="empty" text="Nothing here" />);
    expect(screen.getByRole("status").textContent).toContain("Nothing here");
  });
});
