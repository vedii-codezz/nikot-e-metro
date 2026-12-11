// Every user-facing string, English. bn.ts must have the same keys (enforced by its type and by i18n.test.ts).
export const en = {
  app: { name: "Nikot-e-Metro" },
  units: { m: "m", km: "km", min: "min" },
  direction: { towards: (stationName: string) => `towards ${stationName}` },
};
