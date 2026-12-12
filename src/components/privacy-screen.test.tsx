// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "./language-provider";
import { PrivacyScreen } from "./privacy-screen";

const setup = (lang: "en" | "bn" = "en") => render(<LanguageProvider initialLang={lang}><PrivacyScreen /></LanguageProvider>);

describe("PrivacyScreen", () => {
  it("says what happens to the location, including the router it is sent to and the in-memory copy", () => {
    setup();
    const text = document.body.textContent!;
    for (const part of [/never saved to disk or logged/i, /FOSSGIS/, /memory/i, /OpenFreeMap/, /Vercel/, /language/i, /no accounts/i]) expect(text).toMatch(part);
  });

  it("has a main heading and section headings", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "Privacy" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThanOrEqual(3);
  });

  it("is in Bengali", () => {
    setup("bn");
    expect(screen.getByRole("heading", { level: 1, name: "গোপনীয়তা" })).toBeTruthy();
    expect(document.body.textContent).toContain("FOSSGIS");
  });
});
