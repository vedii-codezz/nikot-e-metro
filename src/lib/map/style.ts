// Map style URLs (DESIGN §6). OpenFreeMap needs no key; env values let a MapTiler style replace them.
export type Scheme = "light" | "dark";
export const DEFAULT_STYLES: Record<Scheme, string> = {
  light: "https://tiles.openfreemap.org/styles/liberty",
  dark: "https://tiles.openfreemap.org/styles/dark",
};

/** Used with no connection: a plain background, so the saved network still draws. */
export const blankStyle = (scheme: Scheme) => ({
  version: 8 as const,
  sources: {},
  layers: [{ id: "background", type: "background" as const, paint: { "background-color": scheme === "dark" ? "#1c2621" : "#ffffff" } }],
});

/** `env` is passed in (not read here) because Next only inlines `process.env.NEXT_PUBLIC_*` at literal use sites. */
export function mapStyleUrl(scheme: Scheme, env: { NEXT_PUBLIC_MAP_STYLE_LIGHT_URL?: string; NEXT_PUBLIC_MAP_STYLE_DARK_URL?: string }): string {
  const value = scheme === "light" ? env.NEXT_PUBLIC_MAP_STYLE_LIGHT_URL : env.NEXT_PUBLIC_MAP_STYLE_DARK_URL;
  return value && /^https?:\/\//.test(value) ? value : DEFAULT_STYLES[scheme];
}
