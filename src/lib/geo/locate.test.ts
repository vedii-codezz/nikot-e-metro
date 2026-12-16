import { describe, expect, it } from "vitest";
import { locate, type GeoApi } from "./locate";

const ok = (lat: number, lon: number): GeoApi => ({
  getCurrentPosition: (success) => success({ coords: { latitude: lat, longitude: lon } } as GeolocationPosition),
});
const fail = (code: number): GeoApi => ({
  getCurrentPosition: (_s, error) => error?.({ code, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as GeolocationPositionError),
});

describe("locate", () => {
  it("returns the point when it is inside the service area", async () => {
    expect(await locate(ok(22.55, 88.35))).toEqual({ status: "ready", lat: 22.55, lon: 88.35 });
  });
  it("passes on how accurate the fix is, for the circle around the pin", async () => {
    const geo: GeoApi = { getCurrentPosition: (s) => s({ coords: { latitude: 22.55, longitude: 88.35, accuracy: 40 } } as GeolocationPosition) };
    expect(await locate(geo)).toEqual({ status: "ready", lat: 22.55, lon: 88.35, accuracyM: 40 });
  });
  it("says out-of-area for a real position outside the bbox (e.g. far away)", async () => {
    expect(await locate(ok(28.6, 77.2))).toEqual({ status: "out-of-area" });
    expect(await locate(ok(22.39, 88.35))).toEqual({ status: "out-of-area" });
  });
  it("maps the three browser errors to denied, unavailable and timeout", async () => {
    expect(await locate(fail(1))).toEqual({ status: "denied" });
    expect(await locate(fail(2))).toEqual({ status: "unavailable" });
    expect(await locate(fail(3))).toEqual({ status: "timeout" });
  });
  it("is unavailable when the browser has no geolocation", async () => {
    expect(await locate(undefined)).toEqual({ status: "unavailable" });
  });
  it("asks for a coarse, short-lived fix with a timeout and never keeps a cached position", async () => {
    let seen: PositionOptions | undefined;
    await locate({ getCurrentPosition: (s, _e, o) => { seen = o; s({ coords: { latitude: 22.5, longitude: 88.3 } } as GeolocationPosition); } });
    expect(seen).toMatchObject({ enableHighAccuracy: false, maximumAge: 0 });
    expect(seen?.timeout).toBeGreaterThan(0);
  });
});
