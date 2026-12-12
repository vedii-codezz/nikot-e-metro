"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ISSUES_URL } from "@/lib/site";
import { useLanguage } from "./language-provider";
import { LanguageToggle } from "./language-toggle";
import { OfflineStatus } from "./offline-status";

/** Header, main landmark, footer and bottom nav shared by every screen.  */
export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const path = usePathname();
  const items = [
    { href: "/", label: t.shell.home },
    { href: "/nearest", label: t.shell.nearest },
    { href: "/map", label: t.shell.map },
  ];
  const current = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-primary focus:px-4 focus:py-3 focus:text-on-primary">
        {t.shell.skipToContent}
      </a>
      <header className="flex items-center justify-between gap-3 px-4 py-2">
        <span className="text-lg font-bold">{t.app.name}</span>
        <LanguageToggle />
      </header>
      <OfflineStatus />
      <main id="main" className="flex-1 px-4 py-2">{children}</main>
      {/* pb-24 = room for the fixed bottom nav (about 68 px) plus the phone's bottom safe area, so the nav never covers the last line */}
      <footer className="px-4 pb-24 pt-4 text-sm text-muted">
        <p>{t.footer.attribution}</p>
        <p>
          <Link href="/about" className="inline-flex min-h-11 items-center text-primary underline">{t.footer.about}</Link>
        </p>
        <p>
          <Link href="/privacy" className="inline-flex min-h-11 items-center text-primary underline">{t.footer.privacy}</Link>
        </p>
        <p>
          <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-primary underline">
            {t.footer.contact}
          </a>
        </p>
      </footer>
      <nav aria-label={t.shell.mainNav} className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
        {items.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={current(href) ? "page" : undefined}
            className={`flex min-h-11 flex-1 items-center justify-center px-2 py-3 ${current(href) ? "font-bold underline underline-offset-4" : ""}`}
          >
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
