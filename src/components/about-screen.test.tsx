// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { bn } from "@/lib/i18n/bn";
import { en } from "@/lib/i18n/en";
import { ISSUES_URL } from "@/lib/site";
import { AboutScreen } from "./about-screen";
import { LanguageProvider } from "./language-provider";

const setup = (lang: "en" | "bn" = "en") => render(<LanguageProvider initialLang={lang}><AboutScreen /></LanguageProvider>);

describe("AboutScreen", () => {
  it("credits OpenStreetMap (ODbL), OpenFreeMap, Metro Railway Kolkata and FOSSGIS", () => {
    setup();
    const text = document.body.textContent!;
    for (const part of ["OpenStreetMap contributors", "ODbL", "OpenFreeMap", "Metro Railway Kolkata", "FOSSGIS"]) expect(text).toContain(part);
  });

  it("links the sources, opening in a new tab safely", () => {
    setup();
    const links = screen.getAllByRole("link");
    const hrefs = links.map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("https://www.openstreetmap.org/copyright");
    expect(hrefs).toContain("https://openfreemap.org");
    expect(hrefs).toContain("https://routing.openstreetmap.de");
    expect(hrefs).toContain(ISSUES_URL);
    for (const a of links) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toContain("noopener");
    }
  });

  it("gives the issues URL as the contact and no email address", () => {
    setup();
    expect(document.body.textContent).not.toMatch(/@[a-z0-9-]+\.[a-z]{2,}/i);
    expect(within(screen.getByRole("region", { name: "Contact" })).getByRole("link").getAttribute("href")).toBe(ISSUES_URL);
  });

  it("says the data and the app are not official, states what is approximate, and that location is not stored", () => {
    setup();
    const text = document.body.textContent!;
    expect(text).toMatch(/independent project/i);
    expect(text).toMatch(/not.*live/i);
    expect(text).toContain(en.privacy.sections[0].items[2]);
  });

  it.each([["en", en], ["bn", bn]] as const)("says the same about location as the privacy page (%s)", (lang, d) => {
    setup(lang);
    const note = d.privacy.sections[0].items[2];
    expect(note).toMatch(lang === "en" ? /never saved to disk or logged.*up to 1 hour/ : /ডিস্কে.*১ ঘণ্টা/);
    expect(document.body.textContent).toContain(note);
  });

  it("has a main heading and section headings", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "About" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThanOrEqual(4);
  });

  it("is in Bengali with the source names kept in Latin script", () => {
    setup("bn");
    expect(screen.getByRole("heading", { level: 1, name: "পরিচিতি" })).toBeTruthy();
    expect(document.body.textContent).toContain("OpenFreeMap");
    expect(document.body.textContent).toMatch(/[ঀ-৿]/);
  });
});
