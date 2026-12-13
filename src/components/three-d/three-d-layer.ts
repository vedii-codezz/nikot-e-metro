// The one MapLibre custom layer of the 3D Metro View (ARCHITECTURE §5a): instanced Station Models in the map's own GL context.
// Scene units are metres from ORIGIN: x east, y north, z up.
import { AmbientLight, Camera, Color, DirectionalLight, EdgesGeometry, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshLambertMaterial, Raycaster, Scene, Vector3, WebGLRenderer } from "three";
import type { BufferGeometry } from "three";
import type { CustomLayerInterface, Map as MapLibreMap } from "maplibre-gl";
import { VIEW_3D_MIN_ZOOM } from "../../lib/routing/config";
import { mercator, mercatorPerMetre } from "../../lib/three-d/mercator";
import { previewTrain } from "./preview-train";
import { bandModel, interchangeModel, stationModel, type Scheme } from "./station-models";

export const THREE_D_LAYER = "three-d";
/** `lon`/`lat`: the platform point. `bearingDeg`: the way the track runs there. */
export type ModelStation = { id: string; lon: number; lat: number; interchange: boolean; bearingDeg: number; lineColors: string[] };

const TRAIN_LENGTH_M = 56;
const TRAIN_MIN_PX = 40; // the Preview Train grows when zoomed out, so it is still there when a whole route is in view
export type TrainPoint = { lon: number; lat: number; bearingDeg: number; colorHex: string };

const BAND_Z = 2; // first band, metres above ground
const BAND_STEP = 1.3;

const ORIGIN = mercator(88.36, 22.57); // central Kolkata: keeps the numbers small for the GPU
const UNIT = mercatorPerMetre(22.57); // under 0.2 % off anywhere in the service area
// Mercator y grows south while the meshes are built with north = +y, hence the negative y scale.
const SCENE_TO_MERCATOR = new Matrix4().makeTranslation(ORIGIN.x, ORIGIN.y, 0).scale(new Vector3(UNIT, -UNIT, UNIT));

/** Detail level, chosen by zoom: MapLibre hands us only a projection, so THREE.LOD's camera distance means nothing. */
export const levelForZoom = (zoom: number) => (zoom < VIEW_3D_MIN_ZOOM ? null : zoom >= 17 ? 0 : zoom >= 16 ? 1 : 2);

export function createThreeDLayer(map: MapLibreMap, scheme: Scheme, stations: ModelStation[]) {
  const scene = new Scene();
  const sun = new DirectionalLight("#ffffff", 1.6);
  sun.position.set(0.4, -0.7, 1);
  scene.add(new AmbientLight("#ffffff", 1.6), sun);
  const camera = new Camera();
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const bandMaterial = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const geometries: BufferGeometry[] = [];
  // Meshes are built facing north; a bearing turns clockwise, three's z rotation the other way.
  const place = (s: ModelStation, height: number) => {
    const p = mercator(s.lon, s.lat);
    return new Matrix4().makeTranslation((p.x - ORIGIN.x) / UNIT, (ORIGIN.y - p.y) / UNIT, height).multiply(new Matrix4().makeRotationZ((-s.bearingDeg * Math.PI) / 180));
  };
  const instanced = (geometry: BufferGeometry, mat: MeshLambertMaterial, level: number, items: { station: ModelStation; height: number; color?: string }[]) => {
    const mesh = new InstancedMesh(geometry, mat, items.length);
    items.forEach(({ station, height, color }, i) => {
      mesh.setMatrixAt(i, place(station, height));
      if (color) mesh.setColorAt(i, new Color(color));
    });
    if (mat === bandMaterial) mesh.name = "band";
    mesh.computeBoundingSphere(); // picking misses without it
    mesh.frustumCulled = false; // three cannot derive a frustum from MapLibre's matrix reliably
    scene.add(mesh);
    return { mesh, level, ids: items.map((i) => i.station.id) };
  };
  // Per model type and detail level: one InstancedMesh for the models, one for their Line-colour bands.
  const meshes = [false, true].flatMap((interchange) => {
    const here = stations.filter((s) => s.interchange === interchange);
    if (!here.length) return [];
    const models = (interchange ? interchangeModel : stationModel)(scheme);
    const bands = bandModel(interchange);
    geometries.push(...models, ...bands);
    const served = here.flatMap((station) => station.lineColors.map((color, i) => ({ station, color, height: BAND_Z + i * BAND_STEP })));
    return [
      ...models.map((g, level) => instanced(g, material, level, here.map((station) => ({ station, height: 0 })))),
      ...(served.length ? bands.map((g, level) => instanced(g, bandMaterial, level, served)) : []),
    ];
  });
  const show = () => {
    const level = levelForZoom(map.getZoom());
    for (const m of meshes) m.mesh.visible = m.level === level;
    return level !== null;
  };
  let renderer: WebGLRenderer | null = null;
  let rendered = false; // the first frame carries the shader compile

  // One train per Line colour, at most one of them visible.
  const trains = new Map<string, Mesh>();
  let train: { mesh: Mesh; lat: number } | null = null;
  const outline = new LineBasicMaterial({ color: "#ffffff" }); // DESIGN §6: visible against the map
  function buildTrain(colorHex: string) {
    const { levels, material: paint } = previewTrain(colorHex);
    const mesh = new Mesh(levels[1], paint); // one detail level is enough for a single train
    levels[0].dispose();
    levels[2].dispose();
    const edges = new LineSegments(new EdgesGeometry(levels[1]), outline);
    edges.frustumCulled = mesh.frustumCulled = false;
    mesh.add(edges);
    mesh.name = "train";
    scene.add(mesh);
    trains.set(colorHex, mesh);
    return mesh;
  }
  function setTrain(at: TrainPoint | null) {
    for (const mesh of trains.values()) mesh.visible = false;
    train = null;
    if (at) {
      const mesh = trains.get(at.colorHex) ?? buildTrain(at.colorHex);
      const p = mercator(at.lon, at.lat);
      mesh.position.set((p.x - ORIGIN.x) / UNIT, (ORIGIN.y - p.y) / UNIT, 0);
      mesh.rotation.z = (-at.bearingDeg * Math.PI) / 180;
      mesh.visible = true;
      train = { mesh, lat: at.lat };
    }
    map.triggerRepaint();
  }
  const scaleTrain = () => {
    if (!train) return;
    const metresPerPixel = (78271.517 * Math.cos((train.lat * Math.PI) / 180)) / 2 ** map.getZoom(); // MapLibre's 512 px tiles
    const s = Math.max(1, (TRAIN_MIN_PX * metresPerPixel) / TRAIN_LENGTH_M);
    train.mesh.scale.set(s > 1 ? 2 * s : 1, s, s); // fatter once enlarged, or it vanishes into the Line under it
  };

  const layer: CustomLayerInterface = {
    id: THREE_D_LAYER,
    type: "custom",
    renderingMode: "3d",
    onAdd(_map, gl) {
      renderer = new WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false; // the map is already in the buffer
    },
    render(_gl, args) {
      camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix as unknown as number[]).multiply(SCENE_TO_MERCATOR);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      const models = show();
      scaleTrain();
      if ((!models && !train) || !renderer) return;
      renderer.resetState();
      renderer.clearDepth(); // stations sit inside extruded buildings, which would hide their walls and bands
      renderer.render(scene, camera);
      rendered = true;
    },
    onRemove() {
      for (const m of meshes) m.mesh.dispose();
      geometries.forEach((g) => g.dispose());
      material.dispose();
      bandMaterial.dispose();
      for (const mesh of trains.values()) {
        (mesh.children[0] as LineSegments).geometry.dispose();
        mesh.geometry.dispose();
        (mesh.material as MeshLambertMaterial).dispose();
      }
      outline.dispose();
      renderer?.dispose();
      renderer = null;
    },
  };

  /** The Station whose model is under a screen point (CSS pixels), or null. */
  function pick({ x, y }: { x: number; y: number }): string | null {
    if (!show()) return null;
    const { clientWidth, clientHeight } = map.getCanvas();
    const at = (depth: number) => new Vector3((x / clientWidth) * 2 - 1, 1 - (y / clientHeight) * 2, depth).applyMatrix4(camera.projectionMatrixInverse);
    const near = at(-1);
    const raycaster = new Raycaster(near, at(1).sub(near).normalize());
    const hit = raycaster.intersectObjects(meshes.filter((m) => m.mesh.visible).map((m) => m.mesh), false)[0];
    if (!hit) return null;
    return meshes.find((m) => m.mesh === hit.object)!.ids[hit.instanceId!];
  }

  return { layer, pick, scene, setTrain, hasRendered: () => rendered };
}
