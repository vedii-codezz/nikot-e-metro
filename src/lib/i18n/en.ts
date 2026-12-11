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
  search: {
    results: (n: number) => (n === 1 ? "1 result" : `${n} results`),
    none: "No places found",
    failed: "Search is not working right now.",
    station: "Station",
    landmark: "Landmark",
    categories: {
      transport_hub: "Transport hub",
      hospital: "Hospital",
      college_university: "College or university",
      tourist_sight: "Tourist sight",
      mall_market: "Mall or market",
    } as Record<string, string>,
  },
  home: {
    from: "From",
    to: "To",
    myLocation: "My location",
    changeStart: "Change start",
    useMyLocation: "Use my location",
    placeholder: "Search a station or place",
    nearest: "Find nearest station",
    plan: "Plan journey",
    needDestination: "Choose where you are going to plan a journey.",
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
