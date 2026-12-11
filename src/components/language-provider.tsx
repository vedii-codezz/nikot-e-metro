"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { dictionaries, languageCookie, type Dictionary, type Lang } from "@/lib/i18n";

type Value = { lang: Lang; setLang: (lang: Lang) => void; t: Dictionary };
const Context = createContext<Value | null>(null);

/** `initialLang` comes from the `lang` cookie on the server, so the first paint is already in the right language. */
export function LanguageProvider({ initialLang, children }: { initialLang: Lang; children: ReactNode }) {
  const [lang, setLangState] = useState(initialLang);
  const setLang = useCallback((next: Lang) => {
    document.cookie = languageCookie(next, location.protocol === "https:");
    document.documentElement.lang = next;
    setLangState(next);
  }, []);
  const value = useMemo(() => ({ lang, setLang, t: dictionaries[lang] }), [lang, setLang]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useLanguage(): Value {
  const v = useContext(Context);
  if (!v) throw new Error("useLanguage must be used inside LanguageProvider");
  return v;
}
