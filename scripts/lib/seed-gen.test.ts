import { describe, expect, it } from "vitest";
import { generateSeed, type Decisions, normName, type MrkLine, type Osm, type OsmEl } from "./seed-gen.ts";

// Fictional network. Red: Alpha, Beta (OSM ref differs), Gamma Junction (shared with Teal), Delta (no MRK name,
// OSM ref differs → position only). Teal: Gamma Junction, Epsilon (names differ), a second "Alpha" (other code).
const st = (id: number, name: string, ref: string, lat: number, extra: Record<string, string> = {}): OsmEl => ({
  type: "node", id, lat, lon: 88.3, tags: { railway: "station", station: "subway", name, ref, "name:bn": `${name}-bn`, ...extra },
});
const stop = (id: number, lat: number): OsmEl => ({ type: "node", id, lat, lon: 88.3001, tags: { public_transport: "stop_position" } });
const rel = (id: number, name: string, stops: number[], ref?: string): OsmEl => ({
  type: "relation", id, tags: { route: "subway", name, ...(ref && { ref }) },
  members: stops.map((s) => ({ type: "node", ref: s, role: "stop" })),
});
const area = (id: number, nodes: number[]): OsmEl => ({
  type: "relation", id, tags: { public_transport: "stop_area" }, members: nodes.map((n) => ({ type: "node", ref: n, role: "" })),
});
const ent = (id: number, lat: number): OsmEl => ({ type: "node", id, lat, lon: 88.3002, tags: { railway: "subway_entrance" } });

const osm: Osm = {
  stations: [st(1, "Alpha", "AAA1", 22.5), st(2, "Beta", "BBBX", 22.51), st(3, "Gamma Junction", "CCC1", 22.52), st(4, "Delta", "DDDZ", 22.53),
    st(5, "Epsilon", "EEE1", 22.6), st(6, "Alpha (Teal Line)", "FFF1", 22.61)],
  routes: [
    rel(100, "Red Line (Alpha → Delta)", [11, 12, 13, 14], "Red"),
    rel(101, "Red Line (Delta → Alpha)", [14, 13, 12, 11], "Red"),
    rel(200, "Teal Line (Gamma Junction → Alpha)", [23, 15, 16], "Teal"),
    stop(11, 22.5), stop(12, 22.51), stop(13, 22.52), stop(14, 22.53), stop(23, 22.52), stop(15, 22.6), stop(16, 22.61),
  ],
  stopAreas: [area(901, [1, 11, 31]), area(902, [2, 12]), area(903, [3, 13, 23, 32, 33]), area(904, [4, 14]), area(905, [5, 15]), area(906, [6])],
  entrances: [ent(31, 22.5005), ent(32, 22.5205), ent(33, 22.5195), ent(39, 22.7)],
};
const src = (url: string) => ({ url, fetchedAt: "2026-01-01", sha256: "x" });
const line = (id: string, stations: [string, string | null][]): MrkLine => ({
  line: id, lineNameEn: `${id[0].toUpperCase()}${id.slice(1)} Line`, source: src(`mrk:${id}`),
  stations: stations.map(([code, nameEn], i) => ({ seq: i + 1, code, nameEn, codeSource: src("mrk:fare"), nameSource: nameEn ? src(`mrk:${id}`) : null })),
});
const mrk = [
  line("red", [["AAA1", "ALPHA"], ["BBB1", "Beta"], ["CCC1", "Gamma Junction Metro Station"], ["DDD1", null]]),
  line("teal", [["CCC1", "Gamma Junction"], ["EEE1", "Epsilonn"], ["FFF1", "Alpha"]]),
];
const none: Decisions = { stationNames: {}, connectionStatus: {}, noInterchange: {}, bnSingleSource: false, lineNamesBn: {}, ownerConfirmed: {} };
const colours = { red: "#AA0000", teal: "#00AAAA" };

describe("generateSeed", () => {
  const out = generateSeed(osm, mrk, colours, "2026-12-12", none);
  const byId = Object.fromEntries(out.stations.map((s) => [s.id, s]));
  const reviewed = (kind: string, text: string) => out.review.some((r) => r.kind === kind && `${r.subject} ${r.detail}`.includes(text));

  it("seeds one Station per MRK code, matched by name or code; repeated names get the Line id", () => {
    expect(out.stations.map((s) => s.id)).toEqual(["alpha", "beta", "gamma-junction", "delta", "epsilon", "alpha-teal"]);
    expect(out.station_lines.filter((r) => r.line_id === "red").map((r) => [r.station_id, r.seq, r.station_code])).toEqual([
      ["alpha", 1, "AAA1"], ["beta", 2, "BBB1"], ["gamma-junction", 3, "CCC1"], ["delta", 4, "DDD1"],
    ]);
  });

  it("verifies only rows where MRK and OSM agree, with the approval date", () => {
    expect([byId.alpha.verified, byId.alpha.verified_at, byId.beta.verified]).toEqual([true, "2026-12-12", true]);
    expect([byId.delta.verified, byId.delta.verified_at, byId.epsilon.verified]).toEqual([false, null, false]);
    // Gamma–Delta: OSM adjacent, but Delta's identity rests on position only.
    expect(out.connections.map((c) => [c.from_station_id, c.to_station_id, c.verified])).toEqual([
      ["alpha", "beta", true], ["beta", "gamma-junction", true], ["gamma-junction", "delta", false],
      ["gamma-junction", "epsilon", true], ["epsilon", "alpha-teal", true],
    ]);
    expect(out.interchanges).toMatchObject([{ from_station_id: "gamma-junction", from_line_id: "red", to_line_id: "teal", verified: true }]);
  });

  it("reports every disagreement and gap instead of guessing", () => {
    expect(reviewed("code", "BBB1 Beta MRK code BBB1, OSM ref BBBX")).toBe(true);
    expect(reviewed("station", "Delta (https://www.openstreetmap.org/node/4) by position only")).toBe(true);
    expect(reviewed("name", 'MRK "Epsilonn", OSM "Epsilon"')).toBe(true);
    expect(reviewed("interchange", "same name, different MRK codes")).toBe(true);
    expect(reviewed("osm-join", "joined to nearest station node/6")).toBe(true);
    expect(reviewed("entrance", "1 not linked")).toBe(true);
    expect(reviewed("coords", "gamma-junction")).toBe(true);
  });

  it("uses the only entrance as lat/lon, else the station node; platform is always the node", () => {
    expect([byId.alpha.lat, byId.alpha.platform_lat]).toEqual([22.5005, 22.5]);
    expect([byId["gamma-junction"].lat, out.station_entrances.filter((e) => e.station_id === "gamma-junction").length]).toEqual([22.52, 2]);
    expect(out.station_entrances.find((e) => e.osm_id === "node/31")).toMatchObject({ is_main: true, verified: true });
  });

  describe("entrances within 300 m of their Station (owner rule)", () => {
    const north = (m: number) => m / 111_195; // metres → degrees of latitude
    const at = (id: number, lat: number): OsmEl => ({ ...ent(id, lat), lon: 88.3 });
    // 41 and 42 have no stop_area and are near Delta (22.53); 43 is in Delta's stop_area.
    const far: Osm = { ...osm, entrances: [at(41, 22.53 + north(299)), at(42, 22.53 + north(301)), at(43, 22.53 - north(350))], stopAreas: [...osm.stopAreas.filter((a) => a.id !== 904), area(904, [4, 14, 43])] };
    const r = generateSeed(far, mrk, colours, "2026-12-12", { ...none, entranceRuleAt: "2027-01-01" });

    it("keeps and verifies one at 299 m, dated by the rule when no stop_area links it", () => {
      expect(r.station_entrances).toMatchObject([{ osm_id: "node/41", station_id: "delta", verified: true, verified_at: "2027-01-01" }]);
    });
    it("leaves out anything farther, whether or not a stop_area links it", () => {
      expect(r.station_entrances.map((e) => e.osm_id)).toEqual(["node/41"]);
      expect(r.review.some((x) => x.kind === "entrance" && x.detail.includes("2 not linked"))).toBe(true);
    });
  });

  it("verifies nothing before the owner approves", () => {
    const pending = generateSeed(osm, mrk, colours, null, none);
    const rows = [...pending.lines, ...pending.stations, ...pending.connections, ...pending.interchanges, ...pending.station_entrances];
    expect(rows.every((r) => r.verified === false && r.verified_at === null)).toBe(true);
  });

  it("does not verify Connections whose order OSM contradicts", () => {
    const swapped = [line("red", [["BBB1", "Beta"], ["AAA1", "Alpha"], ["CCC1", "Gamma Junction"], ["DDD1", null]]), mrk[1]];
    const res = generateSeed(osm, swapped, colours, "2026-12-12", none);
    const red = res.connections.filter((c) => c.line_id === "red").map((c) => [c.from_station_id, c.to_station_id, c.verified]);
    expect(red).toEqual([["beta", "alpha", true], ["alpha", "gamma-junction", false], ["gamma-junction", "delta", false]]);
    expect(res.review.some((r) => r.kind === "order" && r.subject === "Red Line")).toBe(true);
  });
});

describe("generateSeed gaps", () => {
  it("never bridges a station it cannot match, and keeps MRK seq", () => {
    const withGap = [line("red", [["AAA1", "Alpha"], ["ZZZ1", "Zeta"], ["BBB1", "Beta"], ["CCC1", "Gamma Junction"]]), mrk[1]];
    const res = generateSeed(osm, withGap, colours, null, none);
    const red = res.station_lines.filter((r) => r.line_id === "red").map((r) => [r.station_id, r.seq]);
    expect(red).toEqual([["alpha", 1], ["beta", 3], ["gamma-junction", 4]]);
    expect(res.connections.filter((c) => c.line_id === "red").map((c) => c.from_station_id)).toEqual(["beta"]);
    expect(res.review.some((r) => r.subject === "Red Line ZZZ1 Zeta" && r.detail.includes("not seeded"))).toBe(true);
  });

  it("finds a station that is not on the OSM route by code among all station nodes, flagged and not a candidate", () => {
    const offRoute: Osm = { ...osm, stations: [...osm.stations, st(7, "Omega", "OOO1", 22.62)] };
    const teal = line("teal", [["CCC1", "Gamma Junction"], ["EEE1", "Epsilonn"], ["FFF1", "Alpha"], ["OOO1", "Omega"]]);
    const res = generateSeed(offRoute, [mrk[0], teal], colours, "2026-12-12", none);
    expect(res.stations.find((s) => s.id === "omega")).toMatchObject({ osm_id: "node/7", verified: false });
    expect(res.connections.find((c) => c.to_station_id === "omega")).toMatchObject({ verified: false });
    expect(res.review.some((r) => r.detail.includes("Omega") && r.detail.includes("not on the OSM route"))).toBe(true);
  });
});

describe("owner decisions", () => {
  const decided: Decisions = { stationNames: { BBB1: "Beta Prime" }, connectionStatus: { "AAA1>BBB1": "closed" }, noInterchange: {}, bnSingleSource: true, lineNamesBn: { red: "লাল" }, ownerConfirmed: { DDD1: "2026-12-11" } };
  const out = generateSeed(osm, mrk, colours, "2026-12-12", decided);

  it("shows the owner's name, keeps the source spellings as aliases and the id follows the name", () => {
    expect(out.stations.find((s) => s.id === "beta-prime")).toMatchObject({ name_en: "Beta Prime", aliases: "Beta;BBBX" });
    expect(out.stations.find((s) => s.id === "alpha")?.aliases).toBe("");
  });

  it("gives a decided Connection its status, which is never verified-and-operational", () => {
    expect(out.connections.find((c) => c.from_station_id === "alpha" && c.to_station_id === "beta-prime")).toMatchObject({ status: "closed" });
    expect(out.connections.find((c) => c.line_id === "red" && c.to_station_id === "gamma-junction")).toMatchObject({ status: "operational" });
  });

  it("verifies an owner-confirmed Station and its Connections with a traceable source; the Bengali Line name is used", () => {
    expect(out.stations.find((s) => s.id === "delta")).toMatchObject({ verified: true, source_url: "owner-confirmed 2026-12-11", verified_at: "2026-12-12" });
    expect(out.connections.find((c) => c.to_station_id === "delta")).toMatchObject({ verified: true, source_url: "owner-confirmed 2026-12-11" });
    expect(out.lines.find((l) => l.id === "red")?.name_bn).toBe("লাল");
  });

  it("strips a trailing Bengali 'metro station' from the display name and keeps the full OSM name as an alias", () => {
    const withSuffix: Osm = { ...osm, stations: osm.stations.map((e) => (e.id === 1 ? { ...e, tags: { ...e.tags!, "name:bn": "আলফা মেট্রো স্টেশন" } } : e)) };
    const res = generateSeed(withSuffix, mrk, colours, null, none);
    expect(res.stations.find((x) => x.id === "alpha")).toMatchObject({ name_bn: "আলফা", aliases: "আলফা মেট্রো স্টেশন" });
  });

  it("flags Bengali names as single-source", () => {
    expect(out.review.some((r) => r.subject.startsWith("Bengali names: single source"))).toBe(true);
  });
});

describe("normName", () => {
  it("ignores case, spacing, punctuation, brackets and a trailing 'Metro (Station)'", () => {
    expect(["Dumdum Cantonment", "Dum Dum Cantonment"].map(normName)).toEqual(["dumdumcantonment", "dumdumcantonment"]);
    expect(normName("Salt Lake Sector-V METRO STATION")).toBe(normName("Salt Lake Sector V"));
    expect(normName("Esplanade (Line 2)")).toBe("esplanade");
    expect(normName("Metro Road")).toBe("metroroad");
  });
});
