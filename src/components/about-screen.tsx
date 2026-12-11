"use client";

import { ISSUES_URL } from "@/lib/site";
import { useLanguage } from "./language-provider";

const OSM_COPYRIGHT = "https://www.openstreetmap.org/copyright";
const OPENFREEMAP = "https://openfreemap.org";
const FOSSGIS = "https://routing.openstreetmap.de";

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  const { t } = useLanguage();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" title={t.about.open} className="inline-flex min-h-11 items-center text-primary underline">
      {children}
    </a>
  );
}

export function AboutScreen() {
  const { t } = useLanguage();
  const a = t.about;
  const card = "mt-4 rounded-lg bg-surface p-4";
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-xl font-bold">{a.title}</h1>
      <section className={card}>
        <h2 className="font-bold">{a.whatTitle}</h2>
        <p className="mt-1">{a.what}</p>
      </section>
      <section className={card}>
        <h2 className="font-bold">{a.honestTitle}</h2>
        <ul className="mt-1 list-disc pl-5">{a.honest.map((line) => <li key={line}>{line}</li>)}</ul>
      </section>
      <section className={card}>
        <h2 className="font-bold">{a.sourcesTitle}</h2>
        <p className="mt-1">{a.osm}</p>
        <p><Ext href={OSM_COPYRIGHT}>{a.osmLink}</Ext></p>
        <p className="mt-1">{a.tiles}</p>
        <p><Ext href={OPENFREEMAP}>{a.tilesLink}</Ext></p>
        <p className="mt-1">{a.mrk}</p>
        <p className="mt-1">{a.walking}</p>
        <p><Ext href={FOSSGIS}>{a.walkingLink}</Ext></p>
      </section>
      <section aria-label={a.contactTitle} className={card}>
        <h2 className="font-bold">{a.contactTitle}</h2>
        <p className="mt-1">{a.contact}</p>
        <p><Ext href={ISSUES_URL}>{a.contactLink}</Ext></p>
      </section>
    </div>
  );
}
