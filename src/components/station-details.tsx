"use client";

import Link from "next/link";
import { callApi, errorMessageKey } from "@/lib/api-client";
import { formatDistance } from "@/lib/i18n/format";
import { localizedName } from "@/lib/i18n/names";
import type { NetworkFC } from "@/lib/map/network-data";
import { encodePlace } from "@/lib/places";
import { useApiRequest } from "@/lib/use-api-request";
import { useLanguage } from "./language-provider";
import { ApproximateLabel, LineChip, StateMessage } from "./ui-pieces";

type Line = { id: string; nameEn: string; nameBn: string; colorHex: string };
type Details = {
  id: string; nameEn: string; nameBn: string; lat: number; lon: number; status: string; verified: boolean;
  lines: Line[];
  interchanges: { toStationId: string; toStationNameEn: string; toStationNameBn: string; toLineId: string; walkDistanceM: number | null }[];
  nearbyLandmarks: { id: string; nameEn: string; nameBn: string; category: string; straightLineM: number }[];
  entrances: { id: number; label: string | null; nameEn: string | null; nameBn: string | null }[];
};

export function StationDetails({ id }: { id: string }) {
  const { lang, t } = useLanguage();
  const api = useApiRequest<Details>(id, () => callApi(`/api/stations/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(5000) }));

  if (api.status === "loading") return <StateMessage kind="loading" text={t.states.loading} />;
  if (api.code === "NETWORK") return <SavedStation id={id} retry={api.retry} />;
  if (api.status === "error") return <StateMessage kind="error" text={t.errors[errorMessageKey(api.code!)]} action={{ label: t.states.retry, onClick: api.retry }} />;
  const s = api.data!;
  const name = localizedName(lang, s);
  const other = name.lang === "bn" ? { text: s.nameEn, lang: "en" } : { text: s.nameBn, lang: "bn" };
  const open = s.status === "operational" && s.verified;
  const lineById = new Map(s.lines.map((l) => [l.id, l]));
  const here = encodePlace({ kind: "station", id: s.id, nameEn: s.nameEn, nameBn: s.nameBn, lat: s.lat, lon: s.lon });
  const section = "mt-4 rounded-lg bg-surface p-4";

  return (
    <div className="mx-auto max-w-md">
      <h1 lang={name.lang} className="text-xl font-bold">{name.text}</h1>
      {other.text.trim() !== "" && other.text !== name.text && <p lang={other.lang} className="text-muted">{other.text}</p>}
      <p className="mt-2 flex flex-wrap gap-1">{s.lines.map((l) => <LineChip key={l.id} line={l} />)}</p>
      {!open && <p className="mt-3 text-warn">{t.station.notOpen}</p>}
      {open && (
        <p className="mt-3 flex flex-wrap gap-2">
          <Link
            href={`/journey?${new URLSearchParams({ from: "me", to: here })}`}
            className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-on-primary hover:bg-primary-hover"
          >
            {t.station.planTo}
          </Link>
          <Link href={`/?${new URLSearchParams({ from: here })}`} className="inline-flex min-h-11 items-center rounded-lg border border-primary px-4 text-primary hover:bg-bg">
            {t.station.planFrom}
          </Link>
        </p>
      )}

      {s.interchanges.length > 0 && (
        <section className={section}>
          <h2 className="font-bold">{t.station.interchanges}</h2>
          {s.interchanges.map((x) => (
            <p key={`${x.toStationId}:${x.toLineId}`} className="mt-1 flex flex-wrap items-center gap-2">
              <span>{t.station.changeTo}</span>
              {lineById.get(x.toLineId) && <LineChip line={lineById.get(x.toLineId)!} />}
              {x.toStationId !== s.id && <span>{t.station.atStation(localizedName(lang, { nameEn: x.toStationNameEn, nameBn: x.toStationNameBn }).text)}</span>}
              {x.walkDistanceM !== null ? <span className="numeric">{t.station.walkBetween(formatDistance(lang, x.walkDistanceM))}</span> : <ApproximateLabel />}
            </p>
          ))}
        </section>
      )}

      {s.entrances.length > 0 && (
        <section className={section}>
          <h2 className="font-bold">{t.station.entrances}</h2>
          <ul>
            {s.entrances.map((e) => {
              const text = localizedName(lang, { nameEn: e.nameEn ?? "", nameBn: e.nameBn ?? "" });
              return <li key={e.id} lang={text.lang}>{[e.label, text.text].filter(Boolean).join(" · ")}</li>;
            })}
          </ul>
        </section>
      )}

      {s.nearbyLandmarks.length > 0 && (
        <section className={section}>
          <h2 className="font-bold">{t.station.nearby}</h2>
          <ul>
            {s.nearbyLandmarks.map((l) => (
              <li key={l.id} className="py-1">
                <span lang={localizedName(lang, l).lang}>{localizedName(lang, l).text}</span>
                <span className="numeric block text-sm text-muted">{t.station.straightLine(formatDistance(lang, l.straightLineM))}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

    </div>
  );
}

/** Offline: what the saved network data knows about a Station. Interchanges, Entrances and Landmarks are not in it. */
function SavedStation({ id, retry }: { id: string; retry: () => void }) {
  const { lang, t } = useLanguage();
  const api = useApiRequest<NetworkFC>(id, () => callApi("/api/network?include=all"));
  if (api.status === "loading") return <StateMessage kind="loading" text={t.states.loading} />;
  const p = api.data?.features.find((f) => f.properties.kind === "station" && f.properties.id === id)?.properties;
  if (!p) return <StateMessage kind="error" text={t.errors.NETWORK} action={{ label: t.states.retry, onClick: retry }} />;
  const s = p as typeof p & { nameEn: string; nameBn: string; lineIds: string[] };
  const name = localizedName(lang, s);
  const other = name.lang === "bn" ? { text: s.nameEn, lang: "en" } : { text: s.nameBn, lang: "bn" };
  return (
    <div className="mx-auto max-w-md">
      <h1 lang={name.lang} className="text-xl font-bold">{name.text}</h1>
      {other.text.trim() !== "" && other.text !== name.text && <p lang={other.lang} className="text-muted">{other.text}</p>}
      <p className="mt-2 flex flex-wrap gap-1">{api.data!.lines.filter((l) => s.lineIds.includes(l.id)).map((l) => <LineChip key={l.id} line={l} />)}</p>
      {!(s.status === "operational" && s.verified) && <p className="mt-3 text-warn">{t.station.notOpen}</p>}
      <p className="mt-3">{t.offline.station}</p>
      <button type="button" onClick={retry} className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-primary px-4 text-primary hover:bg-bg">{t.states.retry}</button>
    </div>
  );
}
