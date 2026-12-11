import type { Provider } from "./get-walking-leg";

/** Only `osrm` with an http(s) URL turns routed walking on; anything else (including unset) means estimated only. */
export function providerFromEnv(env: Record<string, string | undefined>): Provider | null {
  if (env.WALK_PROVIDER !== "osrm" || !env.WALK_PROVIDER_URL) return null;
  try {
    return /^https?:$/.test(new URL(env.WALK_PROVIDER_URL).protocol) ? { baseUrl: env.WALK_PROVIDER_URL } : null;
  } catch {
    return null;
  }
}
