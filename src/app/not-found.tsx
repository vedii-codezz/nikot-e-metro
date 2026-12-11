"use client";

import Link from "next/link";
import { useLanguage } from "@/components/language-provider";

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-xl font-bold">{t.pages.notFoundTitle}</h1>
      <p className="mt-2">{t.pages.notFoundBody}</p>
      <Link href="/" className="mt-3 inline-flex min-h-11 items-center text-primary underline">{t.pages.goHome}</Link>
    </div>
  );
}
