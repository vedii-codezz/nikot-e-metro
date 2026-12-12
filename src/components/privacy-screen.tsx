"use client";

import { useLanguage } from "./language-provider";

/** Privacy note. Every sentence describes what the code does; change them together. */
export function PrivacyScreen() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-xl font-bold">{t.privacy.title}</h1>
      {t.privacy.sections.map((s) => (
        <section key={s.heading} className="mt-4 rounded-lg bg-surface p-4">
          <h2 className="font-bold">{s.heading}</h2>
          <ul className="mt-1 list-disc pl-5">{s.items.map((line) => <li key={line}>{line}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
