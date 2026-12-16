// When the 3D Metro View gives way to the 2D map (SPEC TD1, TD10). The caller reads WebGL, motion preference, frame rate and clock.
import { MIN_3D_FPS, SLOW_3D_AFTER_MS } from "../routing/config";

type Input = {
  wants3d: boolean;
  manual: boolean; // the user chose 3D on the toggle: overrides reduced motion and slowness, not a missing WebGL
  webgl: boolean;
  reducedMotion: boolean;
  tooSlow: boolean;
};
export type ViewDecision = { view: "2d" | "3d"; autoCamera: boolean; reason: "no_webgl" | "reduced_motion" | "slow" | null };

export function decideView({ wants3d, manual, webgl, reducedMotion, tooSlow }: Input): ViewDecision {
  const flat = (reason: ViewDecision["reason"]): ViewDecision => ({ view: "2d", autoCamera: false, reason });
  if (!webgl) return flat("no_webgl");
  if (!wants3d) return flat(null);
  if (!manual && reducedMotion) return flat("reduced_motion");
  if (!manual && tooSlow) return flat("slow");
  return { view: "3d", autoCamera: !reducedMotion && !tooSlow, reason: null }; // either one here means a manual switch: no camera motion (TD10)
}

/** Feed one frame-rate sample; `tooSlow` once every sample for 2 s has been below 30 fps. */
export function trackFps(slowSinceMs: number | null, fps: number, nowMs: number, minFps = MIN_3D_FPS): { slowSinceMs: number | null; tooSlow: boolean } {
  const since = fps < minFps ? (slowSinceMs ?? nowMs) : null;
  return { slowSinceMs: since, tooSlow: since !== null && nowMs - since >= SLOW_3D_AFTER_MS };
}

type Frames = { raf: (frame: (ms: number) => void) => number; caf: (id: number) => void; idle: () => boolean };

/**
 * Watches the page's frame rate, which a slow 3D layer drags down, and calls `onSlow` once after 2 s under `minFps`.
 * `idle` frames (hidden tab, nothing drawn yet) and gaps over a second say nothing about speed.
 */
export function watchFrames({ raf, caf, idle }: Frames, onSlow: () => void, minFps = MIN_3D_FPS): () => void {
  let last: number | null = null;
  let since: number | null = null;
  const frame = (now: number) => {
    const gap = last === null ? null : now - last;
    last = idle() ? null : now;
    if (last === null || (gap !== null && gap > 1000)) since = null;
    else if (gap) {
      const next = trackFps(since, Math.round(1000 / gap), now, minFps); // rounded: a steady 30 Hz screen is not "below 30"
      since = next.slowSinceMs;
      if (next.tooSlow) return onSlow();
    }
    id = raf(frame);
  };
  let id = raf(frame);
  return () => caf(id);
}
