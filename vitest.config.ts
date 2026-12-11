import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Same "@/" alias as tsconfig, so route handlers, components and their tests import alike.
// Component tests opt into the DOM with `// @vitest-environment jsdom`; the setup file unmounts them after each test.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { setupFiles: ["./src/test/setup.ts"] },
});
