// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlaceRef } from "@/lib/places";
import { LanguageProvider } from "./language-provider";
import { PlaceSearch } from "./place-search";

const hit = (i: number, type: "station" | "landmark" = "landmark") => ({
  type, id: `id-${i}`, nameEn: `Place ${i}`, nameBn: `জায়গা ${i}`, lat: 22.5, lon: 88.3, score: 0.9, ...(type === "landmark" ? { category: "hospital" } : {}),
});
const mockFetch = (results: unknown[], ok = true) => {
  const f = vi.fn(async () => ({ ok, json: async () => (ok ? { results } : { error: { code: "INTERNAL" } }) }) as Response);
  vi.stubGlobal("fetch", f);
  return f;
};
afterEach(() => vi.unstubAllGlobals());

const setup = (lang: "en" | "bn" = "en") => {
  const onSelect = vi.fn<(p: PlaceRef) => void>();
  render(<LanguageProvider initialLang={lang}><PlaceSearch label="To" onSelect={onSelect} /></LanguageProvider>);
  return { onSelect, input: screen.getByRole("combobox", { name: "To" }) };
};

describe("PlaceSearch", () => {
  it("searches after a pause (debounced, one request), in the chosen language, asking for 5", async () => {
    const f = mockFetch([hit(1)]);
    const { input } = setup("bn");
    await userEvent.type(input, "অনু");
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    const url = new URL((f.mock.calls[0] as unknown as [string])[0], "http://x");
    expect(url.pathname).toBe("/api/search");
    expect(url.searchParams.get("q")).toBe("অনু");
    expect(url.searchParams.get("lang")).toBe("bn");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  it("shows at most 5 results even if the server returns more", async () => {
    mockFetch(Array.from({ length: 8 }, (_, i) => hit(i)));
    const { input } = setup();
    await userEvent.type(input, "pl");
    expect(await screen.findAllByRole("option")).toHaveLength(5);
  });

  it("does not search for a single character", async () => {
    const f = mockFetch([]);
    const { input } = setup();
    await userEvent.type(input, "a");
    await new Promise((r) => setTimeout(r, 400));
    expect(f).not.toHaveBeenCalled();
  });

  it("tells Stations from Landmarks by a text label, and announces the count politely", async () => {
    mockFetch([hit(1, "station"), hit(2, "landmark")]);
    const { input } = setup();
    await userEvent.type(input, "pl");
    const options = await screen.findAllByRole("option");
    expect(options[0].textContent).toContain("Station");
    expect(options[1].textContent).toContain("Landmark");
    expect(options[1].textContent).toContain("Hospital");
    expect(screen.getByText("2 results").closest("[aria-live]")?.getAttribute("aria-live")).toBe("polite");
  });

  it("supports the keyboard: arrows move, Enter selects, Escape closes", async () => {
    mockFetch([hit(1), hit(2)]);
    const { input, onSelect } = setup();
    await userEvent.type(input, "pl");
    await screen.findAllByRole("option");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(input.getAttribute("aria-activedescendant")).toBe(screen.getAllByRole("option")[1].id);
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith({ kind: "landmark", id: "id-2", nameEn: "Place 2", nameBn: "জায়গা 2", lat: 22.5, lon: 88.3 });
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("selects by click", async () => {
    mockFetch([hit(1)]);
    const { input, onSelect } = setup();
    await userEvent.type(input, "pl");
    await userEvent.click(await screen.findByRole("option"));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect((input as HTMLInputElement).value).toBe("");
  });

  it("shows Searching… (visibly) while the request is slow, then the results", async () => {
    let release: (r: Response) => void = () => {};
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((res) => (release = res))));
    const { input } = setup();
    await userEvent.type(input, "salt");
    expect((await screen.findByText("Searching…")).className).not.toMatch(/sr-only/);
    release(new Response(JSON.stringify({ results: [hit(1)] })));
    expect(await screen.findAllByRole("option")).toHaveLength(1);
    expect(screen.queryByText("Searching…")).toBeNull();
  });

  it("gives up on a search that never answers, after 8 s", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      vi.stubGlobal("fetch", vi.fn((_url: string, init: RequestInit) => new Promise((_ok, fail) => init.signal!.addEventListener("abort", () => fail(init.signal!.reason)))));
      render(<LanguageProvider initialLang="en"><PlaceSearch label="From" onSelect={() => {}} /></LanguageProvider>);
      fireEvent.change(screen.getByRole("combobox"), { target: { value: "park" } });
      await act(() => vi.advanceTimersByTimeAsync(9000));
      expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("says when nothing matches, and when the search fails (with a way to retry)", async () => {
    mockFetch([]);
    const { input } = setup();
    await userEvent.type(input, "zzz");
    expect(await screen.findByText("No results")).toBeTruthy();
    mockFetch([], false);
    await userEvent.clear(input);
    await userEvent.type(input, "yyy");
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
