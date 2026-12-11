import type { Provider } from "./get-walking-leg";

export type ProviderStatus = { provider: Provider | null; reason: string };

/** Only `osrm` with an http(s) URL turns routed walking on; anything else (including unset) means estimated only.
 *  Values are trimmed and the provider name is case-insensitive: a pasted trailing space or "OSRM" silently turned routing off in Production. */
export function describeProvider(env: Record<string, string | undefined>): ProviderStatus {
  const name = env.WALK_PROVIDER?.trim().toLowerCase();
  const url = env.WALK_PROVIDER_URL?.trim();
  if (!name) return { provider: null, reason: "off: WALK_PROVIDER is not set" };
  if (name !== "osrm") return { provider: null, reason: "off: WALK_PROVIDER is not osrm" };
  if (!url) return { provider: null, reason: "off: WALK_PROVIDER_URL is not set" };
  try {
    return /^https?:$/.test(new URL(url).protocol) ? { provider: { baseUrl: url }, reason: "on: osrm" } : { provider: null, reason: "off: WALK_PROVIDER_URL is not http(s)" };
  } catch {
    return { provider: null, reason: "off: WALK_PROVIDER_URL is not a valid URL" };
  }
}

export const providerFromEnv = (env: Record<string, string | undefined>): Provider | null => describeProvider(env).provider;
