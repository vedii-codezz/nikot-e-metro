"use client";

import Link from "next/link";
import type { GeoState } from "@/lib/geo/use-geolocation";
import { useLanguage } from "./language-provider";
import { StateMessage } from "./ui-pieces";

/** Geolocation failed: say why, and never leave a dead end (DESIGN §4): link to Landmark Search on the home screen. */
export function GeoProblem({ status }: { status: GeoState["status"] }) {
  const { t } = useLanguage();
  const text = { denied: t.geo.denied, unavailable: t.geo.unavailable, timeout: t.geo.timeout, "out-of-area": t.geo.outOfArea }[status as "denied"];
  if (!text) return null;
  return (
    <div>
      <StateMessage kind="error" text={text} />
      <Link href="/" className="mt-3 inline-flex min-h-11 items-center text-primary underline">{t.geo.searchInstead}</Link>
    </div>
  );
}
