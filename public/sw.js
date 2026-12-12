// Offline support (M9). An allowlist: the app shell and /api/network. Everything else goes to the network untouched and is never
// stored, so no response or address that carries a location or a chosen place (Nearest, Walk, Journey, search) ends up on disk.
const CACHE = "nikot-v1"; // bump when the rules below change: activate drops every other cache
const PAGES = ["/", "/map", "/about", "/privacy", "/offline"];
const DATA = ["/api/network", "/api/network?include=all"];
const WAIT_MS = 3000; // signal but no data: requests hang instead of failing, so the saved copy steps in
const GIVE_UP_MS = 8000; // nothing saved: stop waiting and fall back
const STALL_MEMORY_MS = 30_000; // after a time-out, saved copies are served at once and unsaved ones get less time
const STALLED_GIVE_UP_MS = 3000;
const MAX_ASSETS = 200; // shortcut: old deploys' chunks are dropped oldest first; a build-time precache list would be exact

const isAsset = (path) => path.startsWith("/_next/static/") || path.startsWith("/maplibre/");
const isData = (url) => url.pathname === "/api/network" && (url.search === "" || url.search === "?include=all");
const isPage = (url) => url.search === "" && (PAGES.includes(url.pathname) || /^\/stations\/[^/]+$/.test(url.pathname));
const absolute = (path) => new URL(path, self.location.origin).href;

async function save(key, response) {
  if (!response.ok || response.redirected) return;
  const cache = await caches.open(CACHE);
  await cache.put(key, response.clone());
  const assets = (await cache.keys()).filter((r) => new URL(r.url).pathname.startsWith("/_next/static/"));
  await Promise.all(assets.slice(0, -MAX_ASSETS).map((r) => cache.delete(r)));
}

const saved = async (key) => (await caches.open(CACHE)).match(key, { ignoreVary: true });

async function fetchAndSave(key) {
  const response = await fetchLive(key);
  await save(key, response);
  return response;
}

let stalledUntil = 0;
const stalled = () => Date.now() < stalledUntil;

const within = (promise, ms) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => {
        stalledUntil = Date.now() + STALL_MEMORY_MS;
        reject(new Error("timeout"));
      }, ms),
    ),
  ]);

async function fetchLive(request) {
  const response = await fetch(request);
  stalledUntil = 0; // the network answers again
  return response;
}

async function networkFirst(event, fallback) {
  const { request } = event;
  const network = fetchAndSave(request);
  event.waitUntil(network.catch(() => {})); // a late answer still refreshes the cache
  const giveUpMs = stalled() ? STALLED_GIVE_UP_MS : GIVE_UP_MS - WAIT_MS;
  const late = new Promise((resolve) => setTimeout(resolve, stalled() ? 0 : WAIT_MS)).then(() => saved(request));
  try {
    return (await Promise.race([network, late])) ?? (await (fallback ? within(network, giveUpMs) : network));
  } catch (error) {
    const hit = (await saved(request)) ?? (fallback && (await saved(absolute(fallback))));
    if (hit) return hit;
    throw error;
  }
}

const addAssets = (paths) => Promise.allSettled(paths.map(async (p) => (await saved(absolute(p))) ?? fetchAndSave(absolute(p))));

async function precache() {
  // Each on its own: a database outage must not stop the shell from being saved.
  await Promise.allSettled(DATA.map((path) => fetchAndSave(absolute(path))));
  await Promise.allSettled(
    PAGES.map(async (path) => {
      const response = await fetchAndSave(absolute(path));
      const html = await response.text();
      await addAssets([...new Set(html.match(/\/_next\/static\/[\w./~%-]+\.(?:js|css|woff2)/g))]);
    }),
  );
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(precache());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// What the first visit loaded before this worker was in control (the page sends the list).
self.addEventListener("message", (event) => {
  if (event.data?.type !== "cache-assets") return;
  const urls = event.data.urls.map((u) => new URL(u)).filter((u) => u.origin === self.location.origin && isAsset(u.pathname));
  event.waitUntil(addAssets(urls.map((u) => u.pathname + u.search)));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(saved(request).then((hit) => hit ?? fetchAndSave(request))); // hashed names never change
  } else if (isAsset(url.pathname) || isData(url)) {
    event.respondWith(networkFirst(event));
  } else if (url.searchParams.has("_rsc")) {
    // In-app navigation. When it fails, Next loads the page instead, which lands in the branch below.
    event.respondWith(within(fetchLive(request), GIVE_UP_MS).catch(() => Response.error()));
  } else if (request.mode === "navigate") {
    event.respondWith(isPage(url) ? networkFirst(event, "/offline") : within(fetchLive(request), stalled() ? STALLED_GIVE_UP_MS : GIVE_UP_MS).catch(async (error) => (await saved(absolute("/offline"))) ?? Promise.reject(error)));
  }
});
