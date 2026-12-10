import { describe, expect, it } from "vitest";
import { linear, makeNetwork, withExcluded } from "./networks";

describe("makeNetwork fixture builder", () => {
  it("builds consecutive Connections and 1-based seq per Line", () => {
    expect(linear.stationLines).toEqual([
      { stationId: "a", lineId: "red", seq: 1 },
      { stationId: "b", lineId: "red", seq: 2 },
      { stationId: "c", lineId: "red", seq: 3 },
      { stationId: "d", lineId: "red", seq: 4 },
    ]);
    expect(linear.connections.map((c) => `${c.fromStationId}-${c.toStationId}`)).toEqual(["a-b", "b-c", "c-d"]);
    expect(linear.connections.every((c) => c.status === "operational" && c.verified && c.bidirectional)).toBe(true);
  });

  it("creates each station once, with flags applied", () => {
    expect(withExcluded.stations.map((s) => s.id)).toEqual(["a", "b", "c", "d", "e", "y", "z"]);
    expect(withExcluded.stations.find((s) => s.id === "e")?.status).toBe("planned");
  });

  it("maps hop times and leaves missing times null", () => {
    const n = makeNetwork({ lines: [{ id: "red", stations: ["a", "b", "c"], times: [90] }] });
    expect(n.connections.map((c) => c.travelTimeS)).toEqual([90, null]);
  });
});
