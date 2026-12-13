// Generic Station Model and Interchange Model (SPEC TD2, TD3): stylised, the same everywhere, never a real station's layout.
// Each returns detail levels, nearest first, for InstancedMesh + LOD.
import type { BufferGeometry } from "three";
import { box, merge, roof } from "./meshes";

export type Scheme = "light" | "dark";
// Monsoon Green tokens (DESIGN §2): base = muted, wall = surface/text, roof = primary, trim = text/bg.
const PALETTE = {
  light: { base: "#5b6b62", wall: "#ffffff", roof: "#2f5d50", trim: "#162019", ring: "#162019" },
  dark: { base: "#a8b5ae", wall: "#e6ece8", roof: "#6fb3a0", trim: "#101714", ring: "#e6ece8" },
};

export function stationModel(scheme: Scheme): BufferGeometry[] {
  const c = PALETTE[scheme];
  const hall = () => [box(c.base, [20, 36, 1.5], [0, 0, 0]), box(c.wall, [16, 30, 8], [0, 0, 1.5]), roof(c.roof, 18, 5, 32, 9.5)];
  return [
    merge(...hall(), box(c.trim, [16.4, 26, 2.5], [0, 0, 4.5]), box(c.trim, [6, 0.4, 5], [0, -15, 1.5]), box(c.roof, [10, 4, 0.8], [0, -17, 6.5])),
    merge(...hall()),
    merge(box(c.roof, [18, 32, 11], [0, 0, 0])),
  ];
}

/** A band in a Line's colour (DESIGN §6): 1 m high, just outside the walls. White, so the instance colour shows as it is. */
export function bandModel(interchange: boolean): BufferGeometry[] {
  const ring = (w: number, d: number) => box("#ffffff", [w, d, 1], [0, 0, 0]);
  return interchange
    ? [merge(ring(14.8, 36.8), ring(36.8, 14.8)), merge(ring(14.8, 36.8), ring(36.8, 14.8)), merge(ring(36.8, 36.8))]
    : [merge(ring(16.8, 30.8)), merge(ring(16.8, 30.8)), merge(ring(18.8, 32.8))];
}

/** Two crossing halls under a taller centre: reads as "Lines meet here" from any side. */
export function interchangeModel(scheme: Scheme): BufferGeometry[] {
  const c = PALETTE[scheme];
  const halls = () => [
    box(c.base, [40, 40, 1.5], [0, 0, 0]),
    box(c.wall, [14, 36, 8], [0, 0, 1.5]),
    box(c.wall, [36, 14, 8], [0, 0, 1.5]),
    box(c.roof, [16, 16, 7], [0, 0, 9.5]),
  ];
  // A square ring in the text colour (DESIGN §6), above the Line bands.
  const ring = (side: number, z: number) =>
    [-1, 1].flatMap((end) => [box(c.ring, [side + 0.8, 0.8, 1], [0, (end * side) / 2, z]), box(c.ring, [0.8, side - 0.8, 1], [(end * side) / 2, 0, z])]);
  return [
    merge(...halls(), roof(c.roof, 14, 4, 37, 9.5), box(c.trim, [14.4, 30, 2.5], [0, 0, 4.5]), box(c.trim, [30, 14.4, 2.5], [0, 0, 4.5]), box(c.wall, [8, 8, 2], [0, 0, 16.5]), ...ring(16.8, 13)),
    merge(...halls(), ...ring(16.8, 13)),
    merge(box(c.roof, [36, 36, 12], [0, 0, 0]), ...ring(30, 11.5)),
  ];
}
