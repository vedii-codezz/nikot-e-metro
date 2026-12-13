// Web Mercator in MapLibre's 0..1 units, so the 3D layer needs no maplibre import (it would be bundled into the 3D chunk).
const EARTH_CIRCUMFERENCE_M = 2 * Math.PI * 6371008.8; // MapLibre's earth radius
const RAD = Math.PI / 180;

/** x grows east, y grows south. */
export const mercator = (lon: number, lat: number) => ({
  x: (180 + lon) / 360,
  y: (180 - Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / RAD) / 360,
});

export const mercatorPerMetre = (lat: number) => 1 / (EARTH_CIRCUMFERENCE_M * Math.cos(lat * RAD));
