import { describe, expect, it } from "vitest";
import { providerFromEnv } from "./provider-config";

const url = "https://router.test/routed-foot";

describe("providerFromEnv", () => {
  it("uses OSRM when WALK_PROVIDER=osrm and a URL is set", () => {
    expect(providerFromEnv({ WALK_PROVIDER: "osrm", WALK_PROVIDER_URL: url })).toEqual({ baseUrl: url });
  });
  it("is off (estimated only) for none, unset, unsupported providers, a missing URL, or a malformed one", () => {
    for (const env of [
      { WALK_PROVIDER: "none", WALK_PROVIDER_URL: url },
      { WALK_PROVIDER_URL: url },
      { WALK_PROVIDER: "valhalla", WALK_PROVIDER_URL: url }, // later (ARCHITECTURE §4)
      { WALK_PROVIDER: "osrm" },
      { WALK_PROVIDER: "osrm", WALK_PROVIDER_URL: "not a url" },
      { WALK_PROVIDER: "osrm", WALK_PROVIDER_URL: "ftp://x" },
    ])
      expect(providerFromEnv(env), JSON.stringify(env)).toBeNull();
  });
});
