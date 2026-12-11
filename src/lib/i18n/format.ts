// Numbers and units per language: Western digits in EN, Bengali digits in BN (DESIGN §3).
import { dictionaries, type Lang } from "./index";

const locale = (lang: Lang) => (lang === "bn" ? "bn-IN" : "en");

export const formatCount = (lang: Lang, n: number, maxFractionDigits = 0) =>
  new Intl.NumberFormat(locale(lang), { maximumFractionDigits: maxFractionDigits }).format(n);

/** Metres under 1 km, else kilometres with one decimal. Never "1000 m". */
export function formatDistance(lang: Lang, metres: number): string {
  const u = dictionaries[lang].units;
  const m = Math.round(metres);
  return m < 1000 ? `${formatCount(lang, m)} ${u.m}` : `${formatCount(lang, metres / 1000, 1)} ${u.km}`;
}

/** Whole minutes, rounded up, so a walk never reads as "0 min". */
export const formatMinutes = (lang: Lang, seconds: number): string => `${formatCount(lang, Math.ceil(seconds / 60))} ${dictionaries[lang].units.min}`;
