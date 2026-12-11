import type { Lang } from "./index";

/** The name to show, and the language it is actually in (so it can carry the right `lang` attribute). */
export function localizedName(lang: Lang, named: { nameEn: string; nameBn: string }): { text: string; lang: Lang } {
  return lang === "bn" && named.nameBn.trim() !== "" ? { text: named.nameBn, lang: "bn" } : { text: named.nameEn, lang: "en" };
}
