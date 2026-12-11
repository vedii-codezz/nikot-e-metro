// Pure helpers for upgrading estimated Walking Legs to routed ones after the first paint (the screens show estimates at once).
type Geo = { coordinates: [number, number][] };
export type Upgrade = { mode: "routed" | "estimated"; distanceM: number; durationS: number; geometry: Geo };
export type WalkTarget = { key: string; from: { lat: number; lon: number }; to: { lat: number; lon: number } };

type LegLike = { kind: string; mode?: "routed" | "estimated"; distanceM?: number; durationS?: number; geometry?: Geo };

/** Estimated Walking Legs of a Journey, with end points taken from the leg's own path (lon, lat order there). */
export function walkTargets(legs: LegLike[]): WalkTarget[] {
  return legs.flatMap((l, i) => {
    const c = l.geometry?.coordinates;
    if (l.kind !== "walk" || l.mode !== "estimated" || !c || c.length < 2) return [];
    const [a, b] = [c[0], c[c.length - 1]];
    return [{ key: String(i), from: { lat: a[1], lon: a[0] }, to: { lat: b[1], lon: b[0] } }];
  });
}

/** Journey legs with the upgraded walks swapped in, and the walking total and mode recomputed the way the API does. */
export function applyJourneyUpgrades<T extends LegLike>(legs: T[], upgrades: Record<string, Upgrade>) {
  const next = legs.map((l, i) => (upgrades[i] ? { ...l, ...upgrades[i] } : l));
  const walks = next.filter((l) => l.kind === "walk");
  return {
    legs: next,
    walkingM: walks.reduce((sum, l) => sum + (l.distanceM ?? 0), 0),
    walkingMode: walks.length === 0 ? null : walks.every((l) => l.mode === "routed") ? ("routed" as const) : ("estimated" as const),
  };
}
