import { describe, expect, it } from "vitest";
import { describeProvider, providerFromEnv } from "./provider-config";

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

describe("describeProvider", () => {
  it("tolerates a pasted trailing space and upper case", () => {
    expect(providerFromEnv({ WALK_PROVIDER: " OSRM ", WALK_PROVIDER_URL: ` ${url} ` })).toEqual({ baseUrl: url });
  });
  it("says why routing is off, so the function log shows the cause", () => {
    expect(describeProvider({}).reason).toBe("off: WALK_PROVIDER is not set");
    expect(describeProvider({ WALK_PROVIDER: "none" }).reason).toBe("off: WALK_PROVIDER is not osrm");
    expect(describeProvider({ WALK_PROVIDER: "osrm" }).reason).toBe("off: WALK_PROVIDER_URL is not set");
    expect(describeProvider({ WALK_PROVIDER: "osrm", WALK_PROVIDER_URL: "ftp://x" }).reason).toBe("off: WALK_PROVIDER_URL is not http(s)");
    expect(describeProvider({ WALK_PROVIDER: "osrm", WALK_PROVIDER_URL: "nope" }).reason).toBe("off: WALK_PROVIDER_URL is not a valid URL");
    expect(describeProvider({ WALK_PROVIDER: "osrm", WALK_PROVIDER_URL: url }).reason).toBe("on: osrm");
  });
});

describe("reasons hold no secret", () => {
  it("never include the configured URL", () => {
    for (const env of [{ WALK_PROVIDER: "osrm", WALK_PROVIDER_URL: "ftp://secret.example/x" }, { WALK_PROVIDER: "osrm", WALK_PROVIDER_URL: "nope secret" }])
      expect(describeProvider(env).reason).not.toContain("secret");
  });
});
