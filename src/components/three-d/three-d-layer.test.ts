import { Color, InstancedMesh, Matrix4, OrthographicCamera, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import { mercator, mercatorPerMetre } from "../../lib/three-d/mercator";
import { createThreeDLayer, levelForZoom } from "./three-d-layer";

// Node has no WebGL: the renderer only records what it is asked to do.
const calls = vi.hoisted(() => [] as string[]);
vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: class {
    resetState = () => calls.push("resetState");
    clearDepth = () => calls.push("clearDepth");
    render = () => calls.push("render");
    dispose = () => {};
  },
}));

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
  { id: "stn-a", lon: 88.36, lat: 22.5, interchange: false, bearingDeg: 0, lineColors: ["#1d4ed8"] },
  { id: "stn-b", lon: 88.36, lat: 22.501, interchange: true, bearingDeg: 0, lineColors: ["#1d4ed8", "#15803d"] }, // about 110 m north of A
];

function setup(zoom: number, list = stations) {
  const map = { getZoom: () => zoom, getCanvas: () => ({ clientWidth: 200, clientHeight: 200 }) };
  const three = createThreeDLayer(map as never, "light", list);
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

describe("three-d-layer orientation and bands", () => {
  // 1 px = 1 m here. At 45 degrees the 20 x 36 m hall runs south-west to north-east, clockwise from north like a bearing.
  it("turns each model to its track bearing", () => {
    const { pick } = setup(15, [{ ...stations[0], bearingDeg: 45 }]);
    expect(pick({ x: 110, y: 90 })).toBe("stn-a"); // 10 m east, 10 m north: along the hall (the far model is 18 x 32 m)
    expect(pick({ x: 110, y: 110 })).toBeNull(); // 10 m east, 10 m south: off its side
  });

  it("draws one band per served Line, in the Line colour, at its own height", () => {
    const { scene } = setup(17);
    const bands = scene.children.filter((o): o is InstancedMesh => o.name === "band" && o.visible);
    const seen = bands.flatMap((mesh) =>
      Array.from({ length: mesh.count }, (_, i) => {
        const colour = new Color();
        const matrix = new Matrix4();
        mesh.getColorAt(i, colour);
        mesh.getMatrixAt(i, matrix);
        return { colour: `#${colour.getHexString()}`, z: matrix.elements[14] };
      }),
    );
    expect(seen.map((b) => b.colour).sort()).toEqual(["#15803d", "#1d4ed8", "#1d4ed8"]);
    expect(new Set(seen.map((b) => b.z)).size).toBe(2);
  });
});

// Stations sit inside the basemap's extruded buildings, which would otherwise hide their walls and Line-colour bands.
it("draws the models in front of the basemap's buildings", () => {
  const map = { getZoom: () => 16, getCanvas: () => ({ clientWidth: 200, clientHeight: 200 }) };
  const { layer } = createThreeDLayer(map as never, "light", stations);
  layer.onAdd!(map as never, {} as never);
  layer.render({} as never, { defaultProjectionData: { mainMatrix: topDown(88.36, 22.5) } } as never);
  expect(calls).toEqual(["resetState", "clearDepth", "render"]);
});
