// Accessibility-only Lighthouse gate (TASKS M6): the main screens (Home, Nearest, Journey, Station Details, Map), EN and BN, score must be >= 95.
// Usage: node scripts/a11y-lighthouse.mjs http://localhost:3000   (server must be running and read the real DB)
// Uses real Stations from /api/network, so no station data is written here. Run the server with WALK_PROVIDER=none: this must not call FOSSGIS.
import { launch } from "chrome-launcher";
import lighthouse from "lighthouse";

const base = process.argv[2] ?? "http://localhost:3000";
const TARGET = 95;
const place = (kind, s) => `${kind}:${s.id}|${s.nameEn}|${s.nameBn}|${s.lat}|${s.lon}`;

const net = await (await fetch(`${base}/api/network`)).json();
const stations = net.features.filter((f) => f.properties.kind === "station").map((f) => ({ ...f.properties, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }));
const lineId = stations[0].lineIds[0];
const [a, b] = stations.filter((s) => s.lineIds.includes(lineId));
const q = (o) => new URLSearchParams(o).toString();
const screens = {
  home: "/",
  nearest: `/nearest?${q({ from: place("station", a) })}`,
  journey: `/journey?${q({ from: place("station", a), to: place("station", b) })}`,
  station: `/stations/${encodeURIComponent(a.id)}`,
  map: "/map",
};

const chrome = await launch({ chromePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", chromeFlags: ["--headless=new", "--no-sandbox"] });
let failed = false;
try {
  for (const lang of ["en", "bn"]) {
    for (const [name, path] of Object.entries(screens)) {
      const r = await lighthouse(`${base}${path}`, { port: chrome.port, onlyCategories: ["accessibility"], output: "json", extraHeaders: { Cookie: `lang=${lang}` } });
      const score = Math.round(r.lhr.categories.accessibility.score * 100);
      console.log(`${lang} ${name.padEnd(8)} ${score}`);
      if (score < TARGET) {
        failed = true;
        for (const au of Object.values(r.lhr.audits)) if (au.score !== null && au.score < 1 && au.details?.items?.length) console.log(`  - ${au.id}: ${au.details.items.slice(0, 3).map((i) => i.node?.snippet ?? "").join(" | ")}`);
      }
    }
  }
} finally {
  await chrome.kill();
}
process.exit(failed ? 1 : 0);
