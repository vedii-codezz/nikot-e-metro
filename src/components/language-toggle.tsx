"use client";

import { LANGUAGE_TOGGLE_LABEL } from "@/lib/i18n";
import { useLanguage } from "./language-provider";

/** One real button, `aria-pressed` while Bengali is active. The active language is bold + underlined, not colour only. */
export function LanguageToggle() {
  const { lang, setLang } = useLanguage();
  const on = "font-bold underline underline-offset-4";
  return (
    <button
      type="button"
      aria-pressed={lang === "bn"}
      aria-label={LANGUAGE_TOGGLE_LABEL}
      onClick={() => setLang(lang === "bn" ? "en" : "bn")}
      className="inline-flex min-h-11 min-w-11 items-center gap-1.5 rounded-full border border-muted bg-surface px-3 text-sm text-text hover:bg-bg"
    >
      <span lang="en" className={lang === "en" ? on : ""}>EN</span>
      <span aria-hidden="true">|</span>
      <span lang="bn" className={lang === "bn" ? on : ""}>বাংলা</span>
    </button>
  );
}
