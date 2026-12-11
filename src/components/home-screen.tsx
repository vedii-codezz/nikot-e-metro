"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { decodePlace, encodePlace, type PlaceRef } from "@/lib/places";
import { localizedName } from "@/lib/i18n/names";
import { useLanguage } from "./language-provider";
import { PlaceSearch } from "./place-search";

const secondary = "inline-flex min-h-11 items-center justify-center rounded-lg border border-primary px-4 text-primary hover:bg-bg";

/** `initialFrom` is a `?from=` value (e.g. from "Plan from here"); anything that is not a valid place is ignored. */
export function HomeScreen({ initialFrom }: { initialFrom?: string }) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [from, setFrom] = useState<PlaceRef>(() => decodePlace(initialFrom) ?? { kind: "me" });
  const [choosingFrom, setChoosingFrom] = useState(false);
  const [to, setTo] = useState<PlaceRef | null>(null);
  const [hint, setHint] = useState(false);

  const nameOf = (p: PlaceRef) => (p.kind === "me" ? { text: t.home.myLocation, lang } : localizedName(lang, p));
  const fromName = nameOf(from);
  const toName = to && nameOf(to);

  const plan = () => {
    if (!to) return setHint(true);
    router.push(`/journey?${new URLSearchParams({ from: encodePlace(from), to: encodePlace(to) })}`);
  };

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <h1 className="sr-only">{t.app.name}</h1>
      <section aria-label={t.home.from} className="flex flex-col gap-2">
        {choosingFrom ? (
          <PlaceSearch label={t.home.from} onSelect={(p) => { setFrom(p); setChoosingFrom(false); }} />
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-surface p-3">
            <p>
              <span className="block text-sm text-muted">{t.home.from}</span>
              <span lang={fromName.lang} className="font-medium">{fromName.text}</span>
            </p>
            <button type="button" className={secondary} onClick={() => (from.kind === "me" ? setChoosingFrom(true) : setFrom({ kind: "me" }))}>
              {from.kind === "me" ? t.home.changeStart : t.home.useMyLocation}
            </button>
          </div>
        )}
      </section>
      <section aria-label={t.home.to} className="flex flex-col gap-2">
        {to && toName && (
          <p className="rounded-lg bg-surface p-3">
            <span className="block text-sm text-muted">{t.home.to}</span>
            <span lang={toName.lang} className="font-medium">{toName.text}</span>
          </p>
        )}
        <PlaceSearch label={t.home.to} onSelect={(p) => { setTo(p); setHint(false); }} />
      </section>
      {from.kind !== "me" && to && (
        <button type="button" className={secondary} onClick={() => { setFrom(to); setTo(from); }}>
          {t.home.swap}
        </button>
      )}
      {hint && <p role="alert" className="text-danger">{t.home.needDestination}</p>}
      <div className="flex flex-col gap-3">
        <button type="button" className={secondary} onClick={() => router.push(`/nearest?${new URLSearchParams({ from: encodePlace(from) })}`)}>
          {t.home.nearest}
        </button>
        <button
          type="button"
          aria-disabled={!to}
          onClick={plan}
          className={`inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-on-primary hover:bg-primary-hover ${to ? "" : "opacity-70"}`}
        >
          {t.home.plan}
        </button>
      </div>
    </div>
  );
}
