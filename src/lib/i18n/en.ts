// Every user-facing string, English. bn.ts must have the same keys (enforced by its type and by i18n.test.ts).
export const en = {
  app: { name: "Nikot-e-Metro" },
  units: { m: "m", km: "km", min: "min" },
  direction: { towards: (stationName: string) => `towards ${stationName}` },
  labels: {
    routed: "Routed",
    estimated: "Estimated (straight line)",
    approximate: "Approximate",
  },
  states: {
    loading: "Loading…",
    retry: "Try again",
  },
  shell: {
    skipToContent: "Skip to content",
    mainNav: "Main",
    home: "Home",
    nearest: "Nearest",
  },
  footer: {
    contact: "Questions or problems? Contact us on GitHub",
    attribution: "Map data © OpenStreetMap contributors (ODbL). Line and station names follow Metro Railway Kolkata. Walking routes by FOSSGIS.",
  },
};
