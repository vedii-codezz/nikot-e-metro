import { Matrix4, OrthographicCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { mercator, mercatorPerMetre } from "../../lib/three-d/mercator";
import { createThreeDLayer, levelForZoom } from "./three-d-layer";

// A straight-down view, 200 m square, over one point, expressed as a MapLibre matrix (mercator -> clip).
function topDown(lon: number, lat: number) {
  const origin = mercator(88.36, 22.57);
  const unit = mercatorPerMetre(22.57);
  const p = mercator(lon, lat);
  const [east, north] = [(p.x - origin.x) / unit, (origin.y - p.y) / unit];
  const camera = new OrthographicCamera(-100, 100, 100, -100, 1, 1000);
  camera.position.set(east, north, 500);
  camera.updateMatrixWorld();
  const sceneToMercator = new Matrix4().makeTranslation(origin.x, origin.y, 0).scale(new Vector3(unit, -unit, unit));
  return camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).multiply(sceneToMercator.invert()).elements;
}

const stations = [
  { id: "stn-a", lon: 88.36, lat: 22.5, interchange: false },
  { id: "stn-b", lon: 88.36, lat: 22.501, interchange: true }, // about 110 m north of A
];

function setup(zoom: number) {
  const map = { getZoom: () => zoom, getCanvas: () => ({ clientWidth: 200, clientHeight: 200 }) };
  const three = createThreeDLayer(map as never, "light", stations);
  three.layer.render({} as never, { defaultProjectionData: { mainMatrix: topDown(88.36, 22.5) } } as never);
  return three;
}

describe("three-d-layer", () => {
  it("shows no models below zoom 15 and more detail closer in", () => {
    expect([14.9, 15, 16, 17].map(levelForZoom)).toEqual([null, 2, 1, 0]);
  });

  it("picks the Station Model under the pointer, north being up", () => {
    const { pick } = setup(16);
    expect(pick({ x: 100, y: 100 })).toBe("stn-a");
    expect(pick({ x: 100, y: 0 })).toBe("stn-b"); // 100 m north: B's footprint reaches it
    expect(pick({ x: 100, y: 200 })).toBeNull(); // 100 m south: nothing there
    expect(pick({ x: 180, y: 100 })).toBeNull();
  });

  it("picks nothing while the models are hidden", () => {
    expect(setup(12).pick({ x: 100, y: 100 })).toBeNull();
  });
});
