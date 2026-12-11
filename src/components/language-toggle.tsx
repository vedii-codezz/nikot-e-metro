"use client";

import { useLanguage } from "./language-provider";

/** One real button, `aria-pressed` while Bengali is active. The accessible name is its visible text (WCAG 2.5.3). The active language is bold + underlined, not colour only. */
export function LanguageToggle() {
  const { lang, setLang } = useLanguage();
  const on = "font-bold underline underline-offset-4";
  return (
    <button
      type="button"
      aria-pressed={lang === "bn"}
      onClick={() => setLang(lang === "bn" ? "en" : "bn")}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-muted bg-surface px-3 text-sm text-text hover:bg-bg"
    >
      <span lang="en" className={lang === "en" ? on : ""}>English</span>
      {" / "}
      <span lang="bn" className={lang === "bn" ? on : ""}>বাংলা</span>
    </button>
  );
}
