// How the avatar is drawn on a map (SPEC AV8). The caller reads WebGL, motion preference and frame rate.
import type { AvatarConfig } from "./config";

export type MarkerMode = "3d" | "sprite" | "pin";
type Input = { config: AvatarConfig | null; webgl: boolean; reducedMotion: boolean; slow3d: boolean; slowSprite: boolean };

export function markerMode({ config, webgl, reducedMotion, slow3d, slowSprite }: Input): MarkerMode {
  if (!config || config.marker === "pin" || !webgl || reducedMotion || slowSprite) return "pin";
  return slow3d ? "sprite" : "3d";
}
