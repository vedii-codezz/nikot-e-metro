// @vitest-environment node
// The 3D Metro View's JS must stay under 250 KB gzipped (SPEC TD12). Builds it the way a browser would get it and weighs it.
import { gzipSync } from "node:zlib";
import { build } from "vite";
import { expect, it } from "vitest";

const BUDGET = 250_000;

// shortcut: the map layer does not exist yet, so the classes it will need are listed here; point the entry at
// three-d-layer.ts once that is written.
const HERE = import.meta.dirname;
const ID = `${HERE}/chunk-entry.virtual.js`; // exists only inside this build
const ENTRY = `
export * from "${HERE}/station-models.ts";
export * from "${HERE}/preview-train.ts";
export { WebGLRenderer, Scene, Camera, Matrix4, InstancedMesh, LOD, Raycaster, AmbientLight, DirectionalLight } from "three";
`;

it("keeps the 3D chunk under 250 KB gzipped", { timeout: 60_000 }, async () => {
  const result = await build({
    configFile: false,
    logLevel: "silent",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "entry", resolveId: (id) => (id === ID ? id : null), load: (id) => (id === ID ? ENTRY : null) }],
    build: { write: false, minify: true, lib: { entry: ID, formats: ["es"] } },
  });
  const chunks = [result].flat().flatMap((r) => ("output" in r ? r.output : [])).filter((o) => o.type === "chunk");
  const bytes = chunks.reduce((sum, c) => sum + gzipSync(c.code, { level: 9 }).length, 0);
  console.info(`3D chunk: ${bytes} bytes gzipped`);
  expect(bytes).toBeGreaterThan(50_000); // three really is in there: an empty build would also "fit"
  expect(bytes).toBeLessThan(BUDGET);
});
