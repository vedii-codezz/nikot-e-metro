import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// src/lib/routing must stay pure (ARCHITECTURE §2): no framework, DB, I/O, env or clock.
const routingBannedImports = [
  { group: ["next", "next/*", "react", "react/*", "react-dom", "react-dom/*"], message: "src/lib/routing is pure: no framework imports." },
  { group: ["drizzle-orm", "drizzle-orm/*", "@neondatabase/*"], message: "src/lib/routing is pure: no database imports." },
  { group: ["node:*", "fs", "fs/*", "path", "http", "https"], message: "src/lib/routing is pure: no I/O." },
  { regex: "^@/(?!lib/routing(/|$))", message: "src/lib/routing may only import from itself." },
];
const routingPurity = (escapeUp) => ({
  "no-restricted-imports": ["error", {
    patterns: [...routingBannedImports, { group: [escapeUp], message: "src/lib/routing may only import from itself." }],
  }],
  "no-restricted-globals": ["error",
    { name: "fetch", message: "src/lib/routing is pure: no network." },
    { name: "process", message: "src/lib/routing is pure: no env access." },
  ],
  "no-restricted-syntax": ["error",
    { selector: "MemberExpression[object.name='Date'][property.name='now']", message: "src/lib/routing is pure: pass time in as an argument." },
    { selector: "NewExpression[callee.name='Date']", message: "src/lib/routing is pure: pass time in as an argument." },
  ],
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Top-level routing files: "../" already leaves the folder.
  { files: ["src/lib/routing/*.ts"], rules: routingPurity("../*") },
  // One folder deeper (e.g. fixtures/): "../../" leaves the folder.
  // shortcut: two-level-deep routing folders would get false positives on "../../"; add a third block if ever needed.
  { files: ["src/lib/routing/*/**/*.ts"], rules: routingPurity("../../*") },
  // Preview logic stays testable without a renderer (ARCHITECTURE §2).
  { files: ["src/lib/three-d/**/*.ts"], rules: { "no-restricted-imports": ["error", { patterns: [{ group: ["three", "three/*", "react", "react/*", "maplibre-gl"], message: "src/lib/three-d holds plain logic: no three, React or MapLibre." }] }] } },
  // Override default ignores of eslint-config-next.
  globalIgnores(["public/maplibre/**", 
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
