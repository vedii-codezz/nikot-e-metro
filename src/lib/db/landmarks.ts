import { eq } from "drizzle-orm";
import { getDb } from "./client";
import { landmarks } from "./schema";

/** The coordinates of a Landmark, or null when the id is unknown. */
export async function getLandmarkPoint(id: string): Promise<{ lat: number; lon: number } | null> {
  const [row] = await getDb().select({ lat: landmarks.lat, lon: landmarks.lon }).from(landmarks).where(eq(landmarks.id, id)).limit(1);
  return row ?? null;
}
