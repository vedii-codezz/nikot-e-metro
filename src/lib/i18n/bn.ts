import type { en } from "./en";

// Every user-facing string, Bengali. The type keeps it in step with en.ts.
export const bn: typeof en = {
  app: { name: "নিকটে মেট্রো" },
  units: { m: "মি", km: "কিমি", min: "মিনিট" },
  direction: { towards: (stationName) => `${stationName} অভিমুখে` },
};
