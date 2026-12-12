// Pure: OSM snapshot + MRK facts → seed rows + review items. Nothing is guessed: anything that is not backed by
// both sources (or is OSM-only by design: coordinates, entrances) is listed for the owner.
import { haversineM } from "../../src/lib/routing/haversine.ts";

export type OsmEl = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
  members?: { type: string; ref: number; role: string }[];
};
export type Osm = { stations: OsmEl[]; entrances: OsmEl[]; routes: OsmEl[]; stopAreas: OsmEl[] };
type Source = { url: string; fetchedAt: string; sha256: string };
export type MrkLine = {
  line: string;
  lineNameEn: string;
  source: Source;
  stations: { seq: number; code: string; rowCode?: string | null; nameEn: string | null; codeSource: Source; nameSource: Source | null }[];
};
export type Review = { kind: string; subject: string; detail: string };
// `candidate` (not a CSV column) = the sources agree; `verified` additionally needs the owner's approval date.
type Prov = { status: Status; candidate: boolean; verified: boolean; source_url: string; verified_at: string | null };
export type Status = "operational" | "under_construction" | "planned" | "closed";
/** Owner decisions that override what the sources say. Keys: MRK station code; "FROM>TO" MRK codes; normName. */
export type Decisions = {
  stationNames: Record<string, string>; // code → display name; every other source spelling becomes an alias
  connectionStatus: Record<string, Status>;
  noInterchange: Record<string, string>; // normName of a same-name station pair → why none is seeded
  bnSingleSource: boolean;
  lineNamesBn: Record<string, string>; // Line id → Bengali name (owner-supplied)
  ownerConfirmed: Record<string, string>; // MRK station code → date: owner verified it though the sources disagree
  entranceRuleAt?: string; // date of the 300 m entrance rule: verified_at for entrances only distance links to a Station
};
export type Row = Record<string, string | number | boolean | null>;

const NEAR_M = 400; // fallback join radius when OSM has no stop_area link; every such join is reported
const ENTRANCE_MAX_M = 300; // owner rule (2026-12-12): a subway_entrance farther than this from its Station is left out
export const osmUrl = (key: string) => `https://www.openstreetmap.org/${key}`;
const key = (e: { type: string; id?: number; ref?: number }) => `${e.type}/${e.id ?? e.ref}`;
const point = (e: OsmEl) => (e.lat !== undefined ? { lat: e.lat, lon: e.lon! } : e.center ? { ...e.center } : null);
/** Case, spacing, punctuation, "(…)" and a trailing "Metro (Station)" are ignored when names are compared. */
export const normName = (s: string) =>
  s.toLowerCase().replace(/\(.*?\)/g, "").replace(/\bmetro( station)?\s*$/, "").replace(/[^a-z]/g, "");
const slug = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const BN_METRO_SUFFIX = /\s*মেট্রো(\s*স্টেশন)?\s*$/;
const displayName = (s: string) => s.replace(/\s*\(.*?\)\s*/g, " ").trim();

export function generateSeed(osm: Osm, mrk: MrkLine[], colours: Record<string, string>, approvedOn: string | null, decided: Decisions) {
  const review: Review[] = [];
  const note = (kind: string, subject: string, detail: string) => review.push({ kind, subject, detail });
  const prov = (candidate: boolean, url: string, status: Status = "operational"): Prov => ({
    status,
    candidate,
    verified: candidate && approvedOn !== null,
    source_url: url,
    verified_at: candidate ? approvedOn : null,
  });

  const stationEls = new Map(osm.stations.map((e) => [key(e), e]));
  const routeNodes = new Map(osm.routes.filter((e) => e.type === "node").map((e) => [key(e), e]));
  // stop_area: member → the single station element in the same area.
  const areaStation = new Map<string, string>();
  for (const a of osm.stopAreas) {
    const sts = (a.members ?? []).map(key).filter((k) => stationEls.has(k));
    if (sts.length === 1) for (const m of a.members ?? []) areaStation.set(key(m), sts[0]);
  }
  const nearestStation = (p: { lat: number; lon: number }) => {
    let best: [string, number] | null = null;
    for (const [k, s] of stationEls) {
      const q = point(s);
      const d = q ? haversineM(p, q) : Infinity;
      if (d <= NEAR_M && (!best || d < best[1])) best = [k, d];
    }
    return best;
  };
  const toStation = (memberKey: string, el: OsmEl | undefined, what: string): string | null => {
    if (stationEls.has(memberKey)) return memberKey;
    const viaArea = areaStation.get(memberKey);
    if (viaArea) return viaArea;
    const p = el && point(el);
    const near = p && nearestStation(p);
    if (near) {
      note("osm-join", `${what} ${memberKey}`, `no stop_area; joined to nearest station ${near[0]} (${Math.round(near[1])} m)`);
      return near[0];
    }
    note("osm-join", `${what} ${memberKey}`, `no station found (no stop_area, none within ${NEAR_M} m)`);
    return null;
  };
  const osmName = (k: string) => stationEls.get(k)?.tags?.name ?? k;
  const names = (e: OsmEl) =>
    ["name", "name:en", "alt_name", "old_name", "official_name"].flatMap((t) => (e.tags?.[t] ?? "").split(";")).filter(Boolean);

  const lineRows: Row[] = [];
  const stationLineRows: Row[] = [];
  const connectionRows: Row[] = [];
  // Station identity = MRK code; per code, the OSM station element and the evidence behind it.
  type St = { code: string; osmKey: string; nameEn: string; seen: Set<string>; nameAgrees: boolean; nameSource: string; lines: string[] };
  const byCode = new Map<string, St>();
  const lineOsm = new Map<string, Map<string, string>>(); // line → code → OSM key

  for (const ml of mrk) {
    const rels = osm.routes
      .filter((r) => r.type === "relation" && r.tags?.route === "subway" && (r.tags.name ?? "").toLowerCase().startsWith(ml.lineNameEn.toLowerCase()))
      .sort((a, b) => a.id - b.id);
    const lineCode = rels.map((r) => r.tags?.ref).find(Boolean) ?? null;
    if (!rels.length) note("line", ml.lineNameEn, "no OSM route relation; Line and its stations are MRK-only");
    if (!lineCode) note("line", ml.lineNameEn, "no OSM route ref to use as Line code; TODO owner");
    if (decided.lineNamesBn[ml.line]) note("line", ml.lineNameEn, "name_bn: single source (owner-supplied); check against MRK");
    else note("line", ml.lineNameEn, "name_bn: TODO (neither MRK pages nor OSM routes have a Bengali Line name)");
    const lineCandidate = rels.length > 0;
    lineRows.push({
      id: ml.line,
      code: lineCode ?? `TODO-${ml.line}`,
      name_en: ml.lineNameEn,
      name_bn: decided.lineNamesBn[ml.line] ?? "",
      color_hex: colours[ml.line] ?? null,
      ...prov(lineCandidate && lineCode !== null, ml.source.url),
    });

    // OSM stop sequence per direction, as station keys.
    const seqs = rels.map((r) =>
      (r.members ?? [])
        .filter((m) => m.type === "node" && m.role.startsWith("stop"))
        .map((m) => toStation(key(m), routeNodes.get(key(m)), `${ml.lineNameEn} stop`))
        .filter((k): k is string => k !== null),
    );
    const route = seqs[0] ?? [];
    if (seqs.length === 2 && seqs[1].join() !== [...route].reverse().join())
      note("order", ml.lineNameEn, "the two OSM route directions do not list the same stations in reverse order");

    // Match each MRK station to a station element on this Line's OSM route: by name, else by code.
    const onRoute = [...new Set(route)];
    const find = (s: MrkLine["stations"][number], pool: string[]) => {
      const codes = [s.code, s.rowCode].filter(Boolean);
      const byName = s.nameEn ? pool.filter((k) => names(stationEls.get(k)!).some((n) => normName(n) === normName(s.nameEn!))) : [];
      const hits = byName.length === 1 ? byName : pool.filter((k) => codes.includes(stationEls.get(k)?.tags?.ref ?? ""));
      return hits.length === 1 ? hits[0] : null;
    };
    const matched = ml.stations.map((s) => find(s, onRoute));
    const confirmed = matched.map(Boolean); // identity backed by a name or code match on the route
    const firstM = matched.find(Boolean);
    const lastM = [...matched].reverse().find(Boolean);
    const oriented = firstM && lastM && route.indexOf(firstM) > route.indexOf(lastM) ? [...route].reverse() : route;
    // A run of unmatched MRK stations is filled by position when its matched neighbours enclose exactly as many unused
    // OSM stops; what is still unmatched is looked up among all station nodes. Both are reported, never candidates.
    const how = new Map<number, string>();
    for (let i = 0; i < matched.length; i++) {
      if (matched[i]) continue;
      let j = i;
      while (j + 1 < matched.length && !matched[j + 1]) j++;
      const from = i === 0 ? 0 : oriented.indexOf(matched[i - 1]!) + 1;
      const to = j === matched.length - 1 ? oriented.length : oriented.indexOf(matched[j + 1]!);
      const gap = oriented.slice(from, to);
      if (gap.length === j - i + 1 && gap.every((k) => !matched.includes(k)))
        gap.forEach((k, n) => {
          matched[i + n] = k;
          how.set(i + n, "by position only");
        });
      i = j;
    }
    const nodes = [...stationEls.keys()].filter((k) => k.startsWith("node/"));
    matched.forEach((m, i) => {
      const k = m ? null : find(ml.stations[i], nodes);
      if (k && !matched.includes(k)) {
        matched[i] = k;
        how.set(i, "but it is not on the OSM route");
      }
    });
    const orderAgrees = oriented.length === matched.length && matched.every((m, i) => m === oriented[i]);
    if (!orderAgrees) note("order", ml.lineNameEn, `MRK order (${ml.stations.length}) and OSM route (${oriented.length} stops) differ`);

    const codeToOsm = new Map<string, string>();
    ml.stations.forEach((s, i) => {
      const k = matched[i];
      const subject = `${ml.lineNameEn} ${s.code}${s.nameEn ? ` ${s.nameEn}` : ""}`;
      if (!k) return note("station", subject, "no OSM station matched (code and name both differ); not seeded");
      codeToOsm.set(s.code, k);
      const el = stationEls.get(k)!;
      const ref = el.tags?.ref;
      if (s.rowCode) note("code", subject, `MRK fare matrix uses ${s.code} in its header but ${s.rowCode} in its rows`);
      if (ref !== s.code) note("code", subject, `MRK code ${s.code}, OSM ref ${ref ?? "(none)"} (${osmUrl(k)})`);
      const nameAgrees = s.nameEn !== null && names(el).some((n) => normName(n) === normName(s.nameEn!));
      if (how.has(i)) note("station", subject, `matched to ${osmName(k)} (${osmUrl(k)}) ${how.get(i)}`);
      else if (!s.nameEn) note("name", subject, `MRK name missing; OSM "${osmName(k)}"`);
      else if (!nameAgrees) note("name", subject, `MRK "${s.nameEn}", OSM "${osmName(k)}" (${osmUrl(k)})`);
      const prev = byCode.get(s.code);
      if (prev) {
        prev.lines.push(ml.line);
        if (s.nameEn) prev.seen.add(displayName(s.nameEn));
        if (prev.osmKey !== k) note("station", subject, `same MRK code as on ${prev.lines[0]} but OSM element ${k}; using ${prev.osmKey}`);
      } else
        byCode.set(s.code, {
          code: s.code,
          osmKey: k,
          nameEn: decided.stationNames[s.code] ?? displayName(el.tags?.name ?? s.nameEn ?? s.code),
          seen: new Set([...names(el), ...(s.nameEn ? [s.nameEn] : []), ...(ref && ref !== s.code ? [ref] : [])].map(displayName)),
          nameAgrees: nameAgrees && confirmed[i],
          nameSource: (s.nameSource ?? s.codeSource).url,
          lines: [ml.line],
        });
    });
    lineOsm.set(ml.line, codeToOsm);

    // StationLines keep MRK seq. A Connection joins MRK neighbours only (never across a missing station) and is a
    // candidate when both ends are confirmed and OSM has them adjacent too.
    const adjacent = new Set(oriented.slice(1).flatMap((k, i) => [`${oriented[i]}>${k}`, `${k}>${oriented[i]}`]));
    ml.stations.forEach((s, i) => {
      if (!matched[i]) return;
      stationLineRows.push({ station_code: s.code, line_id: ml.line, seq: s.seq });
      if (i === 0 || !matched[i - 1]) return;
      const a = ml.stations[i - 1];
      const own = (c: string) => decided.ownerConfirmed[c];
      const byOwner = (!confirmed[i - 1] && own(a.code)) || (!confirmed[i] && own(s.code));
      const osmAdj = adjacent.has(`${matched[i - 1]}>${matched[i]}`);
      if (!osmAdj) note("connection", `${ml.lineNameEn} ${a.code}–${s.code}`, "not adjacent on the OSM route");
      connectionRows.push({
        line_id: ml.line,
        from_code: a.code,
        to_code: s.code,
        bidirectional: true,
        travel_time_s: null,
        ...prov(osmAdj && (confirmed[i - 1] || !!own(a.code)) && (confirmed[i] || !!own(s.code)) && lineCandidate, byOwner ? `owner-confirmed ${byOwner}` : ml.source.url, decided.connectionStatus[`${a.code}>${s.code}`]),
      });
    });
    if (matched.includes(null)) note("connection", ml.lineNameEn, "has a missing station: no Connection bridges the gap, so the Line is split");
  }

  // Station ids: slug of the name; a repeated slug gets the Line id appended (reported).
  const ids = new Map<string, string>();
  const used = new Set<string>();
  for (const st of byCode.values()) {
    let id = slug(st.nameEn);
    if (used.has(id)) {
      note("station", `${st.code} ${st.nameEn}`, `name repeats another station's; id "${id}-${st.lines[0]}" (possible interchange?)`);
      id = `${id}-${st.lines[0]}`;
    }
    used.add(id);
    ids.set(st.code, id);
  }

  // Entrances → station (stop_area, else nearest within NEAR_M). lat/lon = the entrance when it is the only one.
  const stationByOsm = new Map([...byCode.values()].map((s) => [s.osmKey, s]));
  const entrancesBy = new Map<string, OsmEl[]>();
  const viaDistance = new Set<string>();
  const orphanEntrances: string[] = [];
  for (const e of osm.entrances) {
    const k = key(e);
    if (!point(e)) {
      note("entrance", k, "no coordinates in the OSM snapshot; skipped");
      continue;
    }
    let st = areaStation.get(k);
    if (!st) {
      const near = point(e) && nearestStation(point(e)!);
      if (near) {
        st = near[0];
        viaDistance.add(k);
      }
    }
    const station = st && stationByOsm.get(st);
    const stationAt = st && point(stationEls.get(st)!);
    if (!station || !stationAt || haversineM(point(e)!, stationAt) > ENTRANCE_MAX_M) {
      orphanEntrances.push(k);
      continue;
    }
    entrancesBy.set(station.code, [...(entrancesBy.get(station.code) ?? []), e]);
  }
  if (orphanEntrances.length) note("entrance", "OSM entrances", `${orphanEntrances.length} not linked to a seeded station within ${ENTRANCE_MAX_M} m; skipped: ${orphanEntrances.join(", ")}`);
  if (viaDistance.size) note("entrance", "OSM entrances", `${viaDistance.size} joined to a station by distance (no stop_area): ${[...viaDistance].join(", ")}`);

  const stationRows: Row[] = [];
  const entranceRows: Row[] = [];
  const noEntrance: string[] = [];
  const manyEntrances: string[] = [];
  const noBn: string[] = [];
  for (const st of byCode.values()) {
    const el = stationEls.get(st.osmKey)!;
    const platform = point(el);
    const ents = entrancesBy.get(st.code) ?? [];
    const main = ents.filter((e) => e.tags?.entrance === "main");
    const at = main.length === 1 ? main[0] : ents.length === 1 ? ents[0] : null;
    if (!at) (ents.length ? manyEntrances : noEntrance).push(ids.get(st.code)!);
    const rawBn = el.tags?.["name:bn"] ?? "";
    const nameBn = rawBn.replace(BN_METRO_SUFFIX, ""); // display name without "metro station"; the full OSM name stays searchable
    if (nameBn !== rawBn) {
      st.seen.add(rawBn);
      note("name", `${st.nameEn} name_bn`, `OSM "${rawBn}" shown as "${nameBn}" (suffix "মেট্রো স্টেশন" stripped; full name kept as alias)`);
    }
    if (!nameBn) noBn.push(ids.get(st.code)!);
    if (!platform) note("station", st.nameEn, `OSM element ${st.osmKey} has no coordinates; not seeded`);
    const id = ids.get(st.code)!;
    stationRows.push({
      id,
      name_en: st.nameEn,
      name_bn: nameBn,
      aliases: [...new Map([...st.seen].map((n) => [normName(n), n]))].filter(([k]) => k !== normName(st.nameEn)).map(([, n]) => n).join(";"), // ";"-separated, see data/seed/README.md
      lat: at ? at.lat! : platform?.lat ?? null,
      lon: at ? at.lon! : platform?.lon ?? null,
      platform_lat: platform?.lat ?? null,
      platform_lon: platform?.lon ?? null,
      osm_id: st.osmKey,
      ...prov((st.nameAgrees || !!decided.ownerConfirmed[st.code]) && !!platform, decided.ownerConfirmed[st.code] ? `owner-confirmed ${decided.ownerConfirmed[st.code]}` : st.nameSource), // BN is OSM-only for every row: one review item, not per row
    });
    for (const e of ents)
      entranceRows.push({
        station_id: id,
        label: e.tags?.ref ?? null,
        name_en: e.tags?.["name:en"] ?? e.tags?.name ?? null,
        name_bn: e.tags?.["name:bn"] ?? null,
        is_main: e === at,
        lat: e.lat!,
        lon: e.lon!,
        osm_id: key(e),
        ...prov(true, osmUrl(key(e))),
        ...(viaDistance.has(key(e)) && approvedOn !== null && decided.entranceRuleAt && { verified_at: decided.entranceRuleAt }),
      });
  }
  if (noEntrance.length) note("coords", "No OSM entrance", `lat/lon = station node: ${noEntrance.join(", ")}`);
  if (manyEntrances.length)
    note("coords", "Several entrances, none marked main", `lat/lon = station node: ${manyEntrances.join(", ")}`);
  if (decided.bnSingleSource) note("name", "Bengali names: single source", `all name_bn come from OSM alone (MRK publishes none); display only, not cross-checked`);
  if (noBn.length) note("name", "No Bengali name in OSM", `name_bn left empty (TODO): ${noBn.join(", ")}`);

  // Interchanges: MRK lists the same code on two Lines; a candidate when OSM shows the same station or the same ref.
  const interchangeRows: Row[] = [];
  for (const st of byCode.values())
    for (let i = 0; i < st.lines.length; i++)
      for (let j = i + 1; j < st.lines.length; j++) {
        const [a, b] = [st.lines[i], st.lines[j]];
        const ka = lineOsm.get(a)!.get(st.code)!;
        const kb = lineOsm.get(b)!.get(st.code)!;
        const osmAgrees = ka === kb || (!!stationEls.get(ka)?.tags?.ref && stationEls.get(ka)?.tags?.ref === stationEls.get(kb)?.tags?.ref);
        if (!osmAgrees) note("interchange", `${st.nameEn} ${a}↔${b}`, `MRK shares code ${st.code}; OSM elements ${ka} and ${kb} differ`);
        const lineSource = mrk.find((m) => m.line === a)!.source.url;
        interchangeRows.push({
          from_station_id: ids.get(st.code)!,
          from_line_id: a,
          to_station_id: ids.get(st.code)!,
          to_line_id: b,
          walk_distance_m: null,
          notes_en: null,
          notes_bn: null,
          ...prov(osmAgrees, lineSource),
        });
      }
  // Same name, different codes on different Lines: maybe an Interchange, but no source says so.
  const byName = new Map<string, St[]>();
  for (const st of byCode.values()) byName.set(normName(st.nameEn), [...(byName.get(normName(st.nameEn)) ?? []), st]);
  for (const group of byName.values())
    if (group.length > 1) {
      const pts = group.map((s) => point(stationEls.get(s.osmKey)!));
      const d = pts[0] && pts[1] ? ` ${Math.round(haversineM(pts[0], pts[1]))} m apart` : "";
      note("interchange", group.map((s) => `${s.nameEn} (${s.lines.join("+")} ${s.code})`).join(" / "), `same name, different MRK codes,${d}; no Interchange seeded: ${decided.noInterchange[normName(group[0].nameEn)] ?? "owner to decide"}`);
    }

  const idOf = (code: unknown) => ids.get(String(code))!;
  return {
    lines: lineRows,
    stations: stationRows,
    station_lines: stationLineRows.map(({ station_code, ...r }): Row => ({ station_id: idOf(station_code), ...r, station_code })),
    connections: connectionRows.map(({ from_code, to_code, ...r }): Row => ({ line_id: r.line_id, from_station_id: idOf(from_code), to_station_id: idOf(to_code), ...r })),
    interchanges: interchangeRows,
    station_entrances: entranceRows,
    review,
  };
}
