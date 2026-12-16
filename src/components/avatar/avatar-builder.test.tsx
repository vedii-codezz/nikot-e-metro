// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG, type AvatarConfig } from "@/lib/avatar/config";
import { AVATAR_KEY, SKIPPED_KEY } from "@/lib/avatar/storage";
import { LanguageProvider } from "../language-provider";

const push = vi.hoisted(() => vi.fn());
const gl = vi.hoisted(() => ({ ok: true }));
const drawn = vi.hoisted(() => [] as { config: AvatarConfig; angle: number }[]);
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/map/webgl", () => ({ webglAvailable: () => gl.ok }));
vi.mock("./avatar-preview", () => ({
  AvatarPreview: (p: { config: AvatarConfig; angle: number }) => {
    drawn.push(p);
    return <div data-testid="preview" />;
  },
}));
const { AvatarBuilder } = await import("./avatar-builder");

beforeEach(() => {
  localStorage.clear();
  gl.ok = true;
  drawn.length = 0;
  push.mockClear();
});
afterEach(() => vi.restoreAllMocks());

const show = (lang: "en" | "bn" = "en") => render(<LanguageProvider initialLang={lang}><AvatarBuilder /></LanguageProvider>);
const group = (name: string) => within(screen.getByRole("group", { name }));
const pick = (in_: string, name: string) => userEvent.click(group(in_).getByRole("radio", { name }));
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const saved = () => JSON.parse(localStorage.getItem(AVATAR_KEY)!);

describe("AvatarBuilder", () => {
  it("offers every preset as a radio group, on the default avatar", () => {
    show();
    const count = (name: string) => group(name).getAllByRole("radio").length;
    expect(["Body", "Skin tone", "Hair style", "Hair colour", "Outfit colour", "Carry"].map(count)).toEqual([4, 6, 4, 4, 8, 3]);
    expect((group("Skin tone").getByRole("radio", { name: "Tone 3" }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText("Avatar: medium build, tone 3, short black hair, teal outfit")).toBeTruthy();
    expect(localStorage.length).toBe(0); // looking changes nothing
  });

  it("describes and previews each choice, and saves only on Save", async () => {
    show();
    await pick("Body", "Tall");
    await pick("Hair style", "Bun");
    await pick("Hair colour", "Grey");
    await pick("Outfit colour", "Red");
    await pick("Carry", "Umbrella");
    const text = screen.getByText("Avatar: tall build, tone 3, grey hair in a bun, red outfit, umbrella");
    expect(text.getAttribute("aria-live")).toBe("polite");
    expect(drawn.at(-1)!.config.bodyShape).toBe("tall");
    expect(localStorage.length).toBe(0);
    await press("Save avatar");
    expect(saved()).toMatchObject({ bodyShape: "tall", hair: { style: "bun", colour: "grey" }, outfitColour: "red", accessory: "umbrella" });
    expect(screen.getByText("Avatar saved on this device.")).toBeTruthy();
    await pick("Body", "Broad");
    expect(screen.queryByText("Avatar saved on this device.")).toBeNull(); // the change is not saved yet
  });

  it("says so when the browser will not keep it", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    show();
    await press("Save avatar");
    expect(screen.getByText("Your browser would not save the avatar.")).toBeTruthy();
  });

  it("starts from the saved avatar, and Reset goes back to the default without touching storage", async () => {
    const mine = { ...DEFAULT_CONFIG, skinTone: "tone-6", marker: "pin" };
    localStorage.setItem(AVATAR_KEY, JSON.stringify(mine));
    show();
    expect((screen.getByRole("radio", { name: "Tone 6" }) as HTMLInputElement).checked).toBe(true);
    await press("Reset");
    expect((screen.getByRole("radio", { name: "Tone 3" }) as HTMLInputElement).checked).toBe(true);
    expect(saved()).toEqual(mine);
    await press("Save avatar");
    expect(saved()).toEqual({ ...DEFAULT_CONFIG, marker: "pin" }); // "Use simple pin" is not an appearance, Reset leaves it
  });

  it("Skip saves no avatar, remembers the choice and leaves", async () => {
    show();
    await press("Skip");
    expect([localStorage.getItem(AVATAR_KEY), localStorage.getItem(SKIPPED_KEY)]).toEqual([null, "1"]);
    expect(push).toHaveBeenCalledWith("/");
  });

  it("rotates the preview by buttons, both ways", async () => {
    show();
    await screen.findByTestId("preview");
    await press("Rotate right");
    const right = drawn.at(-1)!.angle;
    await press("Rotate left");
    await press("Rotate left");
    expect(right).toBeGreaterThan(0);
    expect(drawn.at(-1)!.angle).toBeCloseTo(-right);
  });

  it("tells the user once about a corrupt saved avatar, and removes it (Q46)", () => {
    localStorage.setItem(AVATAR_KEY, "{broken");
    const message = "The saved avatar could not be read, so it was removed. You can make a new one.";
    const first = show();
    expect(screen.getByText(message)).toBeTruthy();
    expect(localStorage.getItem(AVATAR_KEY)).toBeNull();
    first.unmount();
    show();
    expect(screen.queryByText(message)).toBeNull();
  });

  it("without WebGL shows the pin instead of the preview, and still saves", async () => {
    gl.ok = false;
    show();
    expect(screen.getByText("The 3D preview is not available on this device. Maps show the simple pin.")).toBeTruthy();
    expect(screen.queryByTestId("preview")).toBeNull();
    expect(screen.queryByRole("button", { name: "Rotate left" })).toBeNull();
    await press("Save avatar");
    expect(saved()).toEqual(DEFAULT_CONFIG);
  });

  it("is in Bengali", () => {
    show("bn");
    expect(screen.getByRole("heading", { level: 1, name: "আপনার অবতার" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "অবতার সেভ করুন" })).toBeTruthy();
  });
});
