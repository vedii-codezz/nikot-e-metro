// Building blocks for the procedural 3D Metro View meshes (no model files). Metres; x east, y north, z up; origin on the ground.
import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, type BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function paint(g: BufferGeometry, hex: string) {
  g.deleteAttribute("uv"); // untextured
  const colour = new Color(hex);
  const colours = new Float32Array(g.getAttribute("position").count * 3);
  for (let i = 0; i < colours.length; i += 3) colour.toArray(colours, i);
  return g.setAttribute("color", new BufferAttribute(colours, 3));
}

/** A box `sx` × `sy` × `sz` centred on (x, y), with its underside at height `z`. */
export const box = (hex: string, [sx, sy, sz]: [number, number, number], [x, y, z]: [number, number, number]) =>
  paint(new BoxGeometry(sx, sy, sz).translate(x, y, z + sz / 2), hex);

// Draw these with `flatShading: true`, or the roof prisms shade as if rounded.

/** A pitched roof: a triangular prism running north-south, eaves at height `z`. */
export const roof = (hex: string, width: number, height: number, length: number, z: number) =>
  paint(new CylinderGeometry(1, 1, length, 3).scale(width / Math.sqrt(3), 1, height / 1.5).translate(0, 0, z + height / 3), hex);

/** One geometry per detail level, so a level is one draw call however many Stations are instanced. */
export function merge(...parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("Mesh parts do not share the same attributes");
  parts.forEach((p) => p.dispose());
  return merged;
}
