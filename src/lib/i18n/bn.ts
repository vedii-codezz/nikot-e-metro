import type { en } from "./en";

// Every user-facing string, Bengali. The type keeps it in step with en.ts.
export const bn: typeof en = {
  direction: { towards: (stationName) => `${stationName} অভিমুখে` },
};
