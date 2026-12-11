// Pure merge of Station and Landmark hits for GET /api/search.
export type Hit = { type: "station" | "landmark"; id: string; nameEn: string; nameBn: string; lat: number; lon: number; score: number; category?: string };

const byCodePoint = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function mergeResults(stations: Hit[], landmarks: Hit[], limit: number): Hit[] {
  return [...stations, ...landmarks]
    .sort((a, b) => b.score - a.score || (a.type === b.type ? 0 : a.type === "station" ? -1 : 1) || byCodePoint(a.id, b.id))
    .slice(0, limit)
    .map((h) => ({ ...h, score: Math.round(h.score * 100) / 100 }));
}
