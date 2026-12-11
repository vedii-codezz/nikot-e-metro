/** MapLibre needs WebGL; without it the list view is the way in (DESIGN §4: the map is never the only way). */
export function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}
