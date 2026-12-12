// Pure: OSM route relations → LineGeometry rows. Owner rule (2026-12-12): only route=subway/light_rail relations whose ref or name
// matches our Line count as verified; anything else is left out.
import type { Coord } from "../../src/lib/routing/bearing.ts";
import { haversineM } from "../../src/lib/routing/haversine.ts"; // bearing.ts itself cannot run under plain node (extensionless import)

type Member = { type: "node" | "way" | "relation"; ref: number; role: string; geometry?: { lat: number; lon: number }[] };
export type Relation = { type: "relation"; id: number; tags?: Record<string, string>; members: Member[] };
type Line = { id: string; code: string; name_en: string; status: string };
type Part = { coordinates: Coord[]; ways: number[] };

const same = (a: Coord, b: Coord) => a[0] === b[0] && a[1] === b[1];

/** Ways in member order become polylines; a way that does not continue the current one starts a new part. */
function join(members: Member[]): Part[] {
  const parts: Part[] = [];
  for (const m of members) {
    if (m.type !== "way" || m.role !== "" || !m.geometry || m.geometry.length < 2) continue; // platforms and stops carry a role
    let next: Coord[] = m.geometry.map((p) => [p.lon, p.lat]);
    const current = parts.at(-1);
    if (current) {
      const touches = (end: Coord) => same(end, next[0]) || same(end, next[next.length - 1]);
      // The first way of a part may itself be drawn backwards.
      if (current.ways.length === 1 && !touches(current.coordinates.at(-1)!) && touches(current.coordinates[0])) current.coordinates.reverse();
      const end = current.coordinates.at(-1)!;
      if (touches(end)) {
        if (!same(end, next[0])) next = next.reverse();
        current.coordinates.push(...next.slice(1));
        current.ways.push(m.ref);
        continue;
      }
    }
    parts.push({ coordinates: next, ways: [m.ref] });
  }
  return parts;
}

const matches = (r: Relation, line: Line) =>
  ["subway", "light_rail"].includes(r.tags?.route ?? "") &&
  (r.tags?.ref?.toLowerCase() === line.code.toLowerCase() || (r.tags?.name ?? "").toLowerCase().startsWith(line.name_en.toLowerCase()));

export function lineGeometries(relations: Relation[], lines: Line[], verifiedAt: string | null) {
  const lineLengthM = (c: Coord[]) => c.slice(1).reduce((sum, b, i) => sum + haversineM({ lon: c[i][0], lat: c[i][1] }, { lon: b[0], lat: b[1] }), 0);
  const length = (parts: Part[]) => parts.reduce((sum, p) => sum + lineLengthM(p.coordinates), 0);
  const chosen = lines.map((line) => {
    // The two directions of a Line are separate relations over parallel track: one is enough to draw it.
    const [best] = relations
      .filter((r) => matches(r, line))
      .map((r) => ({ r, parts: join(r.members) }))
      .filter((c) => c.parts.length > 0)
      .sort((a, b) => length(b.parts) - length(a.parts) || a.r.id - b.r.id);
    return { line, best };
  });
  const rows = chosen.flatMap(({ line, best }) =>
    (best?.parts ?? []).map((p, part) => ({
      line_id: line.id,
      part,
      coordinates: JSON.stringify(p.coordinates),
      osm_ref: `relation/${best.r.id}: ${p.ways.map((w) => `way/${w}`).join(" ")}`,
      status: line.status,
      verified: verifiedAt !== null,
      source_url: `https://www.openstreetmap.org/relation/${best.r.id}`,
      verified_at: verifiedAt,
    })),
  );
  return {
    rows,
    unmatched: {
      lines: chosen.filter((c) => !c.best).map((c) => c.line.id),
      relations: relations.filter((r) => !lines.some((l) => matches(r, l))).map((r) => r.id),
    },
  };
}
