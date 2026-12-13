"use client";

import { useMemo, useState } from "react";
import { callApi, errorMessageKey } from "@/lib/api-client";
import { localizedName } from "@/lib/i18n/names";
import { prepareNetwork, type NetworkFC, type StatusGroup } from "@/lib/map/network-data";
import { useApiRequest } from "@/lib/use-api-request";
import { useLanguage } from "./language-provider";
import { NetworkMapLazy } from "./network-map-lazy";
import { StationSheet } from "./station-sheet";
import { LineChip, StateMessage } from "./ui-pieces";
import { useViewMode } from "./use-view-mode";

export function MapScreen() {
  const { lang, t } = useLanguage();
  const api = useApiRequest<NetworkFC>("network", () => callApi("/api/network?include=all"));
  const [showPlanned, setShowPlanned] = useState(false);
  const [list, setList] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ id: string } | null>(null); // kept after the sheet closes, so the list view can lead back to it
  const [line, setLine] = useState<string | null>(null);
  const select = (id: string) => {
    setSelected(id);
    setFocus({ id });
  };
  const mode = useViewMode();
  const { threeD } = mode;
  const prepared = useMemo(() => (api.data ? prepareNetwork(api.data, showPlanned) : null), [api.data, showPlanned]);

  if (api.status === "loading") return <StateMessage kind="loading" text={t.states.loading} />;
  if (api.status === "error") return <StateMessage kind="error" text={t.errors[errorMessageKey(api.code!)]} action={{ label: t.states.retry, onClick: api.retry }} />;
  const data = api.data!;
  const groupText: Record<StatusGroup, string> = { open: "", under_construction: t.map.underConstruction, planned: t.map.planned, closed: t.map.closed, unverified: t.map.unverified };

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-xl font-bold">{t.map.title}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="inline-flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={showPlanned} onChange={(e) => setShowPlanned(e.target.checked)} className="h-5 w-5 accent-primary" />
          {t.map.showPlanned}
        </label>
        <button type="button" onClick={() => setList((v) => !v)} className="inline-flex min-h-11 items-center rounded-lg border border-primary px-4 text-primary hover:bg-bg">
          {list ? t.map.mapView : t.map.listView}
        </button>
        {!list && mode.webgl && (
          <div role="group" aria-label={t.map.viewMode} className="inline-flex overflow-hidden rounded-lg border border-primary">
            {[false, true].map((is3d) => (
              <button
                key={String(is3d)}
                type="button"
                aria-pressed={threeD === is3d}
                onClick={() => mode.choose(is3d)}
                className={`min-h-11 min-w-11 px-3 ${threeD === is3d ? "bg-primary font-bold text-on-primary" : "text-primary hover:bg-bg"}`}
              >
                {is3d ? t.map.view3d : t.map.view2d}
              </button>
            ))}
          </div>
        )}
      </div>

      {list ? (
        <div className="mt-3 flex flex-col gap-3">
          {prepared!.lines.map((line) => {
            // Running order from the API (stationIds), limited to what is shown now; the Station sheet is one tap away from each.
            const shown = new Map(prepared!.stations.features.map((f) => [f.properties.id as string, f.properties]));
            const stations = line.stationIds
              .filter((id) => shown.has(id))
              .map((id) => ({ id, name: localizedName(lang, { nameEn: shown.get(id)!.nameEn as string, nameBn: shown.get(id)!.nameBn as string }) }));
            const name = localizedName(lang, line).text;
            return (
              <section key={line.id} className="rounded-lg bg-surface p-4">
                <h2 className="mb-1 font-bold">{t.map.stationsOn(name)}</h2>
                <ol>
                  {stations.map((s) => (
                    <li key={s.id}>
                      <button type="button" lang={s.name.lang} onClick={() => select(s.id)} className="inline-flex min-h-11 w-full items-center text-left text-primary underline">
                        {s.name.text}
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
        </div>
      ) : (
        <>
          <div className="mt-3 h-[60vh]">
            <NetworkMapLazy
              data={data}
              showPlanned={showPlanned}
              onSelectStation={select}
              highlightLine={line}
              onSelectLine={setLine}
              selectedStation={selected}
              focus={focus}
              className="h-full"
              threeD={threeD}
              autoCamera={mode.autoCamera}
              onSlow={mode.onSlow}
              on3dError={mode.onFail}
            />
          </div>
          {threeD && <p className="mt-2 text-sm text-muted">{t.map.hint3d}</p>}
          {threeD && <p className="mt-1 text-sm text-muted">{t.map.entranceNote}</p>}
          {mode.notice && <p role="status" className="mt-2 text-sm text-warn">{t.map[mode.notice]}</p>}
        </>
      )}

      <section aria-label={t.map.legend} className="mt-3 rounded-lg bg-surface p-4">
        <h2 className="sr-only">{t.map.legend}</h2>
        <ul className="flex flex-col gap-2">
          {prepared!.lines.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-2">
              {threeD && !list ? (
                <button type="button" aria-pressed={line === l.id} onClick={() => setLine(line === l.id ? null : l.id)} className={`inline-flex min-h-11 items-center rounded-lg border px-2 ${line === l.id ? "border-primary" : "border-transparent"}`}>
                  <LineChip line={l} />
                </button>
              ) : (
                <LineChip line={l} />
              )}
              {l.group !== "open" && <span className="text-sm text-muted">{groupText[l.group]}</span>}
            </li>
          ))}
        </ul>
      </section>
      {selected && <StationSheet id={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
