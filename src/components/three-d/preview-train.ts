// Preview Train (SPEC TD7): a stylised three-coach train that only ever follows the Journey Preview, never a real train.
// Built facing north (+y). The Line colour comes from the data: white vertices take it, dark ones shade it (windows).
import { MeshLambertMaterial } from "three";
import { box, merge } from "./meshes";

const BODY = "#ffffff";
const WINDOW = "#162019";
const COACHES = [-19, 0, 19]; // centres along the track

export function previewTrain(colorHex: string) {
  const bodies = () => COACHES.map((y) => box(BODY, [9, 18, 7], [0, y, 1]));
  const under = (length: number) => box(WINDOW, [7, length, 1], [0, 0, 0]);
  return {
    levels: [
      merge(under(54), ...bodies(), ...COACHES.map((y) => box(WINDOW, [9.2, 14, 2.5], [0, y, 4])), box(BODY, [7, 3, 5], [0, 29.5, 1]), box(WINDOW, [6, 0.4, 2.5], [0, 31, 3])),
      merge(under(54), ...bodies()),
      merge(box(BODY, [9, 56, 8], [0, 0, 0])),
    ],
    material: new MeshLambertMaterial({ color: colorHex, vertexColors: true }),
  };
}
