import { describe, expect, it } from "vitest";
import { parseRows } from "./seed-rows.ts";

const station = {
  id: "alpha", name_en: "Alpha", name_bn: "আ", aliases: "A;B", lat: "22.5", lon: "88.3", platform_lat: "", platform_lon: "", osm_id: "",
  status: "operational", verified: "true", source_url: "https://x.test", verified_at: "2026-12-11",
};

describe("parseRows line_geometries", () => {
  const row = { line_id: "x", part: "0", coordinates: "[[88.3,22.5],[88.3,22.51]]", osm_ref: "relation/1: way/2", status: "operational", verified: "true", source_url: "https://x.test", verified_at: "2026-12-12" };

  it("reads the coordinates as [lon, lat] pairs and the part as a number", () => {
    expect(parseRows("line_geometries", [row])[0]).toMatchObject({ part: 0, coordinates: [[88.3, 22.5], [88.3, 22.51]] });
  });
  it.each(["", "not json", "[[88.3,22.5]]", "[[88.3,22.5],[88.3]]", '[[88.3,22.5],[88.3,"22.51"]]'])("rejects coordinates %j", (coordinates) => {
    expect(() => parseRows("line_geometries", [{ ...row, coordinates }])).toThrow(/line_geometries row 2.*coordinates/);
  });
});

describe("parseRows", () => {
  it("types numbers, booleans, nulls and the ';' alias list", () => {
    expect(parseRows("stations", [station])[0]).toMatchObject({ lat: 22.5, verified: true, aliases: ["A", "B"], osm_id: null, platform_lat: null });
  });

  it("rejects a verified row without source_url or verified_at, naming the row", () => {
    expect(() => parseRows("stations", [station, { ...station, source_url: "" }])).toThrow(/stations row 3.*source_url/);
    expect(() => parseRows("stations", [{ ...station, verified_at: "" }])).toThrow(/verified_at/);
  });

  it("accepts an unverified row without a source, and rejects bad values", () => {
    expect(parseRows("stations", [{ ...station, verified: "false", source_url: "", verified_at: "" }])).toHaveLength(1);
    expect(() => parseRows("stations", [{ ...station, lat: "north" }])).toThrow(/lat/);
    expect(() => parseRows("stations", [{ ...station, status: "open" }])).toThrow(/status/);
    expect(() => parseRows("lines", [{ id: "x", code: "X", name_en: "X", name_bn: "x", color_hex: "red", status: "operational", verified: "false", source_url: "", verified_at: "" }])).toThrow(/color_hex/);
  });
});
