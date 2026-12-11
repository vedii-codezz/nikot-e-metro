// A place the user picked, carried in the URL as one value: `me`, or `kind:id|nameEn|nameBn|lat|lon`.
// Station and Landmark coordinates are public data; the user's own location is never put in a URL ("me" has none).
export type PlaceRef = { kind: "me" } | { kind: "station" | "landmark"; id: string; nameEn: string; nameBn: string; lat: number; lon: number };
type Located = Exclude<PlaceRef, { kind: "me" }>;

const clean = (s: string) => s.replaceAll("|", "");

export function encodePlace(p: PlaceRef): string {
  return p.kind === "me" ? "me" : `${p.kind}:${p.id}|${clean(p.nameEn)}|${clean(p.nameBn)}|${p.lat}|${p.lon}`;
}

export function decodePlace(value: string | null | undefined): PlaceRef | null {
  if (value === "me") return { kind: "me" };
  const m = value?.match(/^(station|landmark):([^|]{1,64})\|([^|]*)\|([^|]*)\|([^|]+)\|([^|]+)$/);
  if (!m) return null;
  const [lat, lon] = [Number(m[5]), Number(m[6])];
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { kind: m[1] as Located["kind"], id: m[2], nameEn: m[3], nameBn: m[4], lat, lon };
}

export function toApiPlace(p: PlaceRef, here?: { lat: number; lon: number }) {
  if (p.kind !== "me") return { type: p.kind, id: p.id } as const;
  if (!here) throw new Error("current location needed for 'me'");
  return { type: "point", lat: here.lat, lon: here.lon } as const;
}
