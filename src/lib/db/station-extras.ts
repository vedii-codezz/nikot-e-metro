// Station Details extras that are not in the cached routing snapshot: entrances and Landmarks.
import { and, eq } from "drizzle-orm";
import { getDb } from "./client";
import { landmarks, stationEntrances } from "./schema";

export type EntranceRow = { id: number; label: string | null; nameEn: string | null; nameBn: string | null; lat: number; lon: number };
export type LandmarkRow = { id: string; nameEn: string; nameBn: string; category: string; lat: number; lon: number };

/** Verified operational entrances only (display; not used for routing). */
export async function getEntrances(stationId: string): Promise<EntranceRow[]> {
  return getDb()
    .select({ id: stationEntrances.id, label: stationEntrances.label, nameEn: stationEntrances.nameEn, nameBn: stationEntrances.nameBn, lat: stationEntrances.lat, lon: stationEntrances.lon })
    .from(stationEntrances)
    .where(and(eq(stationEntrances.stationId, stationId), eq(stationEntrances.status, "operational"), eq(stationEntrances.verified, true)))
    .orderBy(stationEntrances.id);
}

// shortcut: loads every Landmark (~50) and ranks in memory; switch to a bbox/KNN query past ~10k rows (DATA_MODEL "Indexes and search").
export async function getLandmarks(): Promise<LandmarkRow[]> {
  return getDb()
    .select({ id: landmarks.id, nameEn: landmarks.nameEn, nameBn: landmarks.nameBn, category: landmarks.category, lat: landmarks.lat, lon: landmarks.lon })
    .from(landmarks);
}
