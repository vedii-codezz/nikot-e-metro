// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/components/language-provider";
import ErrorPage from "./error";
import NotFound from "./not-found";

describe("error and not-found pages", () => {
  it("error page shows a message without error details and a working Try again", async () => {
    const retry = vi.fn();
    render(<LanguageProvider initialLang="en"><ErrorPage error={new Error("secret db detail")} retry={retry} /></LanguageProvider>);
    expect(screen.getByRole("alert").textContent).toBe("Something went wrong. Please try again.Try again");
    expect(document.body.textContent).not.toContain("secret");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
  });
  it("not-found page links home, in Bengali too", () => {
    render(<LanguageProvider initialLang="bn"><NotFound /></LanguageProvider>);
    expect(screen.getByRole("link", { name: "হোম স্ক্রিনে যান" }).getAttribute("href")).toBe("/");
  });
});
