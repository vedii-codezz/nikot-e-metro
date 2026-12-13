"use client";

import { useLanguage } from "./language-provider";

export function ViewToggle({ threeD, choose }: { threeD: boolean; choose: (is3d: boolean) => void }) {
  const { t } = useLanguage();
  return (
    <div role="group" aria-label={t.map.viewMode} className="inline-flex overflow-hidden rounded-lg border border-primary">
      {[false, true].map((is3d) => (
        <button
          key={String(is3d)}
          type="button"
          aria-pressed={threeD === is3d}
          onClick={() => choose(is3d)}
          className={`min-h-11 min-w-11 px-3 ${threeD === is3d ? "bg-primary font-bold text-on-primary" : "text-primary hover:bg-bg"}`}
        >
          {is3d ? t.map.view3d : t.map.view2d}
        </button>
      ))}
    </div>
  );
}
