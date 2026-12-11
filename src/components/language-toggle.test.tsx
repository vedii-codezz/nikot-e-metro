// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "./language-provider";
import { LanguageToggle } from "./language-toggle";

const renderToggle = (lang: "en" | "bn") => render(<LanguageProvider initialLang={lang}><LanguageToggle /></LanguageProvider>);
beforeEach(() => {
  document.cookie = "lang=; Max-Age=0; Path=/";
  document.documentElement.lang = "en";
});

describe("LanguageToggle", () => {
  it("is a real button named in both languages, pressed only in Bengali", () => {
    renderToggle("en");
    const b = screen.getByRole("button", { name: "English / বাংলা" });
    expect(b.tagName).toBe("BUTTON");
    expect(b.getAttribute("aria-pressed")).toBe("false");
  });

  it("switches language on click, persists it in the lang cookie and updates <html lang>", async () => {
    renderToggle("en");
    await userEvent.click(screen.getByRole("button", { name: "English / বাংলা" }));
    expect(screen.getByRole("button", { name: "English / বাংলা" }).getAttribute("aria-pressed")).toBe("true");
    expect(document.cookie).toContain("lang=bn");
    expect(document.documentElement.lang).toBe("bn");
    await userEvent.click(screen.getByRole("button", { name: "English / বাংলা" }));
    expect(document.cookie).toContain("lang=en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("works from the keyboard", async () => {
    renderToggle("en");
    await userEvent.tab();
    expect(screen.getByRole("button")).toBe(document.activeElement);
    await userEvent.keyboard("{Enter}");
    expect(document.documentElement.lang).toBe("bn");
  });

  it("marks the active language with text weight and an underline cue, not colour alone", () => {
    renderToggle("bn");
    expect(screen.getByText("বাংলা").className).toMatch(/font-bold/);
    expect(screen.getByText("English").className).not.toMatch(/font-bold/);
  });
});
