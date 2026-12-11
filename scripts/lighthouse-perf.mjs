// Performance check on the reference profile (SPEC §8): mobile, 4x CPU slowdown, DevTools "Fast 4G" network preset
// (9 Mbps down, 1.5 Mbps up, 60 ms RTT). Target: LCP < 2 s (SPEC §7 "< 2 s on 4G").
// Usage: node scripts/lighthouse-perf.mjs http://localhost:3000 [runs]   (run against `next start`, never `next dev`)
// Run the server with WALK_PROVIDER=none so this does not call FOSSGIS.
import { launch } from "chrome-launcher";
import lighthouse from "lighthouse";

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
    if (lcp >= TARGET_LCP_MS) failed = true;
    console.log(`${name.padEnd(8)} score ${Math.round(median(m.perf))}  FCP ${Math.round(median(m.fcp))} ms  LCP ${Math.round(lcp)} ms  TBT ${Math.round(median(m.tbt))} ms  CLS ${median(m.cls).toFixed(3)}  ${lcp < TARGET_LCP_MS ? "ok" : "OVER 2 s"}`);
  }
} finally {
  await chrome.kill();
}
process.exit(failed ? 1 : 0);
