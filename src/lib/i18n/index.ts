import { bn } from "./bn";
import { en } from "./en";

export type Lang = "en" | "bn";
export type Dictionary = typeof en;
export const dictionaries: Record<Lang, Dictionary> = { en, bn };

export const LANG_COOKIE = "lang";
/** The Language Toggle's accessible name: the same in both languages on purpose (DESIGN §4). */
export const LANGUAGE_TOGGLE_LABEL = "English / বাংলা";

export const parseLang = (value: string | null | undefined): Lang => (value === "bn" ? "bn" : "en");

/** First-party preference cookie, no personal data: one year, SameSite=Lax (owner decision 2026-12-11). */
export const languageCookie = (lang: Lang, secure: boolean) =>
  `${LANG_COOKIE}=${lang}; Path=/; Max-Age=31536000; SameSite=Lax${secure ? "; Secure" : ""}`;
