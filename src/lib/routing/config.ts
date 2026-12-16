// Decided constants from docs/SPEC.md §8. Change only with the owner's approval.

/** Default ride time per Connection when no verified time exists; labelled `approximate`. */
export const DEFAULT_HOP_TIME_S = 120;

/** Interchange penalty: a routing weight only, never added to displayed ride time. */
export const INTERCHANGE_PENALTY = { time: 300, stops: 3 } as const;

/** 4.5 km/h, used for both `estimated` and `routed` walking durations. */
export const WALK_SPEED_M_PER_MIN = 75;

/** `estimated` Walking Legs: straight-line Haversine distance × this factor. */
export const ESTIMATED_DETOUR_FACTOR = 1.3;

/** Suggest walking only when origin → destination straight-line distance is below this. */
export const WALK_ONLY_THRESHOLD_M = 1000;

/** Service area; the check itself lives in src/lib/validation (M4). */
export const SERVICE_AREA_BBOX = { minLat: 22.4, maxLat: 22.75, minLon: 88.2, maxLon: 88.55 } as const;

/** Journey Preview playback: seconds per km, kept within these bounds (SPEC §8, owner 2026-12-12). */
export const PREVIEW_S_PER_KM = 1.5;
export const PREVIEW_MIN_S = 6;
export const PREVIEW_MAX_S = 20;

/** A Station farther than this from its Line's geometry is not sliced: straight segments instead (SPEC §8, owner 2026-12-12). */
export const SLICE_SNAP_M = 50;

/** 3D views fall back to 2D after this long below this frame rate (SPEC TD10). */
export const MIN_3D_FPS = 30;
export const SLOW_3D_AFTER_MS = 2000;
/** Avatar sprite gives way to the Pin Fallback below this (SPEC AV8), measured over the same 2 s: AV8 names no window (Q47). */
export const MIN_SPRITE_FPS = 20;

/** 3D Metro View (SPEC §8): Station Models and entrance connectors from this zoom. */
export const VIEW_3D_MIN_ZOOM = 15;
export const VIEW_3D_PITCH = { default: 50, min: 45, max: 60 };
