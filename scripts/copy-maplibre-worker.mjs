// MapLibre 6 runs its tile worker as an ES module that imports a sibling file by relative URL. Next hashes bundled assets, so that
// import 404s and the map stays blank. Serving the two files unhashed from /public/maplibre fixes it (see setWorkerUrl in network-map.tsx).
import { copyFileSync, mkdirSync } from "node:fs";

const from = "node_modules/maplibre-gl/dist";
mkdirSync("public/maplibre", { recursive: true });
for (const f of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) copyFileSync(`${from}/${f}`, `public/maplibre/${f}`);
