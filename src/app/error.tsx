"use client";

import { StateMessage } from "@/components/ui-pieces";
import { useLanguage } from "@/components/language-provider";

/** Last-resort boundary: an unexpected render error never leaves a blank page. Shows no error details. */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  const { t } = useLanguage();
  return <StateMessage kind="error" text={t.pages.crashed} action={{ label: t.states.retry, onClick: retry }} />;
}
