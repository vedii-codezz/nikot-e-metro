"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { localizedName } from "@/lib/i18n/names";
import { chipTextColor, needsLightCasing } from "@/lib/ui/line-color";
import { useLanguage } from "./language-provider";

type Line = { nameEn: string; nameBn: string; colorHex: string };

/** Line colour + name, always together (colour never carries meaning alone). Casing lives in globals.css. */
export function LineChip({ line }: { line: Line }) {
  const { lang } = useLanguage();
  const name = localizedName(lang, line);
  return (
    <span
      data-line-chip
      data-light-casing={needsLightCasing(line.colorHex)}
      style={{ backgroundColor: line.colorHex, color: chipTextColor(line.colorHex) }}
      className="line-chip inline-block rounded-full px-2.5 py-0.5 text-sm font-medium"
    >
      <span lang={name.lang}>{name.text}</span>
    </span>
  );
}

const Icon = ({ d }: { d: string }) => (
  <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
const CHECK = "M3 8.5l3.5 3.5L13 4.5";
const WAVY = "M2 6c2-2 4-2 6 0s4 2 6 0M2 11c2-2 4-2 6 0s4 2 6 0";

/** Every Walking Leg shows how its distance was found (AGENTS: UI shows `mode`). Icon + text, never colour alone. */
export function WalkModeLabel({ mode }: { mode: "routed" | "estimated" }) {
  const { t } = useLanguage();
  const routed = mode === "routed";
  return (
    <span className={`inline-flex items-center gap-1 text-sm ${routed ? "text-ok" : "text-warn"}`}>
      <Icon d={routed ? CHECK : WAVY} />
      {routed ? t.labels.routed : t.labels.estimated}
    </span>
  );
}

/** For ride times built from the default hop time, and Interchange walks without a verified distance. */
export function ApproximateLabel() {
  const { t } = useLanguage();
  return (
    <span className="inline-flex items-center gap-1 text-sm text-warn">
      <Icon d={WAVY} />
      {t.labels.approximate}
    </span>
  );
}

/** Loading, empty and error states. Errors are assertive, the rest polite. `text` comes from the caller's dictionary. */
export function StateMessage({ kind, text, action }: { kind: "loading" | "empty" | "error"; text: string; action?: { label: string; onClick: () => void } }): ReactNode {
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`rounded-lg bg-surface p-4 ${kind === "error" ? "text-danger" : "text-text"}`}>
      <p>{text}</p>
      {action && (
        <button type="button" onClick={action.onClick} className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-on-primary hover:bg-primary-hover">
          {action.label}
        </button>
      )}
    </div>
  );
}

/** A status line that screen readers hear: the region is there first and the text arrives after, or many of them stay silent. */
export function Announced({ text, className }: { text: string; className: string }) {
  const region = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (region.current) region.current.textContent = text;
  }, [text]);
  return <p ref={region} role="status" className={text ? className : undefined} />;
}
