"use client";

// The 2D / 3D choice with its fallbacks (SPEC TD1, TD10): `decideView` fed from the browser. No three.js here: 2D screens use it.
import { useState, useSyncExternalStore } from "react";
import { webglAvailable } from "@/lib/map/webgl";
import { decideView } from "@/lib/three-d/fallback";

const REDUCED = "(prefers-reduced-motion: reduce)";
const reducedMotionNow = () => typeof matchMedia === "function" && matchMedia(REDUCED).matches;
function onMotionChange(changed: () => void) {
  if (typeof matchMedia !== "function") return () => {};
  const query = matchMedia(REDUCED);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

export const useReducedMotion = () => useSyncExternalStore(onMotionChange, reducedMotionNow, () => false);

/** `start` says whether the screen opens in 3D by itself; pressing the toggle is always a manual switch. */
export function useViewMode(start = false) {
  const reducedMotion = useReducedMotion();
  const [webgl] = useState(() => typeof document !== "undefined" && webglAvailable()); // once: every probe creates a WebGL context
  const [state, setState] = useState({ wants3d: start, manual: false, tooSlow: false, failed: false });
  const { view, reason } = decideView({ ...state, webgl, reducedMotion });
  return {
    webgl,
    threeD: view === "3d",
    /** The one rule for camera motion: none under reduced motion, or once 3D has proved slow. */
    autoCamera: !reducedMotion && !state.tooSlow,
    notice: state.failed ? ("failed3d" as const) : reason === "slow" ? ("slow3d" as const) : reason === "reduced_motion" ? ("motion3d" as const) : null,
    choose: (is3d: boolean) => setState((s) => ({ ...s, wants3d: is3d, manual: true, failed: false })),
    /** Only until it has happened once: after that the user's switch back stands. */
    onSlow: state.tooSlow ? undefined : () => setState((s) => ({ ...s, tooSlow: true, manual: false })),
    onFail: () => setState((s) => ({ ...s, wants3d: false, failed: true })),
  };
}
