"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useLanguage } from "./language-provider";
import { StationDetails } from "./station-details";

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';

/** Bottom sheet over the map with the Station Details. Focus is trapped while open, Esc closes, focus goes back where it came from. */
export function StationSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onCloseRef.current();
      if (e.key !== "Tab" || !box.current) return;
      const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const [first, last] = [items[0], items[items.length - 1]];
      const wrapTo = e.shiftKey && document.activeElement === first ? last : !e.shiftKey && document.activeElement === last ? first : !box.current.contains(document.activeElement) ? first : null;
      if (wrapTo) {
        e.preventDefault();
        wrapTo.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus();
    };
  }, []);

  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label={t.sheet.label} className="fixed inset-x-0 bottom-0 z-40 max-h-[70vh] overflow-y-auto rounded-t-2xl border-t border-border bg-bg p-4 shadow-lg motion-safe:transition-transform motion-safe:duration-200 starting:translate-y-full">
      <div className="flex justify-end">
        <button ref={close} type="button" onClick={onClose} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-muted bg-surface px-3">
          {t.sheet.close}
        </button>
      </div>
      <StationDetails id={id} />
      <Link href={`/stations/${encodeURIComponent(id)}`} className="mt-3 inline-flex min-h-11 items-center text-primary underline">{t.sheet.fullDetails}</Link>
    </div>
  );
}
