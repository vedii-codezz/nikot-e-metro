// One-shot browser geolocation as a plain promise. The result is held in component state only: never stored, logged or put in a URL (AGENTS rule 6).
import { SERVICE_AREA_BBOX as B } from "@/lib/routing/config";

export type LocateResult =
  | { status: "ready"; lat: number; lon: number; accuracyM?: number }
  | { status: "denied" | "unavailable" | "timeout" | "out-of-area" };
export type GeoApi = Pick<Geolocation, "getCurrentPosition">;

const TIMEOUT_MS = 10_000;

export function locate(geo: GeoApi | undefined): Promise<LocateResult> {
  if (!geo) return Promise.resolve({ status: "unavailable" });
  return new Promise((resolve) =>
    geo.getCurrentPosition(
      ({ coords: { latitude: lat, longitude: lon, accuracy } }) =>
        resolve(lat >= B.minLat && lat <= B.maxLat && lon >= B.minLon && lon <= B.maxLon ? { status: "ready", lat, lon, ...(accuracy ? { accuracyM: accuracy } : {}) } : { status: "out-of-area" }),
      (e) => resolve({ status: e.code === 1 ? "denied" : e.code === 3 ? "timeout" : "unavailable" }),
      { enableHighAccuracy: false, maximumAge: 0, timeout: TIMEOUT_MS },
    ),
  );
}
