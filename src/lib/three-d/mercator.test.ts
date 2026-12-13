import { expect, it } from "vitest";
import { mercator, mercatorPerMetre } from "./mercator";

// Expected values from MapLibre 6's MercatorCoordinate.fromLngLat([88.3, 22.5]).
it("matches MapLibre's MercatorCoordinate", () => {
  expect(mercator(88.3, 22.5).x).toBeCloseTo(0.7452777777777778, 12);
  expect(mercator(88.3, 22.5).y).toBeCloseTo(0.4358287716421815, 12);
  expect(mercatorPerMetre(22.5) / 2.7039370757209964e-8).toBeCloseTo(1, 9);
});
