"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PlaceRef } from "@/lib/places";
import { localizedName } from "@/lib/i18n/names";
import { CLIENT_TIMEOUT_MS } from "@/lib/api-client";
import { useLanguage } from "./language-provider";
import { StateMessage } from "./ui-pieces";

type Hit = { type: "station" | "landmark"; id: string; nameEn: string; nameBn: string; lat: number; lon: number; category?: string };
type Status = "idle" | "loading" | "done" | "error";

const MAX_RESULTS = 5; // owner decision: show the top 5 only
const MIN_CHARS = 2;
const DEBOUNCE_MS = 250;

/** Landmark Search as an ARIA combobox: type, arrow keys, Enter. Searches the database only, never the walking router. */
export function PlaceSearch({ label, onSelect }: { label: string; onSelect: (place: PlaceRef) => void }) {
  const { lang, t } = useLanguage();
  const [text, setText] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [retry, setRetry] = useState(0);
  const base = useId();
  const listId = `${base}-list`;
  const optionId = (i: number) => `${base}-opt-${i}`;
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = text.trim();
    if (q.length < MIN_CHARS) return;
    const ctl = new AbortController();
    let giveUp = 0;
    const timer = setTimeout(async () => {
      setStatus("loading");
      // not AbortError, so a search that never answers shows as failed
      giveUp = window.setTimeout(() => ctl.abort(new DOMException("search timed out", "TimeoutError")), CLIENT_TIMEOUT_MS);
      try {
        const res = await fetch(`/api/search?${new URLSearchParams({ q, lang, limit: String(MAX_RESULTS) })}`, { signal: ctl.signal });
        if (!res.ok) throw new Error("search failed");
        const body = (await res.json()) as { results: Hit[] };
        setHits(body.results.slice(0, MAX_RESULTS));
        setActive(-1);
        setOpen(true);
        setStatus("done");
      } catch (e) {
        if ((e as Error).name !== "AbortError") setStatus("error");
      } finally {
        clearTimeout(giveUp);
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      clearTimeout(giveUp);
      ctl.abort();
    };
  }, [text, lang, retry]);

  const choose = (h: Hit) => {
    onSelect({ kind: h.type, id: h.id, nameEn: h.nameEn, nameBn: h.nameBn, lat: h.lat, lon: h.lon });
    setText("");
    setHits([]);
    setOpen(false);
    setStatus("idle");
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" && hits.length) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, hits.length - 1));
    } else if (e.key === "ArrowUp" && hits.length) {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && open && active >= 0) {
      e.preventDefault();
      choose(hits[active]);
    } else if (e.key === "Escape") setOpen(false);
  };

  const searching = text.trim().length >= MIN_CHARS;
  const showList = open && searching && status === "done" && hits.length > 0;
  // Visible while we wait (a cold server can take a second or two) and when nothing matches; screen readers hear the same text.
  const live = !searching ? "" : status === "loading" ? t.search.searching : status === "done" ? (hits.length ? t.search.results(hits.length) : t.search.none) : "";
  const showLive = live !== "" && !(status === "done" && hits.length > 0);

  return (
    <div className="relative">
      <label className="block text-sm font-medium">
        {label}
        <input
          ref={input}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          value={text}
          placeholder={t.home.placeholder}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          autoComplete="off"
          className="mt-1 block min-h-11 w-full rounded-lg border border-muted bg-surface px-3 text-base text-text"
        />
      </label>
      <div aria-live="polite" className={showLive ? "mt-2 text-sm text-muted" : "sr-only"}>{live}</div>
      {searching && status === "error" && <StateMessage kind="error" text={t.search.failed} action={{ label: t.states.retry, onClick: () => setRetry((n) => n + 1) }} />}
      <ul id={listId} role="listbox" aria-label={label} hidden={!showList} className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-muted bg-surface shadow">
        {showList &&
          hits.map((h, i) => {
            const name = localizedName(lang, h);
            return (
              <li
                key={`${h.type}:${h.id}`}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault() /* keep focus in the input */}
                onClick={() => choose(h)}
                className={`flex min-h-11 cursor-pointer flex-col justify-center px-3 py-2 ${i === active ? "bg-bg font-medium" : ""}`}
              >
                <span lang={name.lang}>{name.text}</span>
                <span className="text-sm text-muted">
                  {h.type === "station" ? t.search.station : `${t.search.landmark}${h.category && t.search.categories[h.category] ? ` · ${t.search.categories[h.category]}` : ""}`}
                </span>
              </li>
            );
          })}
      </ul>
    </div>
  );
}
