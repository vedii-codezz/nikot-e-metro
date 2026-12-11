// Performance check on the reference profile (SPEC §8): mobile, 4x CPU slowdown, DevTools "Fast 4G" network preset
// (9 Mbps down, 1.5 Mbps up, 60 ms RTT). Target: LCP and "content on screen" both < 2 s (SPEC §7 "< 2 s on 4G"). Headless Chrome renders WebGL in software, so TBT on map screens is pessimistic.
// Usage: node scripts/lighthouse-perf.mjs http://localhost:3000 [runs]   (run against `next start`, never `next dev`)
// Run the server with WALK_PROVIDER=none so this does not call FOSSGIS.
import { launch } from "chrome-launcher";
import lighthouse from "lighthouse";
import puppeteer from "puppeteer-core"; // comes with lighthouse

const base = process.argv[2] ?? "http://localhost:3000";
const runs = Number(process.argv[3] ?? 3);
const TARGET_LCP_MS = 2000;
const place = (s) => `station:${s.id}|${s.nameEn}|${s.nameBn}|${s.lat}|${s.lon}`;

const net = await (await fetch(`${base}/api/network`)).json();
const stations = net.features.filter((f) => f.properties.kind === "station").map((f) => ({ ...f.properties, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }));
const [a, b] = stations.filter((s) => s.lineIds.includes(stations[0].lineIds[0]));
const q = (o) => new URLSearchParams(o).toString();
const screens = {
  home: "/",
  nearest: `/nearest?${q({ from: place(a) })}`,
  journey: `/journey?${q({ from: place(a), to: place(b) })}`,
  station: `/stations/${encodeURIComponent(a.id)}`,
  map: "/map",
};
const settings = {
  formFactor: "mobile",
  screenEmulation: { mobile: true, width: 360, height: 800, deviceScaleFactor: 2, disabled: false },
  throttlingMethod: "simulate",
  throttling: { rttMs: 60, throughputKbps: 9000, uploadThroughputKbps: 1500, cpuSlowdownMultiplier: 4, requestLatencyMs: 0, downloadThroughputKbps: 0 },
};
// LCP only sees the page title for screens that fetch on the client, so also time "the real content is on screen":
// navigation start -> first element of the result (Stations list, Journey summary, Station name, map canvas).
const contentSelector = { home: "input", nearest: "ol li", journey: "[data-testid=summary]", station: "h1", map: "canvas" };
async function contentMs(browserURL, path, selector, runs) {
  const browser = await puppeteer.connect({ browserURL });
  const times = [];
  for (let i = 0; i < runs; i++) {
    const page = await browser.newPage();
    await page.emulateCPUThrottling(4);
    await page.emulateNetworkConditions({ download: (9000 * 1000) / 8, upload: (1500 * 1000) / 8, latency: 60 });
    await page.setViewport({ width: 360, height: 800, deviceScaleFactor: 2, isMobile: true });
    const t0 = Date.now();
    await page.goto(`${base}${path}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(selector, { timeout: 30000 });
    times.push(Date.now() - t0);
    await page.close();
  }
  await browser.disconnect();
  return times;
}
const median = (xs) => [...xs].sort((x, y) => x - y)[Math.floor(xs.length / 2)];

const chrome = await launch({ chromePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", chromeFlags: ["--headless=new", "--no-sandbox"] });
let failed = false;
try {
  for (const [name, path] of Object.entries(screens)) {
    const m = { fcp: [], lcp: [], tbt: [], cls: [], perf: [] };
    for (let i = 0; i < runs; i++) {
      const r = await lighthouse(`${base}${path}`, { port: chrome.port, onlyCategories: ["performance"], output: "json", ...settings });
      const au = r.lhr.audits;
      m.fcp.push(au["first-contentful-paint"].numericValue);
      m.lcp.push(au["largest-contentful-paint"].numericValue);
      m.tbt.push(au["total-blocking-time"].numericValue);
      m.cls.push(au["cumulative-layout-shift"].numericValue);
      m.perf.push(r.lhr.categories.performance.score * 100);
    }
    const lcp = median(m.lcp);
    const content = median(await contentMs(`http://localhost:${chrome.port}`, path, contentSelector[name], runs));
    if (lcp >= TARGET_LCP_MS || content >= TARGET_LCP_MS) failed = true;
    console.log(`${name.padEnd(8)} score ${Math.round(median(m.perf))}  FCP ${Math.round(median(m.fcp))} ms  LCP ${Math.round(lcp)} ms  TBT ${Math.round(median(m.tbt))} ms  CLS ${median(m.cls).toFixed(3)}  content ${content} ms  ${lcp < TARGET_LCP_MS && content < TARGET_LCP_MS ? "ok" : "OVER 2 s"}`);
  }
} finally {
  await chrome.kill();
}
process.exit(failed ? 1 : 0);
