"use client";

// No three.js here: maps use this to decide whether to load it at all.
import { useCallback, useState } from "react";
import { markerMode } from "@/lib/avatar/capability";
import type { AvatarConfig } from "@/lib/avatar/config";
import { webglAvailable } from "@/lib/map/webgl";
import { MIN_3D_FPS, MIN_SPRITE_FPS } from "@/lib/routing/config";
import { useReducedMotion } from "../use-view-mode";

/** The drawing side runs `watchFrames` with `minFps` and calls `onSlow`, which steps down one mode. */
export function useMarkerMode(config: AvatarConfig | null) {
  const reducedMotion = useReducedMotion();
  const [webgl] = useState(() => typeof document !== "undefined" && webglAvailable()); // once: every probe creates a WebGL context
  const [slow, setSlow] = useState({ slow3d: false, slowSprite: false });
  const mode = markerMode({ config, webgl, reducedMotion, ...slow });
  const onSlow = useCallback(() => setSlow((s) => (s.slow3d ? { ...s, slowSprite: true } : { ...s, slow3d: true })), []);
  return { mode, minFps: mode === "sprite" ? MIN_SPRITE_FPS : MIN_3D_FPS, onSlow };
}
