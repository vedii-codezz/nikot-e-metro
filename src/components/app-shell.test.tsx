// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ISSUES_URL } from "@/lib/site";
import { AppShell } from "./app-shell";
import { LanguageProvider } from "./language-provider";

let path = "/";
vi.mock("next/navigation", () => ({ usePathname: () => path }));

const shell = (lang: "en" | "bn" = "en") =>
  render(
    <LanguageProvider initialLang={lang}>
      <AppShell>
        <h1>Page</h1>
        <button>Inside page</button>
      </AppShell>
    </LanguageProvider>,
  );
beforeEach(() => void (path = "/"));

describe("AppShell", () => {
  it("has a skip link as the very first tab stop, pointing at the main landmark", async () => {
    shell();
    await userEvent.tab();
    const skip = screen.getByRole("link", { name: "Skip to content" });
    expect(skip).toBe(document.activeElement);
    expect(skip.getAttribute("href")).toBe("#main");
    expect(screen.getByRole("main").id).toBe("main");
  });

  it("shows the app name and the Language Toggle in the header", () => {
    shell();
    const header = screen.getByRole("banner");
    expect(within(header).getByText("Nikot-e-Metro")).toBeTruthy();
    expect(within(header).getByRole("button", { name: "English / বাংলা" })).toBeTruthy();
  });

  it("renders the page inside <main>", () => {
    shell();
    expect(within(screen.getByRole("main")).getByRole("heading", { name: "Page" })).toBeTruthy();
  });

  it("is fully in Bengali when the language is bn", () => {
    shell("bn");
    expect(screen.getByRole("link", { name: "মূল অংশে যান" })).toBeTruthy();
    expect(within(screen.getByRole("banner")).getByText("নিকটে মেট্রো")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "প্রধান মেনু" })).toBeTruthy();
  });
});

describe("bottom navigation", () => {
  it("has Home, Nearest and Map, each a link with a text label", () => {
    shell();
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["Home", "/"], ["Nearest", "/nearest"], ["Map", "/map"]]);
  });

  it("marks the current page with aria-current and a text-weight cue, not colour alone", () => {
    path = "/nearest";
    shell();
    const nearest = screen.getByRole("link", { name: "Nearest" });
    expect(nearest.getAttribute("aria-current")).toBe("page");
    expect(nearest.className).toMatch(/font-bold/);
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBeNull();
  });

  it("treats a sub-path as the section it belongs to, and Home only for exactly /", () => {
    path = "/nearest/anything";
    shell();
    expect(screen.getByRole("link", { name: "Nearest" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBeNull();
  });

  it("has touch targets of at least 44 px", () => {
    shell();
    for (const a of within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link")) expect(a.className).toMatch(/min-h-11/);
  });
});

describe("layout", () => {
  it("keeps the footer clear of the fixed bottom nav with bottom padding", () => {
    shell();
    expect(screen.getByRole("navigation", { name: "Main" }).className).toMatch(/\bfixed\b/);
    expect(screen.getByRole("contentinfo").className).toMatch(/pb-24/);
  });
});

describe("footer", () => {
  it("links the repo issues page as the contact (no email) and lists the attributions", () => {
    shell();
    const footer = screen.getByRole("contentinfo");
    const link = within(footer).getByRole("link", { name: /GitHub/ });
    expect(link.getAttribute("href")).toBe(ISSUES_URL);
    expect(ISSUES_URL).toBe("https://github.com/vedii-codezz/nikot-e-metro/issues");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(footer.textContent).not.toMatch(/@[a-z0-9-]+\.[a-z]{2,}/i);
    for (const part of ["OpenStreetMap", "ODbL", "Metro Railway Kolkata", "FOSSGIS"]) expect(footer.textContent).toContain(part);
  });

  it("links to the About page", () => {
    shell();
    expect(within(screen.getByRole("contentinfo")).getByRole("link", { name: "About and credits" }).getAttribute("href")).toBe("/about");
  });

  it("links to the privacy note", () => {
    shell();
    expect(within(screen.getByRole("contentinfo")).getByRole("link", { name: "Privacy" }).getAttribute("href")).toBe("/privacy");
  });

  it("is available in Bengali too", () => {
    shell("bn");
    const footer = screen.getByRole("contentinfo");
    expect(footer.textContent).toMatch(/[ঀ-৿]/);
    expect(footer.textContent).toContain("OpenStreetMap");
  });
});
