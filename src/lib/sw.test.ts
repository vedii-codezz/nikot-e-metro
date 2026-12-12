import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Runs the real public/sw.js against a fake cache and network.
const ORIGIN = "https://app.test";
const abs = (r: string | { url: string }) => new URL(typeof r === "string" ? r : r.url, ORIGIN).href;

function load() {
  const timers: [() => void, number][] = [];
  const delays: number[] = []; // every time limit the worker asked for
  const net = { online: true, hang: false, now: 1_000_000, html: '<link href="/_next/static/a.css"><script src="/_next/static/b.js"></script>' };
  const stores = new Map<string, Map<string, Response>>([["nikot-old", new Map()]]);
  const open = async (name: string) => {
    const s = stores.get(name) ?? stores.set(name, new Map()).get(name)!;
    return {
      put: async (r: string | { url: string }, res: Response) => void s.set(abs(r), res),
      match: async (r: string | { url: string }) => s.get(abs(r))?.clone(),
      keys: async () => [...s.keys()].map((url) => ({ url })),
      delete: async (r: { url: string }) => s.delete(abs(r)),
    };
  };
  const caches = { open, keys: async () => [...stores.keys()], delete: async (n: string) => stores.delete(n) };
  const on: Record<string, (e: unknown) => void> = {};
  const self = { location: new URL(`${ORIGIN}/sw.js`), addEventListener: (type: string, f: (e: unknown) => void) => (on[type] = f), skipWaiting: () => {}, clients: { claim: async () => {} } };
  const fetch = async (r: string | { url: string }) => {
    if (net.hang) return new Promise<Response>(() => {});
    if (!net.online) throw new TypeError("offline");
    return new Response(`${abs(r)}\n${net.html}`);
  };
  new Function("self", "caches", "fetch", "setTimeout", "Date", readFileSync("public/sw.js", "utf8"))(self, caches, fetch, (f: () => void, ms: number) => (timers.push([f, ms]), delays.push(ms)), { now: () => net.now });

  const lifecycle = async (type: string, extra = {}) => {
    let done: Promise<unknown> = Promise.resolve();
    on[type]({ ...extra, waitUntil: (p: Promise<unknown>) => (done = p) });
    await done;
  };
  /** Returns the response the worker chose, or undefined when it left the request to the browser. */
  const request = async (path: string, { method = "GET", mode = "cors", origin = ORIGIN } = {}) => {
    let answer: Promise<Response> | undefined;
    on.fetch({ request: { url: origin + path, method, mode }, respondWith: (p: Promise<Response>) => (answer = p), waitUntil: () => {} });
    if (net.hang) {
      await new Promise((r) => setTimeout(r)); // let the worker start waiting
      // each time limit runs out in turn
      for (let i = 0; i < 3; i++) {
        timers.splice(0).forEach(([f]) => f());
        await new Promise((r) => setTimeout(r));
      }
    }
    const res = await answer;
    await new Promise((r) => setTimeout(r)); // let a background put finish
    return res;
  };
  const cached = () => [...stores.values()].flatMap((s) => [...s.keys()]).map((u) => u.replace(ORIGIN, "")).sort();
  return { net, stores, request, lifecycle, cached, delays };
}

describe("service worker", () => {
  it("precaches the app shell, its assets and the network data, and drops old caches", async () => {
    const sw = load();
    await sw.lifecycle("install");
    await sw.lifecycle("activate");
    expect(sw.cached()).toEqual(["/", "/_next/static/a.css", "/_next/static/b.js", "/about", "/api/network", "/api/network?include=all", "/map", "/offline", "/privacy"]);
    expect([...sw.stores.keys()]).toEqual(["nikot-v1"]);
  });

  it.each([
    ["POST journey", "/api/journey", { method: "POST" }],
    ["POST walk", "/api/walk", { method: "POST" }],
    ["POST nearest", "/api/stations/nearest", { method: "POST" }],
    ["search", "/api/search?q=park&lang=en", {}],
    ["station details API", "/api/stations/a", {}],
    ["another site", "/styles/liberty", { origin: "https://tiles.openfreemap.org" }],
  ])("leaves %s to the browser and stores nothing", async (_name, path, init) => {
    const sw = load();
    expect(await sw.request(path, init)).toBeUndefined();
    expect(sw.cached()).toEqual([]);
  });

  it.each(["/journey?from=me&to=x", "/nearest?from=me", "/?from=station:a", "/journey", "/nearest"])("never stores the page %s, and shows the offline page without a connection", async (path) => {
    const sw = load();
    await sw.lifecycle("install");
    const before = sw.cached();
    expect((await sw.request(path, { mode: "navigate" }))?.ok).toBe(true);
    expect(sw.cached()).toEqual(before);
    sw.net.online = false;
    expect(await (await sw.request(path, { mode: "navigate" }))!.text()).toContain(`${ORIGIN}/offline`);
  });

  it.each(["/api/network", "/api/network?include=all", "/map", "/stations/a"])("stores %s and serves it offline, fresh whenever online", async (path) => {
    const sw = load();
    const mode = path.startsWith("/api") ? "cors" : "navigate";
    await sw.request(path, { mode });
    expect(sw.cached()).toContain(path);
    sw.net.html = "newer";
    expect(await (await sw.request(path, { mode }))!.text()).toContain("newer");
    sw.net.online = false;
    expect(await (await sw.request(path, { mode }))!.text()).toContain("newer");
  });

  it.each(["/api/network", "/api/network?include=all", "/map", "/maplibre/maplibre-gl-worker.mjs"])("serves the saved %s when the network is up but never answers", async (path) => {
    const sw = load();
    const mode = path === "/map" ? "navigate" : "cors";
    await sw.request(path, { mode });
    sw.net.hang = true;
    expect(await (await sw.request(path, { mode }))!.text()).toContain(path);
  });

  it("passes an in-app navigation request through, storing nothing", async () => {
    const sw = load();
    expect((await sw.request("/journey?_rsc=1"))?.ok).toBe(true);
    expect(sw.cached()).toEqual([]);
  });

  it("fails an in-app navigation request that never answers, so Next loads the page instead", async () => {
    const sw = load();
    sw.net.hang = true;
    expect((await sw.request("/map?_rsc=1"))?.type).toBe("error");
  });

  it.each(["/journey?from=me&to=x", "/nearest?from=me", "/stations/never-seen"])("shows the offline page when %s never answers", async (path) => {
    const sw = load();
    await sw.lifecycle("install");
    sw.net.hang = true;
    expect(await (await sw.request(path, { mode: "navigate" }))!.text()).toContain(`${ORIGIN}/offline`);
  });

  describe("after a stalled in-app navigation", () => {
    const stalled = async () => {
      const sw = load();
      await sw.lifecycle("install");
      sw.net.hang = true;
      await sw.request("/map?_rsc=1");
      sw.delays.length = 0;
      return sw;
    };

    it("serves saved pages and data at once", async () => {
      const sw = await stalled();
      for (const [path, mode] of [["/map", "navigate"], ["/api/network?include=all", "cors"]]) expect((await sw.request(path, { mode }))?.ok).toBe(true);
      expect(sw.delays).toEqual([0, 0]);
    });

    it("gives a page it does not have only 3 s", async () => {
      const sw = await stalled();
      expect(await (await sw.request("/nearest?from=me", { mode: "navigate" }))!.text()).toContain(`${ORIGIN}/offline`);
      expect(sw.delays).toEqual([3000]);
    });

    it.each([["a request succeeds", (sw: ReturnType<typeof load>) => sw.request("/about?_rsc=2")], ["30 s pass", async (sw: ReturnType<typeof load>) => void (sw.net.now += 30_000)]])("goes back to the normal limits once %s", async (_name, recover) => {
      const sw = await stalled();
      sw.net.hang = false;
      await recover(sw);
      sw.net.hang = true;
      sw.delays.length = 0;
      await sw.request("/nearest?from=me", { mode: "navigate" });
      expect(sw.delays).toEqual([8000]);
    });
  });

  it("serves a hashed asset from the cache without asking again", async () => {
    const sw = load();
    await sw.request("/_next/static/c.js");
    sw.net.online = false;
    expect((await sw.request("/_next/static/c.js"))?.ok).toBe(true);
  });

  it("caches the already-loaded assets the page reports, and nothing else from that list", async () => {
    const sw = load();
    await sw.lifecycle("message", { data: { type: "cache-assets", urls: [`${ORIGIN}/_next/static/map.js`, `${ORIGIN}/maplibre/worker.mjs`, `${ORIGIN}/api/search?q=x`, "https://tiles.openfreemap.org/1.pbf"] } });
    expect(sw.cached()).toEqual(["/_next/static/map.js", "/maplibre/worker.mjs"]);
  });
});
