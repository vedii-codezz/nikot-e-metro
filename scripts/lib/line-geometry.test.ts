import { describe, expect, it } from "vitest";
import { lineGeometries, type Relation } from "./line-geometry";

const node = (lat: number) => ({ lat, lon: 88.3 });
const way = (ref: number, ...lats: number[]) => ({ type: "way" as const, ref, role: "", geometry: lats.map(node) });
const relation = (id: number, tags: Record<string, string>, members: Relation["members"]): Relation => ({ type: "relation", id, tags: { route: "subway", ...tags }, members });
const lines = [{ id: "x", code: "X", name_en: "X Line", status: "operational" }];
const run = (...relations: Relation[]) => lineGeometries(relations, lines, "2026-01-01");

describe("lineGeometries", () => {
  it("joins the ways in member order, turning any that are drawn the other way", () => {
    const { rows } = run(relation(1, { ref: "X" }, [way(10, 22.51, 22.5), way(11, 22.51, 22.52), way(12, 22.53, 22.52)]));
    expect(rows).toEqual([
      { line_id: "x", part: 0, coordinates: JSON.stringify([[88.3, 22.5], [88.3, 22.51], [88.3, 22.52], [88.3, 22.53]]), osm_ref: "relation/1: way/10 way/11 way/12", status: "operational", verified: true, source_url: "https://www.openstreetmap.org/relation/1", verified_at: "2026-01-01" },
    ]);
  });
  it("verifies nothing before the owner approves", () => {
    const { rows } = lineGeometries([relation(1, { ref: "X" }, [way(10, 22.5, 22.51)])], lines, null);
    expect(rows.map((r) => [r.verified, r.verified_at])).toEqual([[false, null]]);
  });
  it("starts a new part at a gap", () => {
    const { rows } = run(relation(1, { ref: "X" }, [way(10, 22.5, 22.51), way(11, 22.52, 22.53)]));
    expect(rows.map((r) => [r.part, r.osm_ref])).toEqual([[0, "relation/1: way/10"], [1, "relation/1: way/11"]]);
  });
  it("matches by ref, or by name when there is no ref, and takes the longer direction only", () => {
    const short = relation(1, { ref: "x" }, [way(10, 22.5, 22.51)]);
    const long = relation(2, { name: "X Line (B → A)" }, [way(11, 22.53, 22.5)]);
    expect(run(short, long).rows.map((r) => r.source_url)).toEqual(["https://www.openstreetmap.org/relation/2"]);
  });
  it("leaves out relations that match no Line, other route types, and members that are not track ways", () => {
    const other = relation(3, { ref: "Z", name: "Z Line" }, [way(10, 22.5, 22.51)]);
    const bus = relation(4, { ref: "X", route: "bus" }, [way(11, 22.5, 22.51)]);
    const platform = relation(5, { ref: "X" }, [{ ...way(12, 22.5, 22.51), role: "platform" }, { type: "node", ref: 1, role: "stop" }]);
    const r = run(other, bus, platform);
    expect(r.rows).toEqual([]);
    expect(r.unmatched).toEqual({ lines: ["x"], relations: [3, 4] });
  });
});
