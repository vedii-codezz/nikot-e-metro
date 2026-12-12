"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useLanguage } from "./language-provider";
import { StationDetails } from "./station-details";

const never = () => () => {};

/** Served by the service worker in place of a page it does not have. The address stays, so a Station page can still be filled from saved data. */
export function OfflineScreen() {
  const { t } = useLanguage();
  const path = useSyncExternalStore(never, () => location.pathname, () => "/offline");
  const station = path.match(/^\/stations\/([^/]+)$/)?.[1];
  if (station) return <StationDetails id={decodeURIComponent(station)} />;
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-xl font-bold">{t.offline.title}</h1>
      <p className="mt-2">{t.offline.page}</p>
      <p><Link href="/map" className="inline-flex min-h-11 items-center text-primary underline">{t.shell.map}</Link></p>
    </div>
  );
}
