// The avatar, built in code (Q44). Metres; x right, y forward, z up; origin between the feet. One merged mesh: one draw call.
import { BoxGeometry, CylinderGeometry, SphereGeometry, type BufferGeometry } from "three";
import type { AvatarConfig } from "@/lib/avatar/config";
import { merge, paint } from "../three-d/meshes";

// DESIGN §5
export const SKIN_HEX: Record<AvatarConfig["skinTone"], string> = { "tone-1": "#F5D7C0", "tone-2": "#E2B392", "tone-3": "#C68E6A", "tone-4": "#A16C4A", "tone-5": "#784A31", "tone-6": "#4F2F20" };
export const HAIR_HEX: Record<AvatarConfig["hair"]["colour"], string> = { black: "#1A1614", "dark-brown": "#3F2A1D", brown: "#7A4E2D", grey: "#A7A7A7" };
export const OUTFIT_HEX: Record<AvatarConfig["outfitColour"], string> = { teal: "#019D9A", blue: "#7486DC", red: "#A43B40", orange: "#CE771F", mustard: "#926920", violet: "#8D39B2", pink: "#F94293", grey: "#6C6C6C" };

// Not choices, so not in DESIGN's presets.
const TROUSERS = "#2B2F36";
const EYES = "#1A1614";
const BAG = "#6B4A2F";
const UMBRELLA = "#2F5D50"; // Monsoon Green

const BODY: Record<AvatarConfig["bodyShape"], { width: number; height: number }> = {
  narrow: { width: 0.82, height: 1 },
  medium: { width: 1, height: 1 },
  broad: { width: 1.28, height: 1 },
  tall: { width: 0.95, height: 1.12 },
};

type At = [number, number, number];
const box = (hex: string, size: At, [x, y, z]: At) => paint(new BoxGeometry(...size).translate(x, y, z), hex);
/** Upright, centred on `at`. */
const tube = (hex: string, top: number, bottom: number, height: number, [x, y, z]: At, sides = 10) =>
  paint(new CylinderGeometry(top, bottom, height, sides).rotateX(Math.PI / 2).translate(x, y, z), hex);
const ball = (hex: string, radius: number, [x, y, z]: At) => paint(new SphereGeometry(radius, 12, 8).translate(x, y, z), hex);

const HEAD = 0.15;
const HEAD_Z = 1.6; // centre of the head at height 1

function hair(style: AvatarConfig["hair"]["style"], hex: string, z: number): BufferGeometry[] {
  // the top half of a slightly larger ball, tipped back so the face stays clear
  const cap = paint(new SphereGeometry(HEAD + 0.015, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2 + 0.35).translate(0, 0, z), hex);
  const back = (drop: number) => box(hex, [0.27, 0.07, drop], [0, -0.13, z + 0.02 - drop / 2]);
  if (style === "shoulder") return [cap, back(0.24)];
  if (style === "long") return [cap, back(0.48)];
  if (style === "bun") return [cap, ball(hex, 0.085, [0, -0.16, z + 0.08])];
  return [cap];
}

export function avatarMesh(config: AvatarConfig): BufferGeometry {
  const { width: w, height: h } = BODY[config.bodyShape];
  const skin = SKIN_HEX[config.skinTone];
  const outfit = OUTFIT_HEX[config.outfitColour];
  const headZ = HEAD_Z * h;
  const hand = 0.29 * w;
  const parts = [-1, 1].flatMap((side) => [
    tube(TROUSERS, 0.085 * w, 0.075 * w, 0.8 * h, [side * 0.1 * w, 0, 0.4 * h]),
    tube(outfit, 0.055 * w, 0.05 * w, 0.52 * h, [side * hand, 0, 1.13 * h]),
    ball(skin, 0.055, [side * hand, 0, 0.84 * h]),
    ball(EYES, 0.022, [side * 0.055, HEAD - 0.01, headZ + 0.01]),
  ]);
  parts.push(
    tube(outfit, 0.23 * w, 0.19 * w, 0.64 * h, [0, 0, 1.1 * h]),
    tube(skin, 0.06, 0.06, 0.08, [0, 0, 1.45 * h]),
    ball(skin, HEAD, [0, 0, headZ]),
    ...hair(config.hair.style, HAIR_HEX[config.hair.colour], headZ),
  );
  if (config.accessory === "bag") parts.push(box(BAG, [0.14, 0.24, 0.26], [hand + 0.07, 0, 0.72 * h]));
  if (config.accessory === "umbrella") {
    const top = headZ + 0.45;
    const grip = 0.84 * h;
    parts.push(tube(EYES, 0.012, 0.012, top - grip, [hand, 0.04, (top + grip) / 2], 6), tube(UMBRELLA, 0.02, 0.5, 0.18, [hand, 0.04, top], 8));
  }
  return merge(...parts);
}
